import './style.css';
import { supabase, supabaseConfigured } from './supabase.js';
import { CATEGORIES, DIFFICULTIES } from './categories.js';
import { fetchPool, buildRounds, loadRecentIds, rememberPlayed } from './deezer.js';
import { matches } from './fuzzy.js';

const ROUND_MS = 20000;
const REVEAL_MS = 6000;
const app = document.getElementById('app');

const clientId = localStorage.getItem('btm-client-id') || (() => {
  const id = crypto.randomUUID();
  localStorage.setItem('btm-client-id', id);
  return id;
})();

let room = null;          // ligne rooms
let players = [];         // lignes players de la room
let answers = [];         // réponses de la manche courante
let channel = null;
let audio = new Audio();
let volume = Number(localStorage.getItem('btm-volume') ?? 0.8);
audio.volume = volume;
let renderedKey = '';     // évite de re-rendre (et d'effacer les champs texte)
let tickTimer = null;
let starting = false;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const me = () => players.find((p) => p.client_id === clientId);
const isHost = () => room && room.host_client_id === clientId;
const category = () => CATEGORIES.find((c) => c.id === room?.category) || CATEGORIES[0];
const difficulty = () => DIFFICULTIES.find((d) => d.id === room?.difficulty) || DIFFICULTIES[0];
const state = () => room?.state || { phase: 'lobby' };


/* ---------------- Identité CapyBaraoke ---------------- */
// Mascotte capybara en SVG intégré : orange sur la tête, casque néon, micro karaoké, bain onsen.
function mascotSvg(cls = 'mascot') {
  return `<svg class="${cls}" viewBox="0 0 220 190" role="img" aria-label="Mascotte capybara de CapyBaraoke" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="capy-fur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c98a4b"/><stop offset="1" stop-color="#8a5527"/>
      </linearGradient>
      <linearGradient id="capy-neon" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ff2ea6"/><stop offset=".55" stop-color="#a855f7"/><stop offset="1" stop-color="#22d3ee"/>
      </linearGradient>
    </defs>
    <path d="M38 96a72 72 0 0 1 144 0" fill="none" stroke="url(#capy-neon)" stroke-width="9" stroke-linecap="round"/>
    <circle cx="66" cy="52" r="17" fill="url(#capy-fur)"/><circle cx="66" cy="52" r="8" fill="#6f421d"/>
    <circle cx="154" cy="52" r="17" fill="url(#capy-fur)"/><circle cx="154" cy="52" r="8" fill="#6f421d"/>
    <rect x="48" y="44" width="124" height="104" rx="46" fill="url(#capy-fur)"/>
    <ellipse cx="110" cy="122" rx="42" ry="30" fill="#e3b078"/>
    <ellipse cx="110" cy="108" rx="17" ry="11" fill="#5b3a1e"/>
    <path d="M110 119v8M110 127c-6 7-16 7-22 1M110 127c6 7 16 7 22 1" fill="none" stroke="#5b3a1e" stroke-width="4" stroke-linecap="round"/>
    <circle cx="78" cy="88" r="7" fill="#241207"/><circle cx="142" cy="88" r="7" fill="#241207"/>
    <circle cx="80.5" cy="85.5" r="2.4" fill="#fff"/><circle cx="144.5" cy="85.5" r="2.4" fill="#fff"/>
    <ellipse cx="62" cy="108" rx="11" ry="7" fill="#ff2ea6" opacity=".45"/>
    <ellipse cx="158" cy="108" rx="11" ry="7" fill="#22d3ee" opacity=".45"/>
    <circle cx="110" cy="34" r="19" fill="#ff8a1e"/>
    <path d="M110 16c2-8 10-12 18-11-1 9-8 14-18 11Z" fill="#3ddc84"/>
    <rect x="26" y="86" width="26" height="46" rx="13" fill="#ff2ea6"/>
    <rect x="168" y="86" width="26" height="46" rx="13" fill="#22d3ee"/>
    <path d="M181 130c0 18-14 28-34 30" fill="none" stroke="#a855f7" stroke-width="6" stroke-linecap="round"/>
    <circle cx="143" cy="161" r="8" fill="#ff2ea6"/>
    <path d="M18 176c14-10 28 4 42-4s28 4 42-4 28 4 42-4 28 4 42-4 14 2 16 4" fill="none" stroke="#22d3ee" stroke-width="6" stroke-linecap="round" opacity=".9"/>
    <path d="M52 162c-4-8 4-10 0-18M168 162c-4-8 4-10 0-18" fill="none" stroke="#a5f3fc" stroke-width="4" stroke-linecap="round" opacity=".7"/>
  </svg>`;
}
function brandHtml(tagline = 'Le blind test multijoueur des capybaras') {
  return `<header class="brand">${mascotSvg()}
    <h1 class="logo">Capy<span>Baraoke</span></h1>
    <p class="tagline">${tagline}</p></header>`;
}
function brandBarHtml() {
  return `<div class="brand-bar">${mascotSvg('mascot mascot-small')}<span class="logo logo-small">Capy<span>Baraoke</span></span></div>`;
}
// Gros vinyle rond qui tourne pendant la manche, pochette cachée derrière.
function vinylHtml() {
  return `<div class="vinyl-wrap" aria-hidden="true">
    <div class="vinyl-disc">
      <div class="vinyl-label">${mascotSvg('mascot mascot-label')}</div>
      <div class="vinyl-hole"></div>
    </div>
  </div>`;
}

function volumeHtml() {
  return `<label class="volume">🔊 <input id="volume" type="range" min="0" max="100" value="${Math.round(volume * 100)}" aria-label="Volume de la musique"></label>`;
}
function bindVolume() {
  const el = document.getElementById('volume');
  if (!el) return;
  el.addEventListener('input', () => {
    volume = Number(el.value) / 100;
    audio.volume = volume;
    localStorage.setItem('btm-volume', String(volume));
  });
}

function leaderboardHtml() {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return `<ol class="leaderboard">${sorted.map((p) =>
    `<li><span>${p.is_host ? '👑 ' : ''}${esc(p.pseudo)}${p.client_id === clientId ? ' (toi)' : ''}</span><strong>${p.score} pts</strong></li>`).join('')}</ol>`;
}

/* ---------------- Accueil ---------------- */
function renderHome(error = '') {
  renderedKey = 'home';
  if (!supabaseConfigured) {
    app.innerHTML = `
      <section class="card">
        ${brandHtml()}
        <p class="warn">⚠️ Configuration Supabase manquante : le multijoueur ne peut pas démarrer.</p>
        <p>Définis les variables d'environnement <code>VITE_SUPABASE_URL</code> et
        <code>VITE_SUPABASE_ANON_KEY</code> (voir le README du projet), puis redéploie.</p>
      </section>`;
    return;
  }
  app.innerHTML = `
    <section class="card">
      ${brandHtml()}
      <p>Crée une room, partage le code à tes potes, et devinez les titres en même temps.</p>
      ${error ? `<p class="warn">${esc(error)}</p>` : ''}
      <label>Ton pseudo <input id="pseudo" maxlength="20" placeholder="Ex. Hakken" value="${esc(localStorage.getItem('btm-pseudo') || '')}"></label>
      <button id="create" class="primary">Créer une room</button>
      <hr>
      <label>Code de la room <input id="code" maxlength="6" placeholder="ABC123" style="text-transform:uppercase"></label>
      <button id="join">Rejoindre</button>
      ${volumeHtml()}
    </section>`;
  bindVolume();
  document.getElementById('create').onclick = () => enterRoom(true);
  document.getElementById('join').onclick = () => enterRoom(false);
}

function makeCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

async function enterRoom(create) {
  const pseudo = document.getElementById('pseudo').value.trim();
  if (!pseudo) return renderHome('Choisis un pseudo d\'abord.');
  localStorage.setItem('btm-pseudo', pseudo);
  try {
    let code;
    if (create) {
      code = makeCode();
      const { error } = await supabase.from('rooms').insert({ code, host_client_id: clientId });
      if (error) throw error;
    } else {
      code = document.getElementById('code').value.trim().toUpperCase();
      if (code.length !== 6) return renderHome('Le code fait 6 caractères.');
      const { data, error } = await supabase.from('rooms').select('*').eq('code', code).maybeSingle();
      if (error) throw error;
      if (!data) return renderHome('Room introuvable, vérifie le code.');
    }
    const { error: pErr } = await supabase.from('players')
      .upsert({ room_code: code, client_id: clientId, pseudo, is_host: create }, { onConflict: 'room_code,client_id' });
    if (pErr) throw pErr;
    await loadRoom(code);
    subscribe(code);
    render();
  } catch (e) {
    renderHome(`Erreur : ${e.message || e}`);
  }
}

async function loadRoom(code) {
  const [{ data: r }, { data: ps }] = await Promise.all([
    supabase.from('rooms').select('*').eq('code', code).single(),
    supabase.from('players').select('*').eq('room_code', code).order('created_at'),
  ]);
  room = r;
  players = ps || [];
  await loadAnswers();
}

async function loadAnswers() {
  if (!room) return;
  const idx = state().roundIndex ?? -1;
  const { data } = await supabase.from('answers').select('*')
    .eq('room_code', room.code).eq('round_index', idx);
  answers = data || [];
}

function subscribe(code) {
  if (channel) supabase.removeChannel(channel);
  channel = supabase.channel(`room-${code}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
      (payload) => { room = payload.new; loadAnswers().then(render); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `room_code=eq.${code}` },
      async () => {
        const { data } = await supabase.from('players').select('*').eq('room_code', code).order('created_at');
        players = data || [];
        render(true);
      })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'answers', filter: `room_code=eq.${code}` },
      async () => { await loadAnswers(); render(true); })
    .subscribe();
}

async function updateRoom(patch) {
  const { data, error } = await supabase.from('rooms')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('code', room.code).select().single();
  if (error) throw error;
  room = data;
}

/* ---------------- Lobby ---------------- */
function renderLobby() {
  renderedKey = 'lobby';
  const host = isHost();
  const opts = (list, current) => list.map((o) =>
    `<option value="${o.id}" ${o.id === current ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
  app.innerHTML = `
    <section class="card">
      ${brandBarHtml()}
      <h1>Room <span class="code">${esc(room.code)}</span></h1>
      <p>Partage ce code à tes potes pour qu'ils rejoignent.</p>
      <h2>Joueurs (${players.length})</h2>
      ${leaderboardHtml()}
      <label>Catégorie
        <select id="set-category" ${host ? '' : 'disabled'}>${opts(CATEGORIES, room.category)}</select></label>
      <label>Difficulté
        <select id="set-difficulty" ${host ? '' : 'disabled'}>${opts(DIFFICULTIES, room.difficulty)}</select></label>
      <p class="hint">${esc(difficulty().hint)}</p>
      <label>Mode de réponse
        <select id="set-mode" ${host ? '' : 'disabled'}>
          <option value="qcm" ${room.mode === 'qcm' ? 'selected' : ''}>QCM — 4 réponses possibles</option>
          <option value="texte" ${room.mode === 'texte' ? 'selected' : ''}>Texte libre — titre et artiste</option>
        </select></label>
      <label>Nombre de manches
        <select id="set-rounds" ${host ? '' : 'disabled'}>
          ${[5, 10, 15].map((n) => `<option value="${n}" ${room.rounds_count === n ? 'selected' : ''}>${n}</option>`).join('')}
        </select></label>
      ${host
        ? `<button id="start" class="primary" ${starting ? 'disabled' : ''}>${starting ? 'Préparation des titres…' : 'Lancer la partie'}</button>`
        : '<p>En attente de l\'hôte…</p>'}
      <p id="lobby-error" class="warn"></p>
      ${volumeHtml()}
    </section>`;
  bindVolume();
  if (!host) return;
  const bind = (id, key, cast = (v) => v) => {
    document.getElementById(id).onchange = async (e) => {
      try { await updateRoom({ [key]: cast(e.target.value) }); render(); }
      catch (err) { document.getElementById('lobby-error').textContent = err.message; }
    };
  };
  bind('set-category', 'category');
  bind('set-difficulty', 'difficulty');
  bind('set-mode', 'mode');
  bind('set-rounds', 'rounds_count', Number);
  document.getElementById('start').onclick = startGame;
}

async function startGame() {
  if (starting) return;
  starting = true;
  render();
  try {
    const pool = await fetchPool(category(), room.difficulty);
    const rounds = buildRounds(pool, room.rounds_count, loadRecentIds());
    rememberPlayed(rounds.map((r) => r.track.id));
    await supabase.from('answers').delete().eq('room_code', room.code);
    await supabase.from('players').update({ score: 0 }).eq('room_code', room.code);
    players = players.map((p) => ({ ...p, score: 0 }));
    answers = [];
    await updateRoom({
      state: { phase: 'playing', roundIndex: 0, rounds, startedAt: Date.now() + 3000 },
    });
  } catch (e) {
    const el = document.getElementById('lobby-error');
    if (el) el.textContent = `Impossible de lancer : ${e.message || e}`;
  } finally {
    starting = false;
    render();
  }
}

/* ---------------- Partie ---------------- */
function currentRound() {
  const s = state();
  return s.rounds?.[s.roundIndex];
}
function myAnswer() {
  return answers.find((a) => a.client_id === clientId);
}

function renderPlaying() {
  const s = state();
  const round = currentRound();
  if (!round) return;
  const key = `playing-${s.roundIndex}-${myAnswer() ? 'answered' : 'open'}`;
  if (renderedKey === key) { updateDynamic(); return; }
  renderedKey = key;
  const answered = Boolean(myAnswer());
  app.innerHTML = `
    <section class="card">
      <header class="row"><span>Manche ${s.roundIndex + 1}/${s.rounds.length}</span>
        <span>${esc(category().label)} · ${esc(difficulty().label)}</span></header>
      <div class="stage">${vinylHtml()}${mascotSvg('mascot mascot-stage')}<span class="note note-a">♪</span><span class="note note-b">♫</span></div>
      <div class="timer"><div id="timer-bar"></div></div>
      <p id="countdown" class="hint"></p>
      ${room.mode === 'qcm' ? `
        <div class="choices">
          ${round.choices.map((c) => `<button class="choice" data-id="${c.id}" ${answered ? 'disabled' : ''}>
            <strong>${esc(c.title)}</strong><span>${esc(c.artist)}</span></button>`).join('')}
        </div>` : `
        <label>Titre <input id="ans-title" autocomplete="off" ${answered ? 'disabled' : ''} placeholder="Nom de la chanson"></label>
        <label>Artiste <input id="ans-artist" autocomplete="off" ${answered ? 'disabled' : ''} placeholder="Nom de l'artiste"></label>
        <button id="ans-submit" class="primary" ${answered ? 'disabled' : ''}>Valider</button>`}
      ${answered ? `<p class="ok">Réponse envoyée : +${myAnswer().points} pts. En attente des autres…</p>` : ''}
      <p class="hint">${answers.length}/${players.length} réponse(s)</p>
      ${volumeHtml()}
      <h2>Classement</h2><div id="board">${leaderboardHtml()}</div>
    </section>`;
  bindVolume();
  startAudio(round, s.startedAt);
  if (room.mode === 'qcm' && !answered) {
    document.querySelectorAll('.choice').forEach((btn) => {
      btn.onclick = () => submitAnswer({ choiceId: Number(btn.dataset.id) });
    });
  }
  if (room.mode === 'texte' && !answered) {
    const submit = () => submitAnswer({
      title: document.getElementById('ans-title').value,
      artist: document.getElementById('ans-artist').value,
    });
    document.getElementById('ans-submit').onclick = submit;
    ['ans-title', 'ans-artist'].forEach((id) =>
      document.getElementById(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); }));
  }
  updateDynamic();
}

function startAudio(round, startedAt) {
  const offset = (Date.now() - startedAt) / 1000;
  if (audio.dataset.round === String(state().roundIndex) && !audio.paused) return;
  audio.dataset.round = String(state().roundIndex);
  audio.src = round.track.preview;
  audio.volume = volume;
  const play = () => {
    const off = (Date.now() - startedAt) / 1000;
    if (off > 0 && off < 29) { try { audio.currentTime = off; } catch { /* ignore */ } }
    audio.play().catch(() => { /* l'utilisateur devra interagir */ });
  };
  if (offset < 0) setTimeout(play, -offset * 1000);
  else play();
}

async function submitAnswer(answer) {
  if (myAnswer()) return;
  const s = state();
  const round = currentRound();
  const remaining = Math.max(0, Math.min(1, (s.startedAt + ROUND_MS - Date.now()) / ROUND_MS));
  const mult = difficulty().multiplier;
  let points = 0;
  if (room.mode === 'qcm') {
    if (answer.choiceId === round.track.id) points = Math.round((100 + 50 * remaining) * mult);
  } else {
    if (matches(answer.title, round.track.title)) points += 70;
    if (matches(answer.artist, round.track.artist)) points += 70;
    if (points > 0) points = Math.round((points + 30 * remaining) * mult);
  }
  const player = me();
  if (!player) return;
  const { error } = await supabase.from('answers').insert({
    room_code: room.code, round_index: s.roundIndex, player_id: player.id,
    client_id: clientId, answer, points,
  });
  if (error) return; // déjà répondu (contrainte unique)
  answers = [...answers, { client_id: clientId, player_id: player.id, answer, points, round_index: s.roundIndex }];
  if (points > 0) {
    const newScore = player.score + points;
    players = players.map((p) => (p.id === player.id ? { ...p, score: newScore } : p));
    await supabase.from('players').update({ score: newScore }).eq('id', player.id);
  }
  render();
}

function renderReveal() {
  const s = state();
  const round = currentRound();
  if (!round) return;
  const key = `reveal-${s.roundIndex}-${answers.length}`;
  if (renderedKey === key) return;
  renderedKey = key;
  const nameOf = (a) => players.find((p) => p.id === a.player_id)?.pseudo || '?';
  app.innerHTML = `
    <section class="card">
      ${brandBarHtml()}
      <h1>Manche ${s.roundIndex + 1}/${s.rounds.length}</h1>
      ${round.track.cover ? `<div class="reveal-vinyl"><div class="vinyl-disc vinyl-disc-still"><div class="vinyl-label">${mascotSvg('mascot mascot-label')}</div><div class="vinyl-hole"></div></div><img class="cover" src="${esc(round.track.cover)}" alt="Pochette"></div>` : ''}
      <p class="answer"><strong>${esc(round.track.title)}</strong><br>${esc(round.track.artist)}</p>
      <ul class="round-answers">
        ${answers.map((a) => `<li><span>${esc(nameOf(a))}</span><strong>+${a.points} pts</strong></li>`).join('') || '<li>Personne n\'a répondu</li>'}
      </ul>
      ${volumeHtml()}
      <h2>Classement</h2>${leaderboardHtml()}
    </section>`;
  bindVolume();
}

function renderFinished() {
  const s = state();
  const key = `finished-${players.map((p) => p.score).join(',')}`;
  if (renderedKey === key) return;
  renderedKey = key;
  audio.pause();
  app.innerHTML = `
    <section class="card">
      ${brandBarHtml()}
      <h1>🏆 Résultats</h1>
      ${leaderboardHtml()}
      <h2>Les titres</h2>
      <ol class="recap">${(s.rounds || []).map((r) =>
        `<li><strong>${esc(r.track.title)}</strong> — ${esc(r.track.artist)}</li>`).join('')}</ol>
      ${isHost() ? '<button id="again" class="primary">Rejouer (retour au lobby)</button>' : '<p>En attente de l\'hôte pour rejouer…</p>'}
      ${volumeHtml()}
    </section>`;
  bindVolume();
  if (isHost()) {
    document.getElementById('again').onclick = async () => {
      await supabase.from('players').update({ score: 0 }).eq('room_code', room.code);
      await updateRoom({ state: { phase: 'lobby' } });
      render();
    };
  }
}

/* ---------------- Rendu + horloge ---------------- */
function updateDynamic() {
  const s = state();
  const bar = document.getElementById('timer-bar');
  const cd = document.getElementById('countdown');
  if (bar && s.startedAt) {
    const left = s.startedAt + ROUND_MS - Date.now();
    bar.style.width = `${Math.max(0, Math.min(100, (left / ROUND_MS) * 100))}%`;
    if (cd) cd.textContent = left > ROUND_MS
      ? `Ça commence dans ${Math.ceil((left - ROUND_MS) / 1000)}…`
      : `${Math.max(0, Math.ceil(left / 1000))} s`;
  }
  const board = document.getElementById('board');
  if (board) board.innerHTML = leaderboardHtml();
}

function render(soft = false) {
  if (!room) return renderHome();
  const phase = state().phase;
  if (phase === 'lobby') { audio.pause(); renderLobby(); }
  else if (phase === 'playing') renderPlaying();
  else if (phase === 'reveal') renderReveal();
  else if (phase === 'finished') renderFinished();
  if (soft) updateDynamic();
}

// L'hôte fait avancer la partie (fin de manche, révélation, manche suivante).
async function hostTick() {
  if (!room || !isHost()) return;
  const s = state();
  const now = Date.now();
  try {
    if (s.phase === 'playing' && now > s.startedAt + ROUND_MS) {
      await loadAnswers();
      await updateRoom({ state: { ...s, phase: 'reveal', revealAt: now } });
      render();
    } else if (s.phase === 'reveal' && now > (s.revealAt || 0) + REVEAL_MS) {
      const next = s.roundIndex + 1;
      if (next >= s.rounds.length) {
        await updateRoom({ state: { ...s, phase: 'finished' } });
      } else {
        answers = [];
        await updateRoom({ state: { ...s, phase: 'playing', roundIndex: next, startedAt: now + 2500 } });
      }
      render();
    }
  } catch { /* on réessaiera au prochain tick */ }
}

tickTimer = setInterval(() => { updateDynamic(); hostTick(); }, 250);
renderHome();

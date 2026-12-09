// API publique Deezer en JSONP (l'API ne renvoie pas d'en-tête CORS,
// le JSONP est le mode officiel prévu pour le navigateur).
//
// Vivier large : au moins ~500 artistes cohérents par catégorie, embarqués
// dans artist-pools.js (générés hors-ligne depuis les artistes liés Deezer,
// voir scripts/build-artist-pools.mjs). À chaque partie, on tire un
// échantillon d'artistes du vivier (pondéré par popularité selon la
// difficulté, avec rotation pour éviter de retomber sur les mêmes) et on
// charge leurs top titres (1 requête par artiste échantillonné). Les
// requêtes sont espacées pour respecter le quota Deezer (~50 requêtes / 5 s)
// et réessayées en cas d'erreur de quota. Les années d'albums (données
// stables) sont mises en cache dans localStorage ; les extraits audio, eux,
// expirent vite et ne sont jamais mis en cache.
import { ARTIST_POOLS } from './artist-pools.js';
let cbCounter = 0;
let nextSlot = 0;
const REQUEST_INTERVAL_MS = 80;

function pace() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + REQUEST_INTERVAL_MS;
  return new Promise((r) => setTimeout(r, slot - now));
}

function deezerGetOnce(path) {
  return new Promise((resolve, reject) => {
    const cb = `__deezer_cb_${++cbCounter}`;
    const script = document.createElement('script');
    const timeout = setTimeout(() => cleanup(new Error('Deezer ne répond pas')), 15000);
    function cleanup(err, data) {
      clearTimeout(timeout);
      delete window[cb];
      script.remove();
      if (err) reject(err); else resolve(data);
    }
    window[cb] = (data) => cleanup(null, data);
    script.onerror = () => cleanup(new Error('Erreur réseau Deezer'));
    const sep = path.includes('?') ? '&' : '?';
    script.src = `https://api.deezer.com${path}${sep}output=jsonp&callback=${cb}`;
    document.head.appendChild(script);
  });
}

export async function deezerGet(path) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    await pace();
    try {
      const data = await deezerGetOnce(path);
      if (data?.error) throw new Error(data.error.message || 'Erreur Deezer');
      return data;
    } catch (e) {
      lastError = e;
      // Quota ou réseau : on attend un peu plus à chaque essai.
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
  throw lastError;
}

export function normalizeName(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BAD_TITLE = /(karaoke|tribute|made famous|in the style of|cover version|instrumental version)/i;

/* ---------- Cache local (données stables uniquement) ---------- */
function cacheGet(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function cacheSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* plein : tant pis */ }
}

/* ---------- Échantillon d'artistes du vivier ---------- */
// Le vivier (artist-pools.js) est trié par fans décroissants. On tire un
// échantillon par partie, pondéré selon la difficulté pour que le facile
// reste reconnaissable : facile pioche surtout dans le haut du vivier,
// difficile dans tout le vivier. Rotation : les artistes échantillonnés
// récemment (localStorage) sont évités tant que possible.
const SAMPLE_SIZE = 64;
const SAMPLE_SIZE_DECADE = 96; // le filtre par date écarte beaucoup de titres
const RECENT_ARTISTS_MAX = 256;

function sampleArtists(category, difficulty, count, alreadyPicked) {
  const pool = ARTIST_POOLS[category.id] || [];
  const recent = new Set(cacheGet(`capy-recent-artists-v1-${category.id}`) || []);
  const n = pool.length;
  // Tranches du vivier (fractions début-fin) et part du tirage dans chacune.
  const tiers = difficulty === 'facile'
    ? [[0, 0.25, 0.75], [0.25, 0.5, 0.25]]
    : difficulty === 'moyen'
      ? [[0, 0.5, 0.5], [0.5, 0.8, 0.5]]
      : [[0, 0.5, 0.25], [0.5, 1, 0.75]];
  const picked = [];
  const pickedIds = new Set(alreadyPicked);
  const drawFrom = (list, wanted) => {
    const fresh = shuffle(list.filter((a) => !recent.has(a[1])));
    const stale = shuffle(list.filter((a) => recent.has(a[1])));
    for (const a of [...fresh, ...stale]) {
      if (picked.length >= wanted) break;
      if (pickedIds.has(a[1])) continue;
      pickedIds.add(a[1]);
      picked.push(a);
    }
  };
  let quota = 0;
  for (const [from, to, share] of tiers) {
    quota += Math.round(count * share);
    drawFrom(pool.slice(Math.floor(n * from), Math.ceil(n * to)), Math.min(quota, count));
  }
  if (picked.length < count) drawFrom(pool, count);
  return picked;
}

function rememberSampledArtists(category, artists) {
  const key = `capy-recent-artists-v1-${category.id}`;
  const previous = cacheGet(key) || [];
  const merged = [...artists.map((a) => a[1]), ...previous]
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, RECENT_ARTISTS_MAX);
  cacheSet(key, merged);
}

/* ---------- Titres d'un artiste ---------- */
// Top Deezer de l'artiste (jusqu'à 100 titres, avec le champ rank =
// popularité ~0 à 1 000 000). Artiste exact vérifié par id.
async function artistTracks(artistId) {
  const res = await deezerGet(`/artist/${artistId}/top?limit=100`);
  return (res?.data || []).filter((t) =>
    t.preview && t.artist?.id === artistId && !BAD_TITLE.test(t.title || ''));
}

/* ---------- Années d'albums (filtre décennies) ---------- */
// 1 requête discographie (par page de 100) donne l'année de tous les albums
// d'un artiste, au lieu d'une requête par album. Résultat mis en cache.
async function artistAlbumYears(id, decadeStart) {
  const key = `capy-album-years-v1-${id}`;
  const cached = cacheGet(key);
  if (cached && (cached.complete || cached.minYear <= decadeStart)) return cached.years;
  const years = { ...(cached?.years || {}) };
  let index = 0;
  let complete = false;
  let minYear = Infinity;
  for (let page = 0; page < 4; page++) {
    const res = await deezerGet(`/artist/${id}/albums?limit=100&index=${index}`);
    const albums = res?.data || [];
    for (const a of albums) {
      const y = parseInt(String(a.release_date || '').slice(0, 4), 10);
      if (y > 1900) { years[a.id] = y; if (y < minYear) minYear = y; }
    }
    index += albums.length;
    if (!albums.length || index >= (res?.total || 0)) { complete = true; break; }
    if (minYear <= decadeStart) break; // assez loin dans le passé
  }
  cacheSet(key, { years, complete, minYear: minYear === Infinity ? 9999 : minYear });
  return years;
}

/* ---------- Difficulté par popularité réelle (rank Deezer) ---------- */
// Quantiles du pool de la catégorie : facile = 20 % les plus écoutés
// (les pools sont très larges, 40 % descendrait trop bas en rank),
// moyen = tranche 20-60 %, difficile = 40 % les moins écoutés
// (mais toujours des titres d'artistes du vivier, donc jouables).
export function difficultySlice(tracks, difficulty) {
  const sorted = [...tracks].sort((a, b) => (b.rank || 0) - (a.rank || 0));
  const n = sorted.length;
  let slice;
  if (difficulty === 'facile') slice = sorted.slice(0, Math.ceil(n * 0.2));
  else if (difficulty === 'moyen') slice = sorted.slice(Math.floor(n * 0.2), Math.ceil(n * 0.6));
  else slice = sorted.slice(Math.floor(n * 0.6));
  return slice.length >= 12 ? slice : sorted;
}

export function dedupTracks(tracks) {
  const seen = new Set();
  return tracks.filter((t) => {
    const key = `${normalizeName(t.title)}|${normalizeName(t.artist.name)}`;
    if (seen.has(t.id) || seen.has(key)) return false;
    seen.add(t.id); seen.add(key);
    return true;
  });
}

// Construit le pool de titres d'une partie : échantillon d'artistes du
// vivier de la catégorie, leurs top titres filtrés (anti-karaoké/tribute,
// dédup, filtre décennie par date), puis tranche de difficulté par rank.
// Si le pool est trop maigre (surtout les décennies), on échantillonne un
// lot d'artistes supplémentaire. Retourne {id,title,artist,preview,cover,rank}[].
export async function fetchPool(category, difficulty) {
  if (!ARTIST_POOLS[category.id]?.length) {
    throw new Error('Catégorie sans vivier d\'artistes, réessaie.');
  }
  const sampled = [];
  let tracks = [];

  const addBatch = async (count) => {
    const batch = sampleArtists(category, difficulty, count, sampled.map((a) => a[1]));
    sampled.push(...batch);
    const perArtist = await Promise.all(
      batch.map((a) => artistTracks(a[1]).catch(() => [])),
    );
    let batchTracks = perArtist.flat();
    if (category.decade) {
      const [from, to] = category.decade;
      const yearMaps = await Promise.all(
        batch.map((a) => artistAlbumYears(a[1], from).catch(() => ({}))),
      );
      const yearByAlbum = Object.assign({}, ...yearMaps);
      batchTracks = batchTracks.filter((t) => {
        const y = yearByAlbum[t.album?.id];
        return y && y >= from && y <= to;
      });
    }
    tracks = dedupTracks([...tracks, ...batchTracks]);
  };

  await addBatch(category.decade ? SAMPLE_SIZE_DECADE : SAMPLE_SIZE);
  const minWanted = category.decade ? 250 : 500;
  if (tracks.length < minWanted) await addBatch(SAMPLE_SIZE);

  if (tracks.length < 12) {
    throw new Error('Pas assez de titres trouvés pour cette catégorie, réessaie.');
  }
  rememberSampledArtists(category, sampled);
  return difficultySlice(tracks, difficulty).map((t) => ({
    id: t.id,
    title: t.title,
    artist: t.artist.name,
    preview: t.preview,
    cover: t.album?.cover_medium || t.album?.cover || '',
    rank: t.rank || 0,
  }));
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- Anti-répétition entre parties ---------- */
// Titres déjà joués récemment sur cet appareil (l'hôte), évités aux
// parties suivantes tant que le pool le permet.
const PLAYED_KEY = 'capy-played-v1';
const PLAYED_MAX = 400;

export function loadRecentIds() {
  const list = cacheGet(PLAYED_KEY);
  return new Set(Array.isArray(list) ? list : []);
}

export function rememberPlayed(ids) {
  const previous = cacheGet(PLAYED_KEY);
  const merged = [...ids, ...(Array.isArray(previous) ? previous : [])]
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, PLAYED_MAX);
  cacheSet(PLAYED_KEY, merged);
}

// Prépare les manches : titre à deviner + 3 mauvaises réponses du même pool.
// Aucun titre répété dans la partie, titres récents évités, et au plus
// 2 titres du même artiste tant que le pool le permet.
export function buildRounds(pool, count, recentIds = new Set()) {
  const fresh = shuffle(pool.filter((t) => !recentIds.has(t.id)));
  const recent = shuffle(pool.filter((t) => recentIds.has(t.id)));
  const ordered = [...fresh, ...recent];
  const picked = [];
  const perArtistCount = new Map();
  for (const track of ordered) {
    if (picked.length >= count) break;
    const key = normalizeName(track.artist);
    if ((perArtistCount.get(key) || 0) >= 2) continue;
    perArtistCount.set(key, (perArtistCount.get(key) || 0) + 1);
    picked.push(track);
  }
  for (const track of ordered) {
    if (picked.length >= count) break;
    if (!picked.includes(track)) picked.push(track);
  }
  return picked.map((track) => {
    const others = shuffle(pool.filter((t) =>
      t.id !== track.id &&
      normalizeName(t.artist) !== normalizeName(track.artist) &&
      normalizeName(t.title) !== normalizeName(track.title)));
    const choices = shuffle([track, ...others.slice(0, 3)]).map((t) => ({
      id: t.id, title: t.title, artist: t.artist,
    }));
    return { track, choices };
  });
}

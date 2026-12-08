// API publique Deezer en JSONP (l'API ne renvoie pas d'en-tête CORS,
// le JSONP est le mode officiel prévu pour le navigateur).
let cbCounter = 0;

export function deezerGet(path) {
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

export function normalizeName(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BAD_TITLE = /(karaoke|tribute|made famous|in the style of|cover version|instrumental version)/i;

async function resolveArtist(name) {
  const res = await deezerGet(`/search/artist?q=${encodeURIComponent(name)}&limit=10`);
  const list = res?.data || [];
  return list.find((a) => normalizeName(a.name) === normalizeName(name)) || null;
}

async function artistTopTracks(name) {
  const artist = await resolveArtist(name);
  if (!artist) return [];
  const res = await deezerGet(`/artist/${artist.id}/top?limit=50`);
  return (res?.data || []).filter((t) =>
    t.preview &&
    normalizeName(t.artist?.name) === normalizeName(name) &&
    !BAD_TITLE.test(t.title || ''));
}

const albumDateCache = new Map();
async function albumYear(albumId) {
  if (!albumId) return null;
  if (albumDateCache.has(albumId)) return albumDateCache.get(albumId);
  let year = null;
  try {
    const album = await deezerGet(`/album/${albumId}`);
    const date = album?.release_date || '';
    const y = parseInt(String(date).slice(0, 4), 10);
    if (y > 1900) year = y;
  } catch { /* on écartera le titre si la date est inconnue */ }
  albumDateCache.set(albumId, year);
  return year;
}

// Construit le pool de titres cohérents avec la catégorie.
// difficulty : 'facile' (tête du classement de popularité), 'moyen' (milieu),
// 'difficile' (fin). Retourne des titres {id,title,artist,preview,cover,rank}.
export async function fetchPool(category, difficulty) {
  const perArtist = await Promise.all(
    category.artists.map((name) => artistTopTracks(name).catch(() => [])),
  );
  let tracks = perArtist.flat();

  // Décennies : filtre par vraie date de sortie de l'album.
  if (category.decade) {
    const [from, to] = category.decade;
    // On limite le nombre d'appels album : les titres les plus populaires d'abord.
    tracks.sort((a, b) => (b.rank || 0) - (a.rank || 0));
    tracks = tracks.slice(0, 220);
    const kept = [];
    for (const t of tracks) {
      const year = await albumYear(t.album?.id);
      if (year && year >= from && year <= to) kept.push(t);
    }
    tracks = kept;
  }

  // Déduplication par id puis par titre+artiste.
  const seen = new Set();
  tracks = tracks.filter((t) => {
    const key = `${normalizeName(t.title)}|${normalizeName(t.artist.name)}`;
    if (seen.has(t.id) || seen.has(key)) return false;
    seen.add(t.id); seen.add(key);
    return true;
  });

  tracks.sort((a, b) => (b.rank || 0) - (a.rank || 0));
  if (tracks.length < 12) {
    throw new Error('Pas assez de titres trouvés pour cette catégorie, réessaie.');
  }
  const third = Math.floor(tracks.length / 3);
  let slice;
  if (difficulty === 'facile') slice = tracks.slice(0, Math.max(third, 24));
  else if (difficulty === 'moyen') slice = tracks.slice(third, third * 2);
  else slice = tracks.slice(third * 2);
  if (slice.length < 12) slice = tracks;

  return slice.map((t) => ({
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

// Prépare les manches : titre à deviner + 3 mauvaises réponses du même pool.
export function buildRounds(pool, count) {
  const picked = shuffle(pool).slice(0, count);
  return picked.map((track) => {
    const others = shuffle(pool.filter((t) => t.id !== track.id && normalizeName(t.artist) !== normalizeName(track.artist)));
    const choices = shuffle([track, ...others.slice(0, 3)]).map((t) => ({
      id: t.id, title: t.title, artist: t.artist,
    }));
    return { track, choices };
  });
}

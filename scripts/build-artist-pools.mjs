// Construit src/artist-pools.js : pour chaque catégorie, un vivier d'au
// moins ~500 artistes cohérents, obtenu par expansion en couches sur les
// artistes liés Deezer (related) à partir des ~48 artistes graines de
// src/categories.js.
//
// Cohérence : un artiste n'entre dans le vivier que s'il apparaît dans les
// listes d'artistes liés d'au moins 3 artistes déjà acceptés (vote), avec
// au moins 8 000 fans Deezer. Pour les catégories de genre, les artistes
// graines d'une autre catégorie de genre sont exclus (évite par exemple
// les stars pop crossover dans l'électro via les collaborations) ; pas
// d'exclusion pour les hits (tous genres) ni les décennies (cohérence par
// date de sortie des titres).
//
// Usage : node scripts/build-artist-pools.mjs [categorie...]
// Sans argument, régénère toutes les catégories. Le résultat est embarqué
// dans le code : le navigateur tire seulement un échantillon d'artistes du
// vivier à chaque partie.
import { writeFileSync, existsSync } from 'node:fs';
import { CATEGORIES } from '../src/categories.js';

const TARGET = 560;       // on vise un peu plus que 500
const MAX_POOL = 800;
const MIN_FANS = 8000;    // en dessous : trop obscur / souvent hors sujet
const MIN_VOTES = 3;
const MAX_LAYERS = 9;
const PACE_MS = 90;       // quota Deezer ~50 requêtes / 5 s
const GENRE_CATS = new Set(['pop', 'rap-fr', 'rap-us', 'rock-metal', 'variete-fr', 'electro']);

// Noms manifestement hors sujet (karaoké, tribute, compilations, enfants…)
const BAD_NAME = /(karaoke|tribute|made famous|in the style of|cover|instrumental|various artists|artistes divers|comptine|berceuse|lullaby|disney|soundtrack|bande originale|original cast|musical|chorale|orchestra|philharmonic|symphony)/i;

let nextSlot = 0;
async function pace() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + PACE_MS;
  await new Promise((r) => setTimeout(r, slot - now));
}

async function deezerGet(path) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    await pace();
    try {
      const res = await fetch(`https://api.deezer.com${path}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (CapyBaraoke pool builder)' },
      });
      const data = await res.json();
      if (data?.error) throw new Error(data.error.message || 'Erreur Deezer');
      return data;
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
}

const normalizeName = (s) => (s || '')
  .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Noms normalisés des graines des autres catégories de genre.
function otherGenreSeedNames(cat) {
  if (!GENRE_CATS.has(cat.id)) return new Set();
  const own = new Set(cat.artists.map(normalizeName));
  const names = new Set();
  for (const other of CATEGORIES) {
    if (other.id === cat.id || !GENRE_CATS.has(other.id)) continue;
    for (const name of other.artists) {
      const n = normalizeName(name);
      if (!own.has(n)) names.add(n);
    }
  }
  return names;
}

async function resolveSeed(name) {
  const res = await deezerGet(`/search/artist?q=${encodeURIComponent(name)}&limit=10`);
  return (res?.data || []).find((a) => normalizeName(a.name) === normalizeName(name)) || null;
}

async function buildCategory(cat) {
  const excluded = otherGenreSeedNames(cat);
  const info = new Map(); // id -> {name, fans, seed}
  const votes = new Map();
  const expanded = new Set();
  const unresolved = [];

  const seeds = await Promise.all(cat.artists.map(async (name) => {
    const found = await resolveSeed(name).catch(() => null);
    if (!found) { unresolved.push(name); return null; }
    info.set(found.id, { name: found.name, fans: found.nb_fan || 0, seed: true });
    return found;
  }));

  const isAccepted = (id, a) => a.seed ||
    ((votes.get(id) || 0) >= MIN_VOTES && a.fans >= MIN_FANS &&
     !BAD_NAME.test(a.name) && !excluded.has(normalizeName(a.name)));
  const acceptedIds = () => [...info.entries()].filter(([id, a]) => isAccepted(id, a)).map(([id]) => id);

  let frontier = seeds.filter(Boolean).map((a) => a.id);
  let layers = 0;
  while (frontier.length && layers < MAX_LAYERS) {
    const lists = await Promise.all(frontier.map((id) =>
      deezerGet(`/artist/${id}/related?limit=20`).then((r) => r?.data || []).catch(() => [])));
    frontier.forEach((id) => expanded.add(id));
    layers++;
    for (const list of lists) {
      for (const a of list) {
        if (!a?.id) continue;
        if (!info.has(a.id)) info.set(a.id, { name: a.name, fans: a.nb_fan || 0, seed: false });
        votes.set(a.id, (votes.get(a.id) || 0) + 1);
      }
    }
    const accepted = acceptedIds();
    console.log(`  ${cat.id} couche ${layers}: ${accepted.length} acceptés, ${info.size} candidats`);
    if (accepted.length >= TARGET) break;
    frontier = accepted.filter((id) => !expanded.has(id));
  }

  let artists = acceptedIds()
    .map((id) => ({ id, ...info.get(id) }))
    .sort((x, y) => y.fans - x.fans);
  if (artists.length > MAX_POOL) {
    const seedsKept = artists.filter((a) => a.seed);
    const rest = artists.filter((a) => !a.seed).slice(0, MAX_POOL - seedsKept.length);
    artists = [...seedsKept, ...rest].sort((x, y) => y.fans - x.fans);
  }
  const out = artists.map((a) => [a.name, a.id, a.fans]);
  console.log(`${cat.id}: ${out.length} artistes (graines ${seeds.filter(Boolean).length}/${cat.artists.length}` +
    `${unresolved.length ? `, non résolues: ${unresolved.join(', ')}` : ''}, couches ${layers}, ` +
    `fans min ${out.at(-1)?.[2]}, médiane ${out[Math.floor(out.length / 2)]?.[2]})`);
  return out;
}

const only = process.argv.slice(2);
const cats = only.length ? CATEGORIES.filter((c) => only.includes(c.id)) : CATEGORIES;

let existing = {};
const outPath = new URL('../src/artist-pools.js', import.meta.url);
if (existsSync(outPath)) {
  try {
    const mod = await import(outPath.href + `?t=${Date.now()}`);
    existing = mod.ARTIST_POOLS || {};
  } catch { /* fichier illisible : on repart de zéro */ }
}

const pools = { ...existing };
for (const cat of cats) {
  pools[cat.id] = await buildCategory(cat);
}
// Ordre des catégories du site.
const ordered = {};
for (const cat of CATEGORIES) if (pools[cat.id]) ordered[cat.id] = pools[cat.id];

const body = Object.entries(ordered)
  .map(([id, artists]) => `  ${JSON.stringify(id)}: ${JSON.stringify(artists)},`)
  .join('\n');
writeFileSync(outPath, `// Vivier d'artistes par catégorie, généré par scripts/build-artist-pools.mjs\n` +
  `// (expansion sur les artistes liés Deezer depuis les graines de categories.js,\n` +
  `// vote >= 3, >= 8 000 fans). Format : [nom, id Deezer, nb_fan], trié par fans décroissants.\n` +
  `// Généré le ${new Date().toISOString().slice(0, 10)}.\n` +
  `export const ARTIST_POOLS = {\n${body}\n};\n`);
console.log('Écrit src/artist-pools.js');

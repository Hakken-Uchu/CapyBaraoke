// Comparaison tolérante pour le mode texte libre :
// accents, majuscules, ponctuation et petites fautes de frappe acceptés.
import { normalizeName } from './deezer.js';

function clean(s) {
  return normalizeName(s)
    .replace(/\b(feat|ft|featuring|remaster|remastered|radio edit|single version)\b.*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

// true si la réponse correspond à la cible (tolérance proportionnelle à la longueur).
export function matches(answer, target) {
  const a = clean(answer);
  const t = clean(target);
  if (!a || !t) return false;
  if (a === t) return true;
  if (t.includes(a) && a.length >= Math.min(4, t.length)) return true;
  if (a.includes(t)) return true;
  const tolerance = t.length <= 4 ? 1 : t.length <= 8 ? 2 : 3;
  return levenshtein(a, t) <= tolerance;
}

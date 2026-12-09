// Génère les icônes PWA (PNG 192/512 + maskable + apple-touch) sans dépendance.
// Lancé automatiquement avant `vite build` (voir package.json) : les PNG sont
// écrits dans public/icons/, puis copiés tels quels dans dist/ par Vite.
// Mascotte simple dans l'esprit du site : capybara, orange sur la tête, casque néon.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

/* ---------- encodeur PNG minimal (RGBA) ---------- */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bits, RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filtre : aucun
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- dessin (espace 512x512, sur-échantillonné) ---------- */
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const BG_TOP = hex('#1d0b36'), BG_BOT = hex('#12071f');
const PINK = hex('#ff2ea6'), VIOLET = hex('#a855f7'), CYAN = hex('#22d3ee');
const FUR_TOP = hex('#c98a4b'), FUR_BOT = hex('#8a5527'), MUZZLE = hex('#e3b078');
const DARK = hex('#5b3a1e'), EYE = hex('#241207'), ORANGE = hex('#ff8a1e'), LEAF = hex('#3ddc84');

const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const inEllipse = (x, y, cx, cy, rx, ry, rot = 0) => {
  const dx = x - cx, dy = y - cy, c = Math.cos(rot), s = Math.sin(rot);
  const u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry;
  return u * u + v * v <= 1;
};
function inRoundRect(x, y, rx, ry, w, h, r) {
  const cx = Math.max(rx + r, Math.min(x, rx + w - r));
  const cy = Math.max(ry + r, Math.min(y, ry + h - r));
  return x >= rx && x <= rx + w && y >= ry && y <= ry + h && (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function distSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}
const neonAt = (x) => (x < 256 ? mix(PINK, VIOLET, x / 256) : mix(VIOLET, CYAN, (x - 256) / 256));

// Couleur d'un point (coordonnées dans l'espace 512), mascotScale < 1 pour le maskable.
function shade(x, y, maskable) {
  // Fond néon sombre + halos rose/cyan
  let col = mix(BG_TOP, BG_BOT, y / 512);
  const glow = (cx, cy, c, strength) => {
    const d = Math.hypot(x - cx, y - cy) / 340;
    const a = Math.max(0, 1 - d) ** 2 * strength;
    col = mix(col, c, a);
  };
  glow(60, 30, PINK, 0.5); glow(460, 40, CYAN, 0.45); glow(256, 540, VIOLET, 0.4);

  // Mascotte recentrée/réduite pour la zone sûre maskable
  const s = maskable ? 0.78 : 0.94;
  const mx = 256 + (x - 256) / s, my = 256 + (y - 256) / s;
  const blend = (c, a = 1) => { col = mix(col, c, a); };

  // Arceau du casque néon
  const dArc = Math.abs(Math.hypot(mx - 256, my - 262) - 196);
  if (dArc <= 11 && my < 268) blend(neonAt(mx));
  // Oreilles
  for (const cx of [152, 360]) {
    if (inCircle(mx, my, cx, 152, 44)) blend(mix(FUR_TOP, FUR_BOT, 0.4));
    if (inCircle(mx, my, cx, 152, 21)) blend(hex('#6f421d'));
  }
  // Tête
  if (inRoundRect(mx, my, 112, 118, 288, 262, 112)) blend(mix(FUR_TOP, FUR_BOT, (my - 118) / 262));
  // Oreillettes du casque
  if (inRoundRect(mx, my, 44, 228, 56, 118, 28)) blend(PINK);
  if (inRoundRect(mx, my, 412, 228, 56, 118, 28)) blend(CYAN);
  // Joues néon
  if (inEllipse(mx, my, 152, 292, 30, 18)) blend(PINK, 0.45);
  if (inEllipse(mx, my, 360, 292, 30, 18)) blend(CYAN, 0.45);
  // Museau, nez, bouche
  if (inEllipse(mx, my, 256, 322, 98, 70)) blend(MUZZLE);
  if (inEllipse(mx, my, 256, 300, 40, 26)) blend(DARK);
  if (distSegment(mx, my, 256, 326, 256, 344) <= 5) blend(DARK);
  if (distSegment(mx, my, 256, 344, 222, 362) <= 5) blend(DARK);
  if (distSegment(mx, my, 256, 344, 290, 362) <= 5) blend(DARK);
  // Yeux + reflets
  for (const cx of [186, 326]) {
    if (inCircle(mx, my, cx, 244, 17)) blend(EYE);
    if (inCircle(mx, my, cx + 6, 238, 6)) blend([255, 255, 255]);
  }
  // Orange sur la tête + feuille
  if (inCircle(mx, my, 256, 86, 48)) blend(ORANGE);
  if (inEllipse(mx, my, 292, 44, 30, 15, -0.5)) blend(LEAF);
  // Vague onsen en bas
  const waveY = 448 + Math.sin((mx / 512) * Math.PI * 4) * 10;
  if (Math.abs(my - waveY) <= 6 && mx > 56 && mx < 456) blend(CYAN, 0.85);
  return col;
}

function render(size, maskable) {
  const SS = 2, big = size * SS;
  const acc = new Float64Array(size * size * 3);
  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      const c = shade(((x + 0.5) / big) * 512, ((y + 0.5) / big) * 512, maskable);
      const i = (Math.floor(y / SS) * size + Math.floor(x / SS)) * 3;
      acc[i] += c[0]; acc[i + 1] += c[1]; acc[i + 2] += c[2];
    }
  }
  const rgba = Buffer.alloc(size * size * 4);
  for (let p = 0; p < size * size; p++) {
    for (let k = 0; k < 3; k++) rgba[p * 4 + k] = Math.round(acc[p * 3 + k] / (SS * SS));
    rgba[p * 4 + 3] = 255;
  }
  return encodePng(size, rgba);
}

mkdirSync(outDir, { recursive: true });
for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
]) {
  writeFileSync(join(outDir, name), render(size, maskable));
  console.log(`icône PWA : public/icons/${name} (${size}x${size})`);
}

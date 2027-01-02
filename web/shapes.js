// Every body the form can take, what it suits, and which ones a song gets. The bodies themselves are in form.blood and shapes/shapes.blood.
import { WIDE } from './parts.js';
const VOICE = 25, part = v => Math.max(0, Math.min(1, v));

/** What a body suits. The menu offers these as well. */
export const KINDS = ['soft', 'voice', 'guitar', 'dance', 'huge'];
// `steps`: the quietest and the loudest step it is for. `front`: only its front is worth seeing, so the camera stays there. `inside`: the page is in it.
// `high`: how far up the camera goes, `dist`: how far away it is, `near`: the closest it gets when the song is at its loudest. Closer, and nobody can tell what the newer ones are. `heavy`: it fills the screen, so hits and words move it less.
const any = [-0.4, 0.8], body = (name, kinds, steps, more) => ({ name, kinds: kinds.split(' '), steps, high: any, dist: 1, near: 2.6, ...more });
/** In the order Blood knows them: first the eight of form.blood, then those of shapes.blood. */
export const BODIES = [
  body('LIGHT', 'soft', [9, 9], { near: 0 }), // not for songs
  body('FLOWER', 'soft', [1, 3], { near: 0, high: [0.45, 1.25] }),
  body('MACHINE', 'dance', [2, 5], { near: 0 }),
  body('BLADE', 'guitar huge', [6, 7], { near: 0, dist: 1.2 }),
  body('CITY', 'dance', [3, 7], { near: 0, high: [0.35, 0.95], dist: 1.7, heavy: true }),
  body('TUNNEL', 'dance huge', [5, 6], { near: 0, high: [-0.08, 0.08], inside: true }),
  body('WAVE', 'guitar', [3, 6], { near: 0, high: [0.25, 0.75], dist: 1.3, heavy: true }),
  body('RIBBON', 'soft voice', [1, 3], { near: 0 }),
  body('JELLYFISH', 'soft', [1, 3], { high: [-0.3, 0.4] }),
  body('LANTERN', 'soft', [1, 3], { high: [-0.3, 0.5] }),
  body('SHELL', 'soft', [1, 4], { front: true }),
  body('FANS', 'soft', [2, 4], { front: true }),
  body('DANDELION', 'soft', [1, 3]),
  body('ROPE', 'voice', [1, 7], { high: [-0.3, 0.3] }),
  body('HORN', 'voice', [3, 7], { high: [-0.3, 0.4] }),
  body('VINE', 'guitar', [3, 6]),
  body('SAWS', 'guitar', [4, 6], { high: [0.2, 0.9] }),
  body('GLASS', 'guitar', [4, 7], { front: true }),
  body('CAGE', 'guitar', [3, 5], { high: [-0.2, 0.5] }),
  body('CROWN', 'guitar', [5, 7], { near: 3.1, high: [0.1, 0.6] }),
  body('DRUM', 'dance', [3, 6], { high: [-0.3, 0.6] }),
  body('PYRAMIDS', 'dance', [2, 5], { high: [-0.3, 0.6] }),
  body('CUBES', 'dance', [2, 5]),
  body('GYROSCOPE', 'dance', [2, 6]),
  body('SHUTTER', 'dance', [4, 6], { front: true }),
  body('TURBINE', 'dance', [5, 7], { front: true }),
  body('SWARM', 'dance', [4, 7]),
  body('BALL', 'dance', [3, 6]),
  body('LOOP', 'dance soft', [1, 4], { high: [0.2, 1] }),
  body('HOLE', 'huge', [5, 7], { near: 3.1, high: [0.25, 0.9] }),
  body('EYE', 'voice huge', [4, 7], { near: 3.1, front: true }),
  body('HEART', 'voice huge', [3, 7], { near: 3.1, front: true }),
  body('SERPENT', 'voice huge', [4, 7], { near: 3.1, high: [0, 0.7] }),
  body('CATHEDRAL', 'huge', [5, 7], { high: [-0.08, 0.08], inside: true }),
  body('COASTER', 'huge', [5, 7], { near: 3.1, high: [0, 0.7] }),
];

/**
 * What a whole song file is like, 0 to 1 each, from its sound at 16 kHz and its `traits` (mild.js). `soft`: it drives little. `guitar`: a wall of sound with no gaps.
 * `dance`: its deep hits come back evenly, and much of it is deep bass.
 * shortcut: the ranges come from 17 songs, mostly Japanese rock and pop. Widen them if other music piles up at one end.
 */
export function kindsOf(x, { press, air, wall, hits }) {
  const hop = 160, from = Math.max(0, (x.length >> 1) - 45 * 16000), n = Math.floor(Math.min(x.length - from, 90 * 16000) / hop), low = new Float32Array(n), a = 1 - Math.exp(-2 * Math.PI * 120 / 16000), b = 1 - Math.exp(-2 * Math.PI * 60 / 16000);
  let l1 = 0, l2 = 0, s1 = 0, s2 = 0, sub = 1e-9, all = 1e-9;
  for (let i = 0; i < n; i++) {
    let e = 0;
    for (let j = from + i * hop; j < from + (i + 1) * hop; j++) { l1 += a * (x[j] - l1); l2 += a * (l1 - l2); s1 += b * (x[j] - s1); s2 += b * (s1 - s2); e += l2 * l2; sub += s2 * s2; all += x[j] * x[j]; }
    low[i] = Math.log(e + 1e-6);
  }
  const jump = low.map((v, i) => i < 3 ? 0 : Math.max(0, v - low[i - 3])), same = [];
  // Ten seconds at a time: how well the deep hits fit onto themselves 0.28 to 1 s later.
  for (let k = 0; k + 1000 <= n; k += 500) {
    const mid = jump.subarray(k, k + 1000).reduce((p, q) => p + q) / 1000, v = jump.slice(k, k + 1000).map(q => q - mid), whole = v.reduce((p, q) => p + q * q, 0) || 1;
    let best = 0;
    for (let lag = 28; lag <= 100; lag++) { let c = 0; for (let i = lag; i < 1000; i++) c += v[i] * v[i - lag]; best = Math.max(best, c / whole * 1000 / (1000 - lag)); }
    same.push(best);
  }
  const steady = same.sort((p, q) => p - q)[same.length >> 1] ?? 0;
  return { soft: 1 - (press + air + wall + hits) / 4, guitar: (wall * 2 + air + press) / 4, dance: (part((steady - 0.1) / 0.4) + part((10 * Math.log10(sub / all) + 17) / 9)) / 2 };
}
const sungs = new WeakMap();
/** How much of a split song is sung, 0 to 1. */
function sung({ heard }) {
  if (!sungs.has(heard)) { const at = WIDE.findIndex(w => w[0] === VOICE); let n = 0; for (let i = at; i < heard.length; i += WIDE.length) if (heard[i] > 0.4) n++; sungs.set(heard, n * WIDE.length / heard.length); }
  return sungs.get(heard);
}

const KEY = 'shapes-seen', KEPT = 40;
const stored = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
let seen = stored();
/** Remembers what was on, over songs as well, so the next one gets others. */
export function note(name) {
  seen = [...seen.filter(n => n !== name), name].slice(-KEPT);
  try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* without storage it only remembers until the page closes */ }
}

/**
 * The bodies a song gets on one step, best first. `like`: how much it is of each kind (soft, guitar, dance), `parts`: the split song or null. A kind that was just taken counts for less, so a song gets
 * mostly what it is and a bit of what it is a bit, and what was on lately waits. `theme`: one kind picked in the menu, on every step. `keep`: one that has to stay.
 */
export function cast({ step, like, parts = null, theme = '', mild = false, keep = -1, most = 4, lately = seen }) {
  const want = { soft: like.soft, guitar: like.guitar, dance: like.dance, voice: parts ? 0.3 + 0.5 * sung(parts) : 0.5, huge: 0.55 };
  const fits = BODIES.map((b, i) => i).filter(i => {
    const { kinds, steps: [low, high] } = BODIES[i];
    if (low > 7) return false;
    return theme ? kinds.includes(theme) : step >= low && step <= high && (!mild || kinds.includes('soft') || kinds.includes('voice'));
  });
  const got = fits.includes(keep) ? [keep] : [];
  const worth = i => Math.max(...BODIES[i].kinds.map(k => want[k])) - 0.4 * (lately.indexOf(BODIES[i].name) + 1) / Math.max(1, lately.length);
  const used = i => { const k = BODIES[i].kinds.reduce((a, b) => want[b] > want[a] ? b : a); want[k] *= 0.75; };
  got.forEach(used);
  while (got.length < most) {
    const left = fits.filter(i => !got.includes(i));
    if (!left.length) break;
    const best = left.reduce((a, b) => worth(b) > worth(a) ? b : a);
    got.push(best);
    used(best);
  }
  return got;
}

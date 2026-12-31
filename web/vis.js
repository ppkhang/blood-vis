import { drawWord, letter } from './letters.js';
import { analyser } from './sound.js';

// Slots of the listening state, as in vis.blood.
const KICK = 0, SNARE = 1, SECTION = 4, DROP = 5, BANDS = 16, STATE = 2352, BINS = 1024, PANEL = 33, MAX_PANELS = 12;
const QUIET = 0, LOUD = 2;

const canvas = document.getElementById('c'), g = canvas.getContext('2d', { alpha: false });
const calm = document.getElementById('calm');
calm.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Two or three flat colours per page. `main` fills most of it.
const INKS = [
  { main: '#e8001c', ink: '#0b0b0d', paper: '#ffffff', hot: '#ffd400' },
  { main: '#1f2ff2', ink: '#0b0b0d', paper: '#ffffff', hot: '#ff2f5e' },
  { main: '#ffd400', ink: '#0b0b0d', paper: '#ffffff', hot: '#e8001c' },
  { main: '#ff3d74', ink: '#0b0b0d', paper: '#ffffff', hot: '#3fe0e0' },
];
const KICKS = ['ドン', 'バン', 'ズドン', 'ドガ', 'ゴッ'], SNARES = ['バキ', 'ザッ', 'ガキ', 'ズバッ', 'バッ'], GIANTS = [...'ドバンキガズサク'], DROPS = ['ドドン', 'ズドン', 'ドカン'];

// Every letter is drawn once up front, so a missing one stops the page at the start and not mid-song.
[...KICKS, ...SNARES, ...DROPS, ...GIANTS].join('').split('').forEach(letter);

const rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)], span = (a, b) => a + rnd() * (b - a);
/** Repeatable noise, so a drawing can hold still for a few frames. */
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** 1 falling to 0 over `d` seconds. */
const fall = (age, d) => Math.max(0, 1 - age / d) ** 3;

let blood, state, spec, cutsAt, outAt, W, H;
let inks = INKS[1], inksAt = -9, cuts = [], looks = [], words = [];
let now = 0, kickAt = -9, snareAt = -9, dropAt = -9, snares = 0, section = 0, tilt = 0;
let bands = new Float32Array(16), wave = new Float32Array(2048);
const floats = (p, n) => new Float32Array(blood.memory.buffer, p, n);

/** Runs the cuts through Blood and returns each panel as a list of corners. */
function slice(extra) {
  const c = floats(cutsAt, MAX_PANELS * 4);
  cuts.forEach((k, i) => {
    // A fresh cut flies open and settles.
    const gap = H * 0.016 + (H * 0.12) * fall(now - k.at, 0.28) + extra;
    c.set([k.panel, k.angle, k.pos, gap], i * 4);
  });
  const n = blood.vis_slice(cutsAt, cuts.length * 4, outAt, MAX_PANELS * PANEL, W, H), out = floats(outAt, MAX_PANELS * PANEL), panels = [];
  for (let i = 0; i < n; i++) {
    const pts = [];
    for (let k = 0; k < out[i * PANEL]; k++) pts.push([out[i * PANEL + 1 + k * 2], out[i * PANEL + 2 + k * 2]]);
    panels.push(pts);
  }
  return panels;
}
const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
const box = p => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };

const FILLS = ['main', 'ink', 'paper', 'main', 'hot'], ART = ['type', 'rays', 'slashes', 'blades', 'flat', 'type'];
function look(not) {
  let fill, art;
  do { fill = pick(FILLS); } while (fill === not?.fill);
  do { art = pick(ART); } while (art === not?.art);
  return { fill, art, seed: Math.floor(rnd() * 1e4), ch: pick(GIANTS), at: now };
}
/** Cuts the biggest panel across its long side. */
function cut() {
  if (cuts.length >= MAX_PANELS - 1) return;
  const panels = slice(0);
  let big = 0;
  panels.forEach((p, i) => { if (p.length > 2 && area(p) > area(panels[big])) big = i; });
  const b = box(panels[big]);
  cuts.push({ panel: big, angle: (b.w > b.h ? 0 : Math.PI / 2) + span(0.18, 0.5) * pick([-1, 1]), pos: span(-0.35, 0.35), at: now });
  looks.push(look(looks[big]));
}
function page(count) {
  cuts = [];
  looks = [look()];
  while (cuts.length < count - 1) cut();
}
/** Swaps the whole page's colours, at most about twice a second: fast full-screen flashes can trigger seizures. */
function recolour(to) {
  if (now - inksAt < (calm.checked ? 4 : 0.5)) return;
  inks = to ?? pick(INKS.filter(i => i !== inks));
  inksAt = now;
}

function say(list, big) {
  words = words.filter(w => now - w.at > 0.05).slice(-1);
  const last = words[0];
  words.forEach(w => { w.end = Math.min(w.end, now + 0.12); });
  const text = pick(list), size = Math.min(H * (big ? span(0.42, 0.6) : span(0.22, 0.32)), W * (big ? 0.9 : 0.6) / text.length);
  let x, y;
  do { x = span(0.28, 0.72) * W; y = span(0.3, 0.7) * H; } while (last && Math.hypot(x - last.x, y - last.y) < Math.min(W, H) * 0.25);
  words.push({ text, x, y, size, angle: span(-0.3, 0.12), fill: big ? 'paper' : pick(['paper', 'hot']), at: now, end: now + (big ? 0.7 : 0.5) });
}

const poly = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
const against = (fill, seed) => fill === 'ink' ? (seed % 2 ? 'main' : 'paper') : fill === 'paper' ? (seed % 2 ? 'main' : 'ink') : 'ink';

const art = {
  flat() {},
  /** One letter, far too big for its panel. */
  type(l, b) {
    const s = Math.max(b.w, b.h) * (1.15 + 0.12 * fall(now - kickAt, 0.2));
    g.save();
    g.translate(b.x + b.w * (0.35 + 0.3 * hash(l.seed)), b.y + b.h * 0.5);
    g.rotate((hash(l.seed + 1) - 0.5) * 0.5);
    g.transform(s / 100, 0, -0.22 * s / 100, s / 100, 0, 0);
    g.translate(-50, -50);
    g.fill(letter(l.ch));
    g.restore();
  },
  /** Focus lines closing in on a point. */
  rays(l, b) {
    const cx = b.x + b.w * (0.3 + 0.4 * hash(l.seed)), cy = b.y + b.h * (0.3 + 0.4 * hash(l.seed + 1)), far = b.w + b.h;
    const hold = Math.floor(now * 12) % 3, close = Math.min(b.w, b.h) * (0.42 - 0.24 * fall(now - kickAt, 0.25));
    g.beginPath();
    for (let i = 0; i < 34; i++) {
      const r = k => hash(l.seed + i * 7 + hold * 311 + k), a = (i + r(0) * 0.8) / 34 * Math.PI * 2, wide = 0.025 + r(1) * 0.055, near = close * (0.8 + r(2) * 0.9);
      g.moveTo(cx + Math.cos(a) * near, cy + Math.sin(a) * near);
      g.lineTo(cx + Math.cos(a - wide) * far, cy + Math.sin(a - wide) * far);
      g.lineTo(cx + Math.cos(a + wide) * far, cy + Math.sin(a + wide) * far);
      g.closePath();
    }
    g.fill();
  },
  /** Thick parallel bars rushing past. */
  slashes(l, b) {
    const n = 5, far = Math.hypot(b.w, b.h), step = far / n, run = (now * (0.6 + bands[3] * 2.5)) % 1;
    g.save();
    g.translate(b.x + b.w / 2, b.y + b.h / 2);
    g.rotate(-0.6 + hash(l.seed) * 0.5);
    for (let i = -1; i <= n; i++) g.fillRect(-far / 2 + (i + run) * step, -far, step * (0.25 + 0.4 * bands[(i + 16) % 8]), far * 2);
    g.restore();
  },
  /** The spectrum as a row of leaning blades. */
  blades(l, b) {
    const n = 9, w = b.w / n;
    g.beginPath();
    g.moveTo(b.x - w, b.y + b.h * 1.1);
    for (let i = -1; i <= n; i++) {
      const v = bands[Math.min(15, Math.abs(i) + (l.seed % 5))];
      g.lineTo(b.x + i * w, b.y + b.h * 0.98);
      g.lineTo(b.x + (i + 1.1) * w, b.y + b.h * (0.92 - v * 0.95));
    }
    g.lineTo(b.x + b.w + w * 2, b.y + b.h * 1.1);
    g.fill();
  },
};

/** The quiet page: flat colour and a single line, bent by the sound. */
function quiet() {
  g.fillStyle = inks.main;
  g.fillRect(-W, -H, W * 3, H * 3);
  const n = 15, hold = Math.floor(now * 12);
  if (quiet.hold !== hold) {
    quiet.hold = hold;
    analyser?.getFloatTimeDomainData(wave);
    quiet.line = Array.from({ length: n + 1 }, (_, i) => { let m = 0; for (let k = 0; k < 128; k++) { const v = wave[i * 128 + k]; if (Math.abs(v) > Math.abs(m)) m = v; } return (i % 2 ? 1 : -1) * Math.min(0.4, Math.abs(m) * 2.2); });
  }
  const line = quiet.line.map((v, i) => [(i / n) * 1.1 * W - 0.05 * W, H / 2 + v * H * Math.sin(i / n * Math.PI) + (0.5 - i / n) * H * 0.16]);
  g.beginPath();
  line.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.lineJoin = 'miter';
  g.miterLimit = 30;
  g.lineWidth = H * 0.028;
  g.strokeStyle = inks.ink;
  g.stroke();
}

function draw() {
  const hit = calm.checked ? 0 : fall(now - kickAt, 0.16), burst = fall(now - dropAt, 0.6);
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(tilt * fall(now - snareAt, 0.5));
  const zoom = 1.02 + hit * (section === LOUD ? 0.045 : 0.015);
  g.scale(zoom, zoom);
  g.translate(-W / 2, -H / 2);

  if (section === QUIET) quiet();
  else {
    g.fillStyle = inks.ink;
    g.fillRect(-W, -H, W * 3, H * 3);
    slice(burst * H * 0.22).forEach((p, i) => {
      if (p.length < 3) return;
      const l = looks[i];
      g.save();
      poly(p);
      g.fillStyle = inks[l.fill];
      g.fill();
      g.clip();
      g.fillStyle = inks[against(l.fill, l.seed)];
      art[l.art](l, box(p));
      g.restore();
    });
  }

  words = words.filter(w => now < w.end);
  for (const w of words) {
    const age = now - w.at, left = w.end - now;
    // Slams in from too big, overshoots, then sits dead still until it is cut away.
    const s = w.size * (age < 0.05 ? 1.9 - 20 * age : 0.9 + 0.1 * Math.min(1, (age - 0.05) / 0.05));
    const layers = [[inks.ink, 26, 7, 8], [inks.ink, 26], [inks[w.fill], 0]];
    if (left > 0.12) drawWord(g, w.text, w.x, w.y, s, w.angle, layers);
    else for (const side of [-1, 1]) {
      // Leaving: the word is sliced along a diagonal and its halves slide apart.
      const slide = (1 - left / 0.12) * w.size * 0.5 * side, far = W + H;
      g.save();
      g.translate(w.x + slide, w.y - slide * 0.5);
      g.rotate(-0.46);
      g.beginPath();
      g.rect(-far, side < 0 ? -far : 0, far * 2, far);
      g.clip();
      g.rotate(0.46);
      drawWord(g, w.text, 0, 0, s, w.angle, layers);
      g.restore();
    }
  }
  g.restore();

  // The drop: a beat of black with one cut across it, before everything bursts.
  if (now - dropAt < 0.1) {
    g.fillStyle = inks.ink;
    g.fillRect(0, 0, W, H);
    g.fillStyle = inks.paper;
    poly([[0, H * 0.78], [W, H * 0.2], [W, H * 0.23], [0, H * 0.8]]);
    g.fill();
  }
}

let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  now += dt;
  const bytes = new Uint8Array(blood.memory.buffer, spec, BINS);
  if (analyser) analyser.getByteFrequencyData(bytes);
  blood.vis_hear(state, STATE, spec, BINS, dt);
  const s = floats(state, STATE);
  bands.set(s.subarray(BANDS, BANDS + 16));
  const was = section;
  section = s[SECTION];
  if (s[DROP]) {
    dropAt = now;
    inksAt = -9;
    recolour(INKS[0]);
    page(7);
    say(DROPS, true);
    words.at(-1).at = now + 0.1;
    words.at(-1).end = now + 1.1;
  } else if (section !== was) {
    words = [];
    recolour(section === QUIET ? INKS[1] : undefined);
    if (section !== QUIET) page(3);
  }
  if (section !== QUIET && now - dropAt > 0.5) {
    if (s[KICK]) {
      kickAt = now;
      say(KICKS, section === LOUD);
    }
    if (s[SNARE]) {
      snareAt = now;
      tilt = span(0.02, 0.06) * pick([-1, 1]) * (calm.checked ? 0 : 1);
      snares++;
      if (snares % 8 === 0) { recolour(); page(section === LOUD ? 5 : 2); }
      else if (snares % 2 || section === LOUD) cut();
      if (!s[KICK] && section === LOUD) say(SNARES, false);
    }
  }
  draw();
}

function resize() {
  const d = Math.min(2, devicePixelRatio);
  W = Math.max(1, innerWidth);
  H = Math.max(1, innerHeight);
  canvas.width = W * d;
  canvas.height = H * d;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  g.setTransform(d, 0, 0, d, 0, 0);
}

let idle;
const wake = () => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => analyser && document.body.classList.toggle('idle', !document.getElementById('stop').hidden), 2500);
};
['pointermove', 'pointerdown', 'keydown'].forEach(e => addEventListener(e, wake));

try {
  blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm'))).instance.exports;
  blood.__wasm_call_ctors?.();
  const alloc = n => { const p = blood.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('out of memory'); new Uint8Array(blood.memory.buffer, p, n).fill(0); return p; };
  state = alloc(STATE * 4);
  spec = alloc(BINS);
  cutsAt = alloc(MAX_PANELS * 16);
  outAt = alloc(MAX_PANELS * PANEL * 4);
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
} catch (e) {
  document.getElementById('note').textContent = `Could not start: ${e.message}. Run build.ps1 first?`;
  throw e;
}

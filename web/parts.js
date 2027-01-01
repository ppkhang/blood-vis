// The drums and the singer of a song file, each heard alone before it plays. split.js fills this in, form.js reads it by song time.
export const RATE = 44100, STEP = 1 / 60;
import { TEN, drums, bass, bassline, rest } from './hear.js';
/** Slots past the ones vis.wasm has, only there for a song that was taken apart: a crash, the bass's notes, pitch (0 to 1 over its range) and level, what guitars, keys and the rest strike and how loud they stay, and what starts in each of their ten ranges. */
export const CRASH = 64, BASSED = 65, DEEP = 66, LOWS = 67, STRUCK = 68, STAYS = 69, TENS = 70, SLOTS = 80;
const KICK = 0, SNARE = 1, HAT = 2, LEVEL = 3, WEIGHT = 32, SCENE = 34, VOICE = 25, SHIFT = 26, STRAIN = 27, PHRASE = 10, MOVED = 11, BENT = 18, HOLDS = 19;
/** What is kept: the slot in vis.wasm, who it is about (0 drums, 1 singer, 2 only what `fillIn` writes), and whether it is there for one frame only. */
export const WIDE = [[KICK, 0, 1], [SNARE, 0, 1], [HAT, 0, 1], [WEIGHT, 0], [SCENE, 0, 1], [VOICE, 1], [SHIFT, 1], [STRAIN, 1], [PHRASE, 1, 1], [MOVED, 1, 1], [BENT, 1], [HOLDS, 1],
  [CRASH, 2, 1], [BASSED, 2, 1], [DEEP, 2], [LOWS, 2], [STRUCK, 2, 1], [STAYS, 2], ...TEN.map((_, k) => [TENS + k, 2, 1])];
const at = slot => WIDE.findIndex(w => w[0] === slot), part = v => Math.max(0, Math.min(1, v));

/** How loud each step is, in dB. */
export function loudness(steps, sample, out = new Float32Array(steps), from = 0) {
  const n = RATE * STEP;
  for (let s = from; s < steps; s++) { let e = 0; for (let i = s * n; i < (s + 1) * n; i++) e += sample(i) ** 2; out[s] = 10 * Math.log10(e / n + 1e-10); }
  return out;
}
/** The loud moments: only one step in twenty is louder. */
export const loud = v => v.slice().sort()[Math.floor((v.length - 1) * 0.95)];

/** The singer alone needs no guessing: they sing as loud as their track is, and a line starts after a breath. `mix`: how loud the whole song gets. */
export function finish(heard, level, mix) {
  // Without a singer the track holds leftovers, which must not count as singing however quiet all of it is.
  const top = Math.max(loud(level), mix - 20), wide = WIDE.length;
  let rested = 1;
  // 6 dB over the loud moments is full, 30 dB below that is nothing. So a voice swings as far as vis.wasm lets it on a whole song.
  for (let s = 0; s < level.length; s++) {
    const v = part(1 + (Math.max(...level.subarray(Math.max(0, s - 3), s + 1)) - top - 6) / 30), o = s * wide;
    if (v < 0.4) rested += STEP;
    heard[o + at(PHRASE)] = v > 0.5 && rested > 0.2 ? 1 : 0;
    if (v > 0.5) rested = 0;
    heard[o + at(VOICE)] = v;
  }
  return heard;
}

/** Writes down what hear.js finds in the drums, the bass and the rest. `rows` are its measurements, `low` the sound of the bass. */
export function fillIn(heard, { kit, deep, pluck, ten }, low, mix) {
  const wide = WIDE.length, n = heard.length / wide, set = (slot, i, v) => { const o = i * wide + at(slot); if (i < n) heard[o] = Math.max(heard[o], v); }, hits = (slot, list) => list.forEach(([i, v]) => set(slot, i, v));
  for (let i = 0; i < n; i++) for (const slot of [KICK, SNARE, HAT, WEIGHT]) heard[i * wide + at(slot)] = 0;
  const d = drums(kit, mix), hz = bassline(low), notes = bass(deep, pluck, hz, mix), r = rest(ten, mix);
  hits(KICK, d.kick); hits(SNARE, d.snare); hits(HAT, d.hat); hits(CRASH, d.crash); hits(BASSED, notes); hits(STRUCK, r.struck); r.ten.forEach((list, k) => hits(TENS + k, list.map(([i]) => [i, 1])));
  // vis.wasm weighs a drum for a few frames as well.
  for (const [i, v] of d.size) for (let k = 0; k < 4; k++) set(WEIGHT, i + k, v);
  const tuned = notes.map(x => x[2]).filter(Boolean).sort((a, b) => a - b), from = tuned[Math.floor(tuned.length * 0.05)] ?? 40, span = Math.max(1, Math.log2((tuned[Math.floor(tuned.length * 0.95)] ?? 80) / from)), full = [Math.max(loud(deep), mix - 20), Math.max(loud(r.full), mix - 20)];
  let pitch = 0.5, k = 0;
  for (let i = 0; i < n; i++) {
    while (k < notes.length && notes[k][0] <= i) { if (notes[k][2]) pitch = part(Math.log2(notes[k][2] / from) / span); k++; }
    set(DEEP, i, pitch); set(LOWS, i, part(1 + (deep[i] - full[0]) / 24)); set(STAYS, i, part(1 + (r.full[i] - full[1]) / 24));
  }
  return heard;
}

/** Puts what was heard at second `t` into the frame `s`. What lasts one frame comes exactly once however fast the screen is, and not at all after a jump. */
export function put(s, song, t) {
  const now = Math.min(song.heard.length / WIDE.length, Math.floor(t / STEP)) - 1, from = now >= song.last && now - song.last < 15 ? song.last : now;
  song.last = now;
  // Stopped or silent: the mix knows better.
  if (now < 0 || s[LEVEL] < 0.01) return;
  WIDE.forEach(([slot, , once], i) => {
    let v = once ? 0 : song.heard[now * WIDE.length + i];
    if (once) for (let k = from + 1; k <= now; k++) v = Math.max(v, song.heard[k * WIDE.length + i]);
    s[slot] = v;
  });
}

/** How close the next kick and the next snare are, 0 to 1 over the last quarter of a second. Only ones that come after a rest: fast drums leave no time to wind up. */
export function ahead(song) {
  const wide = WIDE.length, far = 15;
  return [KICK, SNARE].map(slot => {
    const hit = i => song.heard[i * wide + at(slot)] > 0;
    for (let d = 1; d <= far; d++) if (hit(song.last + d)) { for (let k = 1; k <= 18; k++) if (hit(song.last + d - k)) return 0; return (1 - d / (far + 1)) ** 2; }
    return 0;
  });
}

const SPLITS = 'splits', MADE_BY = ['./hear.js', './parts.js', './split.js', './vis.wasm', './models/split/voice-drums.onnx'];
/** The name a split is kept under: the song's bytes and what listened to them. So a renamed file is still known, and a changed listener starts over. */
export async function nameOf(bytes) {
  const by = await Promise.all(MADE_BY.map(async f => { const { status, headers } = await fetch(new URL(f, import.meta.url), { method: 'HEAD' }); return [f, status, headers.get('last-modified'), headers.get('content-length')].join(); }));
  const [song, ears] = (await Promise.all([bytes, new TextEncoder().encode(by.join())].map(b => crypto.subtle.digest('SHA-256', b)))).map(h => Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join(''));
  return `/${SPLITS}/${song}/${ears}`;
}
/** What was kept under this name, or null. The sounds the singer holds are in a header. */
export async function kept(name) {
  const got = await (await caches.open(SPLITS)).match(name);
  return got ? { heard: new Float32Array(await got.arrayBuffer()), holds: JSON.parse(got.headers.get('holds') ?? '[]') } : null;
}
/** Keeps a split in this browser, and only the newest `most`: a song takes 1 to 4 MB. */
export async function keep(name, { heard, holds = [] }, most = 100) {
  const box = await caches.open(SPLITS);
  await box.put(name, new Response(heard, { headers: { holds: JSON.stringify(holds.map(h => h.map(t => +t.toFixed(3)))) } }));
  // shortcut: the one saved first goes first, even if it is played every day. Save again on each play if that ever matters.
  const all = await box.keys();
  await Promise.all(all.slice(0, Math.max(0, all.length - most)).map(k => box.delete(k)));
}

/** Takes a song apart, or remembers how it was the last time, which costs nothing and so comes even after `signal`. `tell` gets how far it is, 0 to 1. Gives null when it cannot be done here, and after `signal` stops it. */
export async function takeApart(file, signal, tell) {
  const bytes = await file.arrayBuffer(), name = await nameOf(bytes).catch(() => null), known = name && await kept(name).catch(() => null);
  if (known) return { ...known, last: -1 };
  if (signal.aborted || !(await navigator.gpu?.requestAdapter())) return null;
  const all = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes), l = all.getChannelData(0).slice(), r = all.getChannelData(all.numberOfChannels - 1).slice();
  // shortcut: all of it is in memory at once, so nothing over 10 minutes. Decode in parts if long mixes need this.
  if (signal.aborted || all.duration > 600) return null;
  const w = new Worker(new URL('./split.js', import.meta.url), { type: 'module' });
  try {
    return await new Promise((ok, no) => {
      signal.addEventListener('abort', () => ok(null), { once: true });
      w.onerror = e => no(new Error(e.message ?? 'the splitter could not load'));
      w.onmessage = ({ data }) => { if (data.error) no(new Error(data.error)); else if (data.missing) ok(null); else if (data.heard) { if (name) keep(name, data).catch(e => console.warn('Could not keep the split:', e)); ok({ heard: data.heard, holds: data.holds, last: -1 }); } else tell(data.read); };
      w.postMessage({ l, r }, [l.buffer, r.buffer]);
    });
  } finally { w.terminate(); }
}

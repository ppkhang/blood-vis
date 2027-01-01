// The drums and the singer of a song file, each heard alone before it plays. split.js fills this in, form.js reads it by song time.
export const RATE = 44100, STEP = 1 / 60;
const KICK = 0, SNARE = 1, HAT = 2, LEVEL = 3, WEIGHT = 32, SCENE = 34, VOICE = 25, SHIFT = 26, STRAIN = 27, PHRASE = 10, MOVED = 11, BENT = 18, HOLDS = 19;
/** What is kept: the slot in vis.wasm, who it is about (0 drums, 1 singer), and whether it is there for one frame only. */
export const WIDE = [[KICK, 0, 1], [SNARE, 0, 1], [HAT, 0, 1], [WEIGHT, 0], [SCENE, 0, 1], [VOICE, 1], [SHIFT, 1], [STRAIN, 1], [PHRASE, 1, 1], [MOVED, 1, 1], [BENT, 1], [HOLDS, 1]];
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

/** Takes a song apart. `tell` gets how far it is, 0 to 1. Gives null when it cannot be done here, and after `signal` stops it. */
export async function takeApart(file, signal, tell) {
  if (signal.aborted || !(await navigator.gpu?.requestAdapter())) return null;
  const all = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await file.arrayBuffer()), l = all.getChannelData(0).slice(), r = all.getChannelData(all.numberOfChannels - 1).slice();
  // shortcut: all of it is in memory at once, so nothing over 10 minutes. Decode in parts if long mixes need this.
  if (signal.aborted || all.duration > 600) return null;
  const w = new Worker(new URL('./split.js', import.meta.url), { type: 'module' });
  try {
    return await new Promise((ok, no) => {
      signal.addEventListener('abort', () => ok(null), { once: true });
      w.onerror = e => no(new Error(e.message ?? 'the splitter could not load'));
      w.onmessage = ({ data }) => { if (data.error) no(new Error(data.error)); else if (data.missing) ok(null); else if (data.heard) ok({ heard: data.heard, last: -1 }); else tell(data.read); };
      w.postMessage({ l, r }, [l.buffer, r.buffer]);
    });
  } finally { w.terminate(); }
}

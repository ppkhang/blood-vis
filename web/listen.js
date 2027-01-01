// The lyrics ear, in its own thread: reads a whole song file ahead of the music with ReazonSpeech k2-v2, looks the lyrics up
// on lrclib.net, and sends back which word to show when, better and better as it gets further.
import * as ort from './models/lib/ort.webgpu.bundle.min.mjs';
import { titles, sameSong, askAll, linesOf, align, written, slide, sharpen, again, plan } from './lines.js';

const RATE = 16000, WINDOW = 8, EDGE = 0.5, PAD = 0.5, MATCH = 0.3;
ort.env.wasm.wasmPaths = { wasm: new URL('./models/lib/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, navigator.hardwareConcurrency >> 1)) : 1;
ort.env.logLevel = 'error';

// 80 bands, 100 times a second, worked out the way Kaldi does it: what the model was trained on.
const N = 400, HOP = 160, F = 512, BANDS = 80, mel = f => 1127 * Math.log(1 + f / 700), lo = mel(20), step = (mel(7600) - lo) / (BANDS + 1);
const hann = Float64Array.from({ length: N }, (_, i) => (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))) ** 0.85);
const bank = Array.from({ length: BANDS }, (_, b) => {
  const l = lo + b * step, w = [];
  for (let k = 0; k < F / 2; k++) { const m = mel(k * RATE / F), v = Math.min(m - l, l + 2 * step - m) / step; if (v > 0) w.push([k, v]); }
  return w;
});
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) for (let k = 0, h = len >> 1; k < h; k++) {
    const a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a);
    for (let i = k; i < n; i += len) { const j = i + h, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
  }
}
function features(x) {
  const T = Math.floor((x.length + HOP / 2) / HOP), out = new Float32Array(T * BANDS), at = i => x[i < 0 ? -i - 1 : i >= x.length ? 2 * x.length - 1 - i : i];
  for (let t = 0; t < T; t++) {
    const re = new Float64Array(F), im = new Float64Array(F), from = t * HOP + HOP / 2 - N / 2;
    let mean = 0;
    for (let i = 0; i < N; i++) mean += (re[i] = at(from + i)) / N;
    for (let i = N - 1; i >= 0; i--) re[i] = (re[i] - mean - 0.97 * (re[Math.max(0, i - 1)] - mean)) * hann[i];
    fft(re, im);
    for (let b = 0; b < BANDS; b++) { let e = 0; for (const [k, w] of bank[b]) e += w * (re[k] ** 2 + im[k] ** 2); out[t * BANDS + b] = Math.log(Math.max(e, 1.1920929e-7)); }
  }
  return [out, T];
}

let enc, dec, join, chars, number;
async function load() {
  const get = n => ort.InferenceSession.create(new URL(`./models/reazon/${n}-epoch-99-avg-1.int8.onnx`, import.meta.url).href, { executionProviders: ['wasm'] });
  const list = await fetch(new URL('./models/reazon/tokens.txt', import.meta.url));
  if (!list.ok) throw new Error('The speech model is not in web/models/reazon');
  chars = [];
  for (const l of (await list.text()).split('\n')) { const i = l.lastIndexOf('\t'); if (i > 0) chars[+l.slice(i + 1)] = l.slice(0, i); }
  number = new Map(chars.map((c, i) => [c, i]));
  enc = await get('encoder'); dec = await get('decoder'); join = await get('joiner');
}
const run = async (net, ...feeds) => (await net.run(Object.fromEntries(net.inputNames.map((n, i) => [n, feeds[i]]))))[net.outputNames[0]];
/** What the model makes of `x`, 25 steps a second: both questions below are asked of this. */
async function hear(x) {
  const pad = PAD * RATE, y = new Float32Array(x.length + 2 * pad);
  y.set(x, pad);
  const [f, T] = features(y), { data, dims } = await run(enc, new ort.Tensor('float32', f, [1, T, BANDS]), new ort.Tensor('int64', BigInt64Array.of(BigInt(T)), [1]));
  return { data, steps: dims[1], wide: dims[2], each: y.length / RATE / dims[1] };
}
const states = new Map();
/** The model's memory after the characters `a` and `b`. The same pairs come up all the time. */
async function after(a, b) {
  const k = a * 65536 + b;
  if (!states.has(k)) states.set(k, (await run(dec, new ort.Tensor('int64', BigInt64Array.of(BigInt(a), BigInt(b)), [1, 2]))).data.slice());
  return states.get(k);
}
/** How likely every character is, for many [step, state] at once: asking one by one takes ten times as long. */
async function likely(h, asks) {
  const n = asks.length, a = new Float32Array(n * h.wide), b = new Float32Array(n * h.wide);
  asks.forEach(([step, state], i) => { a.set(h.data.subarray(step * h.wide, (step + 1) * h.wide), i * h.wide); b.set(state, i * h.wide); });
  return (await run(join, new ort.Tensor('float32', a, [n, h.wide]), new ort.Tensor('float32', b, [n, h.wide]))).data;
}
/**
 * First question: what is sung? Every character, as [character, second, how sure]. `push`: how readily it guesses instead of staying
 * silent. Without one it gives up on whole windows of loud music, and which ones hangs on where the window happens to start.
 */
async function read(h, push) {
  const out = [], MANY = 8;
  let old = 0, state = await after(0, 0);
  for (let t = 0; t < h.steps; ) {
    const n = Math.min(MANY, h.steps - t), all = await likely(h, Array.from({ length: n }, (_, i) => [t + i, state])), V = all.length / n;
    let i = 0;
    for (; i < n; i++) {
      const v = all.subarray(i * V, (i + 1) * V);
      let k = 1, sum = 0;
      for (let x = 2; x < V; x++) if (v[x] > v[k]) k = x;
      if (v[0] - push >= v[k]) continue;
      for (let x = 0; x < V; x++) sum += Math.exp(v[x] - v[k]);
      out.push([chars[k], (t + i) * h.each - PAD, 1 / sum]);
      state = await after(old, k);
      old = k;
      i++;
      break;
    }
    t += i;
  }
  return out;
}
/**
 * Second question: when is this sung? `ask` holds the characters as { k: number in the model's list, t: second it should be around }.
 * Gives each a second, or undefined where it cannot be told. The best way through all steps, with every character up to NEAR seconds off.
 */
const NEAR = 1.5, SKIP = -5, CLEAR = -2.5;
async function find(h, ask) {
  const n = ask.length, asks = [], rows = [], when = s => s * h.each - PAD, held = [];
  for (let u = 0; u <= n; u++) held.push(await after(ask[u - 2]?.k ?? 0, ask[u - 1]?.k ?? 0));
  for (let s = 0; s < h.steps; s++) {
    const row = [];
    for (let u = 0; u <= n; u++) if ((!u || ask[u - 1].t - NEAR <= when(s)) && (u === n || ask[u].t + NEAR >= when(s))) { row.push([u, asks.length]); asks.push([s, held[u]]); }
    rows.push(row);
  }
  // For each: how likely silence is, and the next character.
  const quiet = new Float32Array(asks.length), next = new Float32Array(asks.length), at = rows.flat();
  for (let i = 0; i < asks.length; i += 128) {
    const some = asks.slice(i, i + 128), all = await likely(h, some), V = all.length / some.length;
    some.forEach((_, j) => {
      const v = all.subarray(j * V, (j + 1) * V), k = ask[at[i + j][0]]?.k;
      let top = -Infinity, sum = 0;
      for (let x = 0; x < V; x++) if (v[x] > top) top = v[x];
      for (let x = 0; x < V; x++) if (v[x] > top - 10) sum += Math.exp(v[x] - top);
      const whole = top + Math.log(sum);
      quiet[i + j] = v[0] - whole;
      next[i + j] = k ? v[k] - whole : -6;
    });
  }
  let best = new Float64Array(n + 1).fill(-Infinity);
  const how = [];
  for (const [u] of rows[0]) best[u] = 0;
  for (const row of rows) {
    const now = new Float64Array(n + 1).fill(-Infinity), way = new Int8Array(n + 1), late = new Uint8Array(n + 1);
    // Left the row behind: that character was not sung where it should be.
    const first = row[0]?.[0] ?? n;
    for (let u = 0; u < first; u++) if (best[u] + SKIP > best[u + 1]) { best[u + 1] = best[u] + SKIP; late[u + 1] = 1; }
    for (const [u, i] of row) {
      if (best[u] + quiet[i] > now[u]) { now[u] = best[u] + quiet[i]; way[u] = 0; }
      if (u < n && best[u] + next[i] > now[u + 1]) { now[u + 1] = best[u] + next[i]; way[u + 1] = 1; }
      if (u < n && now[u] + SKIP > now[u + 1]) { now[u + 1] = now[u] + SKIP; way[u + 1] = 2; }
    }
    best = now;
    how.push([way, late]);
  }
  const out = Array(n).fill(undefined);
  let u = best.indexOf(Math.max(...best));
  for (let s = h.steps - 1; s >= 0 && u; s--) {
    const [way, late] = how[s];
    while (u && way[u] === 2) u--;
    if (u && way[u] === 1) { u--; const i = rows[s].find(r => r[0] === u)?.[1]; if (next[i] > CLEAR) out[u] = when(s); }
    while (u && late[u]) u--;
  }
  return out;
}

const wait = ms => new Promise(r => setTimeout(r, ms));
/** Everything that might be this song. Only guessed titles are sent, one after another, as the service asks. */
/** Lyrics from lrclib.net, which often has times. */
const until = late => AbortSignal.any([AbortSignal.timeout(10000), late]);
async function lrclib(q, late) {
  const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { headers: { 'Lrclib-Client': 'music-visualizer' }, signal: until(late) });
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).filter(r => !r.instrumental && (r.syncedLyrics || r.plainLyrics)).map(r => ({ id: r.id, name: r.trackName, from: 'LRCLIB', long: r.duration, lines: linesOf(r) }));
}
/** VocaDB, and UtaiteDB for cover singers, which runs on the same software. Songs by their exact name, never with times. */
const vocadb = (host, from) => async (q, late) => {
  const res = await fetch(`https://${host}/api/songs?${new URLSearchParams({ query: q, nameMatchMode: 'Exact', maxResults: 5, sort: 'FavoritedTimes', fields: 'Lyrics', lang: 'Default' })}`, { signal: until(late) });
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).items.flatMap(s => s.lyrics.filter(l => l.translationType === 'Original' && l.value).map(l => ({ id: host + l.id, name: s.name, from, long: s.lengthSeconds, lines: linesOf({ plainLyrics: l.value }) })));
};
/** What every site has for these titles. A site that does not answer is left out and counted in `down`: the others, or the model alone, will do. */
async function lookUp(name, tag, timed) {
  const names = titles(name, tag);
  // A file takes longer than this to read, so there a slow site costs nothing, and one that hangs is asked once more.
  const { all: found, down } = await askAll([lrclib, vocadb('vocadb.net', 'VocaDB'), vocadb('utaitedb.net', 'UtaiteDB')], names, { grace: timed ? 2000 : 10000, most: timed ? 9000 : 15000, counts: s => sameSong(s.name, names) && (!timed || s.lines[0]?.at != null) });
  // The same lyrics are often there many times over. The first site to have them gets the credit.
  const all = new Map();
  for (const s of found.flat()) { const k = s.lines.map(l => l.text).join('') + (s.lines[0]?.at != null); if (s.lines.length && (all.get(k)?.from ?? s.from) === s.from) all.set(k, s); }
  return { found: [...all.values()], down };
}

let era = 0, at = 0, playing = true, model;
/** What has been heard so far of a song that cannot be read ahead: its sound, and which tenths of a second are there. */
let live = null;
/** Reads one song. `song` is mono at 16 kHz. Starts where the music is, and does what was skipped last. With `live`, its length in seconds, the sound comes in while it plays. */
async function follow({ song, live: length, name, tag }) {
  const along = live = length ? { x: song = new Float32Array(Math.ceil(length * RATE)), there: new Uint8Array(Math.ceil(length * 10)) } : null;
  const mine = ++era, long = song.length / RATE, todo = [], heard = [], eager = [], ears = new Map(), asked = new Map();
  let sheets = [], best = null, deaf = null, locked = false, chosen = null, online = null;
  for (let t = 0; t < long - 1; t += WINDOW - 2 * EDGE) todo.push(t);
  const total = todo.length;
  // The words are known now, so each part is asked when they are sung. Again only if they turn out to belong elsewhere.
  const settle = async () => {
    for (const [t, h] of ears) {
      if (!best || mine !== era) return;
      const ask = best.lines.flatMap(l => l.chars.map(([c, s], i) => ({ line: l.line, i, k: number.get(c), t: s }))).filter(c => c.t > t - 0.5 && c.t < t + WINDOW + 0.5);
      const key = best.s.id, old = asked.get(t);
      if (!ask.length || (old?.key === key && old.many === ask.length && Math.abs(old.mean - ask.reduce((a, c) => a + c.t, 0) / ask.length) < 0.3)) continue;
      asked.set(t, { key, many: ask.length, mean: ask.reduce((a, c) => a + c.t, 0) / ask.length, found: (await find(h, ask.map(c => ({ k: c.k, t: c.t - t })))).map((s, i) => [ask[i], s === undefined ? s : s + t]).filter(([, s]) => s !== undefined && inside(s, t)) });
    }
  };
  // While listening along and not in place yet: what the last few seconds sound like, asked again and again. Not for ever: after a hundred characters these are not the lyrics.
  let now = [], next = 4;
  const inside = (s, t) => (s >= t + EDGE || !t) && (s < t + WINDOW - EDGE || t + WINDOW >= long);
  const tell = async done => {
    if (mine !== era) return;
    const by = (a, b) => a[1] - b[1];
    heard.sort(by); eager.sort(by);
    best = null;
    if (along && !deaf) {
      // Only what was sung so far is known, but the lyrics have times: once it is clear how far those are off, all that comes next is right too.
      // Known songs are there twenty times over, cut and timed a little differently. Changing between those makes the words jump, so the one in use
      // stays until another is clearly better, and to begin with one as long as this recording comes before a live version.
      const worth = f => f.points * (Math.abs(f.s.long - long) < 3 ? 1.2 : 1) * (f.s === chosen ? 1.2 : 1);
      const [f] = sheets.map(s => ({ s, ...slide(s.lines, heard.concat(now)) })).filter(f => f.sure).sort((a, b) => worth(b) - worth(a));
      chosen = f?.s ?? chosen;
      if (f) best = { s: f.s, ...align(f.s.lines, heard, false, false, f.shift) };
      locked = !!best;
    } else if (!deaf) {
      // Songs half in English match badly, as the model only knows Japanese. A sheet timed for this very recording needs less proof.
      const need = f => f.shift !== null && Math.abs(f.shift) < 2 && Math.abs(f.s.long - long) < 3 ? MATCH * 0.4 : MATCH;
      // Lyrics with times win over ones without that fit about as well.
      const rank = f => f.score / need(f) * (f.shift === null ? 1 : 1.15);
      // Read from the start without gaps so far.
      const front = !todo.length || todo[0] === (total - todo.length) * (WINDOW - 2 * EDGE);
      const fits = sheets.map(s => ({ s, ...align(s.lines, heard, done, front) })).filter(f => f.score >= need(f) && f.lines.length).sort((a, b) => rank(b) - rank(a));
      if (fits.length) {
        best = fits[0];
        // Enough heard to tell: the rest need not be compared again.
        if (heard.length > 40) sheets = fits.filter(f => f.score > best.score * 0.8).slice(0, 4).map(f => f.s);
      }
    }
    // Nothing to compare with, or nothing certain yet while listening along: a hundred characters without a match mean the lyrics are wrong.
    const guess = !best && (deaf || (along && heard.length < 100));
    if (guess) {
      // A sheet with times for a recording of the same length has to be taken at its word.
      const s = sheets.filter(x => x.lines[0]?.at != null && Math.abs(x.long - long) < 2).sort((a, b) => Math.abs(a.long - long) - Math.abs(b.long - long))[0];
      best = s && { s, score: 1, lines: written(s.lines) };
    }
    if (best && !guess) {
      await settle();
      if (mine !== era) return;
      const sung = new Map();
      for (const { key, found } of asked.values()) if (key === best.s.id) for (const [c, s] of found) { if (!sung.has(c.line)) sung.set(c.line, []); sung.get(c.line)[c.i] = s; }
      best.lines = again(sharpen(best.lines, sung));
    }
    postMessage({ plan: plan(heard, eager, best?.lines ?? []), read: 1 - todo.length / total, done, guess: !!(best && guess), sheet: !!(best && (deaf || !guess)), from: best?.s.from, score: best?.score ?? 0, tried: sheets.length, online, words: heard.length, heard: best?.lines.filter(l => !l.guess).length ?? 0, lines: best?.lines.length ?? 0, deaf });
  };
  const looked = lookUp(name, tag, along).then(({ found: s, down }) => {
    online = { found: s.length, down };
    // Without times, lyrics say nothing about what comes next.
    sheets = along ? s.filter(x => x.lines[0]?.at != null) : s;
    if (along) return tell(false);
  });
  try { await (model ??= load()); } catch (e) { model = null; deaf = e.message; todo.length = 0; }
  while (todo.length && mine === era) {
    const i = along ? todo.findIndex(t => along.there.subarray(t * 10, (t + WINDOW) * 10).every(Boolean)) : Math.max(0, todo.findIndex(t => t + WINDOW > at));
    if (i < 0) {
      const to = along.there.lastIndexOf(1) / 10, from = Math.max(0, to - WINDOW);
      if (locked || to < next || !sheets.length || heard.length > 100 || !along.there.subarray(from * 10, to * 10).every(Boolean)) { await wait(200); continue; }
      next = to + 2;
      const x = song.slice(from * RATE, to * RATE), loud = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
      if (loud < 0.003) continue;
      const known = Math.max(0, ...heard.map(h => h[1]));
      now = (await read(await hear(x.map(v => v * 0.9 / loud)), 1)).map(([c, s, p]) => [c, s + from, p]).filter(([, s]) => s > known + 0.1);
      await tell(false);
      continue;
    }
    now = [];
    const [t] = todo.splice(i, 1), x = song.slice(t * RATE, (t + WINDOW) * RATE), began = performance.now();
    const loud = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    // Under about -50 dB there is nothing to read, and turning it up would only invent words.
    if (loud > 0.003) {
      for (let k = 0; k < x.length; k++) x[k] *= 0.9 / loud;
      // Neighbouring windows overlap, and each keeps only its middle: words at the very edge are cut in half.
      const keep = c => c.map(([a, s, p]) => [a, s + t, p]).filter(([, s]) => inside(s, t)), h = await hear(x), got = keep(await read(h, 1));
      ears.set(t, h);
      heard.push(...got);
      // Loud, fast repeating makes the model go quiet. When it hears next to nothing, it gets a push to guess.
      if (got.length < 10) eager.push(...keep(await read(h, 2)));
    }
    if (todo.length) await tell(false);
    // Well ahead: leave the processor to the picture.
    if (playing && t > at + 30) await wait((performance.now() - began) * 0.5);
  }
  await looked;
  await tell(true);
}
onmessage = ({ data }) => {
  if (data.at !== undefined) ({ at, playing } = data);
  if (data.hear && live) {
    const from = Math.round(data.from * RATE), skip = Math.max(0, -from), x = data.hear.subarray(skip, Math.max(skip, live.x.length - from));
    live.x.set(x, from + skip);
    live.there.fill(1, Math.floor((from + skip) / RATE * 10), Math.ceil((from + skip + x.length) / RATE * 10));
  }
  if (data.song || data.live) follow(data).catch(e => postMessage({ error: e.message }));
  if (data.forget) { era++; live = null; }
  // Loading takes a few seconds, so it starts before there is a song.
  if (data.warm) (model ??= load()).catch(() => { model = null; });
};

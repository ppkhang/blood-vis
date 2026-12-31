// The lyrics ear, in its own thread: reads a whole song file ahead of the music with ReazonSpeech k2-v2, looks the lyrics up
// on lrclib.net, and sends back which word to show when, better and better as it gets further.
import * as ort from './models/lib/ort.webgpu.bundle.min.mjs';
import { titles, linesOf, align, plan } from './lines.js';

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

let enc, dec, join, chars;
async function load() {
  const get = n => ort.InferenceSession.create(new URL(`./models/reazon/${n}-epoch-99-avg-1.int8.onnx`, import.meta.url).href, { executionProviders: ['wasm'] });
  const list = await fetch(new URL('./models/reazon/tokens.txt', import.meta.url));
  if (!list.ok) throw new Error('The speech model is not in web/models/reazon');
  chars = [];
  for (const l of (await list.text()).split('\n')) { const i = l.lastIndexOf('\t'); if (i > 0) chars[+l.slice(i + 1)] = l.slice(0, i); }
  enc = await get('encoder'); dec = await get('decoder'); join = await get('joiner');
}
/** Every character heard in `x`, as [character, second, how sure]. `eager`: how readily it guesses instead of staying silent. */
async function read(x, eager = 0) {
  const pad = PAD * RATE, y = new Float32Array(x.length + 2 * pad);
  y.set(x, pad);
  const [f, T] = features(y), run = async (net, ...feeds) => (await net.run(Object.fromEntries(net.inputNames.map((n, i) => [n, feeds[i]]))))[net.outputNames[0]];
  const heard = await run(enc, new ort.Tensor('float32', f, [1, T, BANDS]), new ort.Tensor('int64', BigInt64Array.of(BigInt(T)), [1])), [, L, D] = heard.dims;
  const after = (a, b) => run(dec, new ort.Tensor('int64', BigInt64Array.of(BigInt(a), BigInt(b)), [1, 2]));
  let old = 0, state = await after(0, 0);
  const out = [];
  for (let t = 0; t < L; t++) {
    const v = (await run(join, new ort.Tensor('float32', heard.data.slice(t * D, (t + 1) * D), [1, D]), state)).data;
    v[0] -= eager;
    let k = 0, sum = 0;
    for (let i = 1; i < v.length; i++) if (v[i] > v[k]) k = i;
    if (!k) continue;
    for (let i = 0; i < v.length; i++) sum += Math.exp(v[i] - v[k]);
    out.push([chars[k], t * y.length / RATE / L - PAD, 1 / sum]);
    state = await after(old, k);
    old = k;
  }
  return out;
}

const wait = ms => new Promise(r => setTimeout(r, ms));
/** Everything that might be this song. Only guessed titles are sent, one after another, as the service asks. */
async function lookUp(name, tag) {
  const found = new Map();
  for (const q of titles(name, tag)) {
    try {
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { headers: { 'Lrclib-Client': 'music-visualizer' }, signal: AbortSignal.timeout(15000) });
      if (res.status === 429 || res.status === 503) break;
      if (res.ok) for (const r of await res.json()) if (!r.instrumental && (r.syncedLyrics || r.plainLyrics)) found.set(r.id, { id: r.id, long: r.duration, lines: linesOf(r) });
    } catch { break; } // offline: the model alone will do
    await wait(300);
  }
  // The same lyrics are often there many times over.
  return [...new Map([...found.values()].map(s => [s.lines.map(l => l.text).join('') + (s.lines[0]?.at != null), s])).values()];
}

let era = 0, at = 0, ears;
/** Reads one song. `song` is mono at 16 kHz. Starts where the music is, and does what was skipped last. */
async function follow({ song, name, tag }) {
  const mine = ++era, long = song.length / RATE, todo = [], heard = [], eager = [];
  let sheets = [], best = null, deaf = null;
  for (let t = 0; t < long - 1; t += WINDOW - 2 * EDGE) todo.push(t);
  const total = todo.length;
  const tell = done => {
    if (mine !== era) return;
    const by = (a, b) => a[1] - b[1];
    heard.sort(by); eager.sort(by);
    if (deaf) {
      // No model: a sheet with times for a recording of the same length has to be taken at its word.
      const s = sheets.filter(x => x.lines[0]?.at != null && Math.abs(x.long - long) < 2).sort((a, b) => Math.abs(a.long - long) - Math.abs(b.long - long))[0];
      best = s && { score: 1, lines: s.lines.map(({ at, text }) => ({ guess: true, chars: [...text].map((c, i) => [c, at + i * 0.17, 1]) })) };
    } else {
      best = null;
      // Songs half in English match badly, as the model only knows Japanese. A sheet timed for this very recording needs less proof.
      const need = f => f.shift !== null && Math.abs(f.shift) < 2 && Math.abs(f.s.long - long) < 3 ? MATCH * 0.4 : MATCH;
      // Lyrics with times win over ones without that fit about as well.
      const rank = f => f.score / need(f) * (f.shift === null ? 1 : 1.15);
      // Read from the start without gaps so far.
      const front = !todo.length || todo[0] === (total - todo.length) * (WINDOW - 2 * EDGE);
      const fits = sheets.map(s => ({ s, ...align(s.lines, heard, done, front) })).filter(f => f.score >= need(f)).sort((a, b) => rank(b) - rank(a));
      if (fits.length) {
        best = fits[0];
        // Enough heard to tell: the rest need not be compared again.
        if (heard.length > 40) sheets = fits.filter(f => f.score > best.score * 0.8).slice(0, 4).map(f => f.s);
      }
    }
    postMessage({ plan: plan(heard, eager, best?.lines ?? []), read: 1 - todo.length / total, done, sheet: !!best, score: best?.score ?? 0, tried: sheets.length, deaf });
  };
  const looked = lookUp(name, tag).then(s => { sheets = s; });
  try { await (ears ??= load()); } catch (e) { ears = null; deaf = e.message; todo.length = 0; }
  while (todo.length && mine === era) {
    const i = Math.max(0, todo.findIndex(t => t + WINDOW > at)), [t] = todo.splice(i, 1), x = song.slice(t * RATE, (t + WINDOW) * RATE), began = performance.now();
    const loud = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    // Under about -50 dB there is nothing to read, and turning it up would only invent words.
    if (loud > 0.003) {
      for (let k = 0; k < x.length; k++) x[k] *= 0.9 / loud;
      // Neighbouring windows overlap, and each keeps only its middle: words at the very edge are cut in half.
      const keep = c => c.map(([a, s, p]) => [a, s + t, p]).filter(([, s]) => (s >= t + EDGE || !t) && (s < t + WINDOW - EDGE || t + WINDOW >= long)), got = keep(await read(x));
      heard.push(...got);
      // Loud, fast repeating makes the model go quiet. When it hears next to nothing, it gets a push to guess.
      if (got.length < 10) eager.push(...keep(await read(x, 2)));
    }
    if (todo.length) tell(false);
    // Well ahead: leave the processor to the picture.
    if (t > at + 30) await wait((performance.now() - began) * 0.5);
  }
  await looked;
  tell(true);
}
onmessage = ({ data }) => {
  if (data.at !== undefined) at = data.at;
  if (data.song) follow(data).catch(e => postMessage({ error: e.message }));
  if (data.forget) era++;
  // Loading takes a few seconds, so it starts before there is a song.
  if (data.warm) (ears ??= load()).catch(() => { ears = null; });
};

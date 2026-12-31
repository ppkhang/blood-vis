// The lyrics ear, in its own thread: rereads the last few seconds of the song over and over with
// ReazonSpeech k2-v2 and sends back every character, when it was sung and how sure the model is.
import * as ort from './models/lib/ort.webgpu.bundle.min.mjs';

const RATE = 16000, WINDOW = 8, EVERY = 0.8, PAD = 0.5, SHOUT = 4;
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

// The last seconds of sound at the page's own rate, and how much has ever come in.
let ring, rate, got = 0, era = 0, loud = 0;
function hear({ data }) {
  let top = 0;
  for (let i = 0; i < data.length; i++) { ring[(got + i) % ring.length] = data[i]; top = Math.max(top, Math.abs(data[i])); }
  got += data.length;
  loud = Math.max(top, loud * 0.995);
}
/** Down to 16 kHz, with everything the lower rate cannot hold filtered out first. */
function lower(x) {
  const ratio = rate / RATE, out = new Float32Array(Math.floor(x.length / ratio)), half = Math.ceil(12 * ratio), cut = 0.95 / ratio;
  for (let i = 0; i < out.length; i++) {
    const c = i * ratio;
    let v = 0;
    for (let j = Math.max(0, Math.ceil(c - half)); j <= Math.min(x.length - 1, c + half); j++) { const d = j - c, a = Math.PI * d * cut; v += x[j] * (a ? Math.sin(a) / a : 1) * (0.5 + 0.5 * Math.cos(Math.PI * d / half)) * cut; }
    out[i] = v;
  }
  return out;
}
async function listen() {
  for (let next = 0; ; ) {
    await new Promise(r => setTimeout(r, Math.max(10, next - performance.now())));
    const mine = era, n = Math.min(got, WINDOW * rate);
    // Under about -50 dB there is nothing to read, and turning it up would only invent words.
    if (n < 1.5 * rate || loud < 0.003) { next = performance.now() + 200; continue; }
    next = performance.now() + EVERY * 1000;
    const x = new Float32Array(n), end = got;
    for (let i = 0; i < n; i++) x[i] = ring[(end - n + i) % ring.length] / loud * 0.9;
    const began = performance.now(), from = (end - n) / rate, song = lower(x), heard = await read(song);
    // Loud, fast repeating makes the model go quiet. When it hears next to nothing, it gets only the last seconds and a push to guess.
    const near = song.slice(-SHOUT * RATE), start = (song.length - near.length) / RATE, eager = heard.filter(h => h[1] > song.length / RATE - 3).length < 4 ? await read(near, 2) : [];
    // `ago`: how long before right now the window ended.
    if (mine === era) postMessage({ heard: heard.map(([c, t, p]) => [c, t + from, p]), eager: eager.map(([c, t, p]) => [c, t + from + start, p]), from, to: end / rate, ago: (got - end) / rate, ms: performance.now() - began });
  }
}
onmessage = async ({ data }) => {
  if (data.port) { rate = data.rate; ring = new Float32Array(WINDOW * rate); data.port.onmessage = hear; try { await load(); postMessage({ ready: true }); await listen(); } catch (e) { postMessage({ error: e.message }); } }
  // A new song: forget the old one.
  if (data.forget) { got = 0; loud = 0; era++; }
};

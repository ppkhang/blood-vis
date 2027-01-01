// The splitting ear, in its own thread: takes a whole song apart with HTDemucs before it plays, listens to the drums and the voice
// one at a time with vis.wasm, and sends back what it heard 60 times a second. The separate sound is thrown away.
import * as ort from './models/lib/ort.webgpu.bundle.min.mjs';
import { RATE, STEP, WIDE, loudness, loud, finish } from './parts.js';
ort.env.wasm.wasmPaths = { wasm: new URL('./models/lib/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href };
// The graphics chip does the work, and with more threads loading never ends.
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

/** One FFT for both directions: swap the two parts to go back. */
function fft(size) {
  const cos = Float64Array.from({ length: size / 2 }, (_, i) => Math.cos(2 * Math.PI * i / size)), sin = cos.map((_, i) => -Math.sin(2 * Math.PI * i / size)), turn = new Uint32Array(size);
  for (let i = 1; i < size; i++) turn[i] = turn[i >> 1] >> 1 | (i & 1 ? size >> 1 : 0);
  return (re, im) => {
    for (let i = 0; i < size; i++) { const j = turn[i]; if (i < j) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
    for (let half = 1, far = size / 2; half < size; half *= 2, far /= 2) for (let from = 0; from < size; from += half * 2) for (let k = 0, a = from, b = from + half; k < half; k++, a++, b++) {
      const c = cos[k * far], s = sin[k * far], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  };
}

// What the model takes: 7.8 s of sound, and the same as 336 spectra of 4096 samples, 1024 apart. The sound is mirrored at both ends.
const N = 343980, F = 4096, HOP = 1024, LEAD = 1536, FRAMES = 336, BINS = F / 2, P = BINS * FRAMES, OVER = Math.round(N / 10);
const hann = Float64Array.from({ length: F }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / F)), big = fft(F), re = new Float64Array(F), im = new Float64Array(F);
const inside = i => i < 0 ? -i : i >= N ? 2 * N - 2 - i : i;
/** The spectra of both sides at once: left as the real part and right as the imaginary one. */
function spectra(l, r) {
  const out = new Float32Array(4 * P);
  for (let f = 0; f < FRAMES; f++) {
    for (let i = 0; i < F; i++) { const j = inside(f * HOP - LEAD + i), w = hann[i] / 64; re[i] = l[j] * w; im[i] = r[j] * w; }
    big(re, im);
    for (let k = 0; k < BINS; k++) {
      const q = (F - k) % F, at = k * FRAMES + f;
      out[at] = (re[k] + re[q]) / 2; out[P + at] = (im[k] - im[q]) / 2;
      out[2 * P + at] = (im[k] + im[q]) / 2; out[3 * P + at] = (re[q] - re[k]) / 2;
    }
  }
  return out;
}
/** Adds the drums and the voice of one piece, both sides mixed into one, to where they belong. The model gives each as spectra and as sound, to be added up. */
function back(freq, time, at, first, last, drums, voice) {
  const get = (track, k, f, part) => { const o = track * 4 * P + k * FRAMES + f; return (freq[o + part * P] + freq[o + (2 + part) * P]) / 2; }, d = new Float32Array(N), v = new Float32Array(N);
  for (let f = 0; f < FRAMES; f++) {
    re.fill(0); im.fill(0);
    re[0] = get(0, 0, f, 0); im[0] = get(3, 0, f, 0);
    for (let k = 1; k < BINS; k++) {
      const a = get(0, k, f, 0), b = get(0, k, f, 1), c = get(3, k, f, 0), e = get(3, k, f, 1);
      re[k] = a - e; im[k] = b + c; re[F - k] = a + e; im[F - k] = c - b;
    }
    big(im, re);
    // 64 undoes the scale above, and four overlapping windows squared add up to 1.5.
    for (let i = 0, j = f * HOP - LEAD; i < F; i++, j++) if (j >= 0 && j < N) { const w = hann[i] * 64 / F / 1.5; d[j] += re[i] * w; v[j] += im[i] * w; }
  }
  for (let i = 0, n = Math.min(N, drums.length - at); i < n; i++) {
    const w = Math.min(1, first ? 1 : (i + 0.5) / OVER, last ? 1 : (N - i - 0.5) / OVER), t = k => (time[k * 2 * N + i] + time[(k * 2 + 1) * N + i]) / 2;
    drums[at + i] += w * (d[i] + t(0)); voice[at + i] += w * (v[i] + t(3));
  }
}

/** What an AnalyserNode says of the last `size` samples before `end`, for two sounds at once. */
function analyser(size) {
  const go = fft(size), a = new Float64Array(size), b = new Float64Array(size), w = a.map((_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / size) + 0.08 * Math.cos(4 * Math.PI * i / size));
  const byte = (x, y) => Math.max(0, Math.min(255, (10 * Math.log10((x * x + y * y) / size / size + 1e-20) + 85) / 70 * 255));
  return (x, y, end, one, two) => {
    for (let i = 0, j = end - size; i < size; i++, j++) { a[i] = (x?.[j] ?? 0) * w[i]; b[i] = (y?.[j] ?? 0) * w[i]; }
    go(a, b);
    for (let k = 0; k < 1024; k++) { const q = (size - k) % size; if (one) one[k] = byte((a[k] + a[q]) / 2, (b[k] - b[q]) / 2); if (two) two[k] = byte((b[k] + b[q]) / 2, (a[q] - a[k]) / 2); }
  };
}

async function listener() {
  const blood = (await WebAssembly.instantiateStreaming(fetch(new URL('./vis.wasm', import.meta.url)))).instance.exports, STATE = 2402, FORM = 44;
  const alloc = n => { const p = blood.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('out of memory'); new Uint8Array(blood.memory.buffer, p, n).fill(0); return p; };
  const [kit, singer] = [0, 0].map(() => { const p = alloc(STATE * 4); new Float32Array(blood.memory.buffer, p, STATE)[FORM] = 1; return p; }), [low, high, fine, none] = [0, 0, 0, 0].map(() => alloc(1024));
  const quick = analyser(2048), slow = analyser(8192), see = p => new Uint8Array(blood.memory.buffer, p, 1024);
  return (drums, voice, end, out) => {
    quick(drums, voice, end, see(low), see(high));
    slow(voice, null, end, see(fine), null);
    blood.vis_hear(kit, STATE, low, 1024, STEP);
    blood.vis_hear(singer, STATE, high, 1024, STEP);
    blood.vis_lead(singer, STATE, fine, 1024, none, 1024, STEP);
    const s = [kit, singer].map(p => new Float32Array(blood.memory.buffer, p, 64));
    WIDE.forEach(([slot, who], i) => { out[i] = s[who][slot]; });
  };
}

onmessage = async ({ data: { l, r } }) => {
  try {
    const total = l.length, got = await fetch(new URL('./models/split/voice-drums.onnx', import.meta.url));
    if (!got.ok) return postMessage({ missing: true });
    const net = await ort.InferenceSession.create(await got.arrayBuffer(), { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' }), hear = await listener();
    const drums = new Float32Array(total), voice = new Float32Array(total), steps = Math.floor(total / RATE / STEP), heard = new Float32Array(steps * WIDE.length), starts = [0];
    while (starts.at(-1) + N < total) starts.push(starts.at(-1) + N - OVER);
    const mix = loudness(steps, i => (l[i] + r[i]) / 2), top = loud(mix), own = { drums: new Float32Array(steps).fill(-100), voice: new Float32Array(steps).fill(-100) };
    const cut = at => { const a = new Float32Array(N), b = new Float32Array(N); a.set(l.subarray(at, at + N)); b.set(r.subarray(at, at + N)); return [a, b, spectra(a, b)]; };
    let next = cut(0), done = 0, last = null;
    // Listens to all that will not change any more.
    const catchUp = to => {
      loudness(Math.min(steps, Math.floor(to / RATE / STEP)), i => drums[i], own.drums, done); loudness(Math.min(steps, Math.floor(to / RATE / STEP)), i => voice[i], own.voice, done);
      for (; done < steps && (done + 1) * STEP * RATE <= to; done++) {
        // Nearly empty, as in a song without drums: what is left of other sounds there would still pass for drums.
        const near = own.drums.subarray(Math.max(0, done - 9), done + 1).some(v => v > top - 30);
        hear(near ? drums : null, voice, Math.round((done + 1) * STEP * RATE), heard.subarray(done * WIDE.length, (done + 1) * WIDE.length));
      }
    };
    const put = ({ i, out }) => { back(...out, starts[i], !i, i === starts.length - 1, drums, voice); catchUp(starts[i + 1] ?? total); postMessage({ read: (i + 1) / starts.length }); };
    for (let i = 0; i < starts.length; i++) {
      const [a, b, x] = next, both = new Float32Array(2 * N);
      both.set(a); both.set(b, N);
      const running = net.run({ [net.inputNames[0]]: new ort.Tensor('float32', both, [1, 2, N]), [net.inputNames[1]]: new ort.Tensor('float32', x, [1, 4, BINS, FRAMES]) });
      // The graphics chip is busy for a while, so the piece before is finished and the one after prepared meanwhile.
      if (last) put(last);
      if (i + 1 < starts.length) next = cut(starts[i + 1]);
      const all = Object.values(await running);
      last = { i, out: [all.find(t => t.dims.length === 5).data, all.find(t => t.dims.length === 4).data] };
    }
    put(last);
    finish(heard, own.voice, top);
    postMessage({ heard }, [heard.buffer]);
  } catch (e) { postMessage({ error: String(e?.message ?? e) }); }
};

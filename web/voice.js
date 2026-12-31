// Pulls the singing out of a mix with an MDX-Net model. Works on pieces of `PIECE` samples of 44.1 kHz stereo.
const N = 7680, HOP = 1024, BINS = 3072, FRAMES = 256, HALF = N / 2;
export const PIECE = HOP * (FRAMES - 1);
/** The edges of a piece have too little around them to be trusted. */
export const EDGE = HALF;

const cos = new Float64Array(N), sin = new Float64Array(N), hann = new Float32Array(N);
for (let i = 0; i < N; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = -Math.sin(2 * Math.PI * i / N); hann[i] = 0.5 - 0.5 * cos[i]; }
const PARTS = [4, 4, 4, 4, 2, 3, 5];
/** Fourier transform of N complex numbers, from (ar, ai) into (br, bi). Swap both pairs for the inverse, which comes out N times too big. */
export function fft(ar, ai, br, bi, depth = 0, from = 0, step = 1, to = 0, n = N) {
  if (n === 1) { br[to] = ar[from]; bi[to] = ai[from]; return; }
  const p = PARTS[depth], m = n / p;
  for (let k = 0; k < p; k++) fft(ar, ai, br, bi, depth + 1, from + k * step, step * p, to + k * m, m);
  const r = new Float64Array(5), q = new Float64Array(5);
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < p; k++) {
      const at = to + i + k * m, w = i * k * step, c = cos[w], s = sin[w];
      r[k] = br[at] * c - bi[at] * s; q[k] = br[at] * s + bi[at] * c;
    }
    const at = to + i;
    if (p === 4) {
      const ar0 = r[0] + r[2], ai0 = q[0] + q[2], ar1 = r[0] - r[2], ai1 = q[0] - q[2], br0 = r[1] + r[3], bi0 = q[1] + q[3], br1 = r[1] - r[3], bi1 = q[1] - q[3];
      br[at] = ar0 + br0; bi[at] = ai0 + bi0; br[at + m] = ar1 + bi1; bi[at + m] = ai1 - br1; br[at + 2 * m] = ar0 - br0; bi[at + 2 * m] = ai0 - bi0; br[at + 3 * m] = ar1 - bi1; bi[at + 3 * m] = ai1 + br1;
    } else for (let k = 0; k < p; k++) {
      let x = 0, y = 0;
      for (let j = 0; j < p; j++) { const w = (j * k % p) * (N / p); x += r[j] * cos[w] - q[j] * sin[w]; y += r[j] * sin[w] + q[j] * cos[w]; }
      br[at + k * m] = x; bi[at + k * m] = y;
    }
  }
}

/** Left and right go through one transform together, as the real and imaginary halves. */
export function toSpectrum(left, right) {
  const out = new Float32Array(4 * BINS * FRAMES), size = BINS * FRAMES, a = new Float64Array(N), b = new Float64Array(N), x = new Float64Array(N), y = new Float64Array(N);
  const mirror = i => i < 0 ? -i : i >= PIECE ? 2 * PIECE - 2 - i : i;
  for (let t = 0; t < FRAMES; t++) {
    for (let i = 0; i < N; i++) { const at = mirror(t * HOP - HALF + i); a[i] = left[at] * hann[i]; b[i] = right[at] * hann[i]; }
    fft(a, b, x, y);
    for (let k = 0; k < BINS; k++) {
      const o = (N - k) % N, at = k * FRAMES + t;
      out[at] = (x[k] + x[o]) / 2; out[size + at] = (y[k] - y[o]) / 2; out[2 * size + at] = (y[k] + y[o]) / 2; out[3 * size + at] = (x[o] - x[k]) / 2;
    }
  }
  return out;
}
export function toSound(spec) {
  const left = new Float32Array(PIECE), right = new Float32Array(PIECE), sum = new Float32Array(PIECE), size = BINS * FRAMES, a = new Float64Array(N), b = new Float64Array(N), x = new Float64Array(N), y = new Float64Array(N);
  for (let t = 0; t < FRAMES; t++) {
    a.fill(0); b.fill(0);
    for (let k = 0; k < BINS; k++) {
      const at = k * FRAMES + t, lr = spec[at], li = spec[size + at], rr = spec[2 * size + at], ri = spec[3 * size + at];
      a[k] = lr - ri; b[k] = li + rr;
      if (k) { a[N - k] = lr + ri; b[N - k] = rr - li; }
    }
    fft(b, a, y, x);
    for (let i = 0; i < N; i++) { const at = t * HOP - HALF + i; if (at >= 0 && at < PIECE) { left[at] += x[i] / N * hann[i]; right[at] += y[i] / N * hann[i]; sum[at] += hann[i] * hann[i]; } }
  }
  for (let i = 0; i < PIECE; i++) { left[i] /= sum[i] || 1; right[i] /= sum[i] || 1; }
  return [left, right];
}

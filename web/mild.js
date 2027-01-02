// How hard a whole song drives, from its sound at 16 kHz and however loud it was made.
const RATE = 16000, N = 1024, part = v => Math.max(0, Math.min(1, v));
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = COS.map((_, i) => -Math.sin(2 * Math.PI * i / N));

function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
    const c = COS[k * N / len], s = SIN[k * N / len], a = i + k, b = a + len / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
}

/** From 100 looks a second. `thumps`: deep hits a second, how often the part under 120 Hz jumps by 8 dB within 30 ms, near its loudest.
 *  `swing`: dB between its loud and its softer moments. `air`: how far what is above 3500 Hz lies under the middle, in dB. */
function shape(x) {
  const hop = RATE / 100, n = Math.floor(x.length / hop), low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n), all = new Float32Array(n), a = 1 - Math.exp(-2 * Math.PI * 120 / RATE), b = 1 - Math.exp(-2 * Math.PI * 3500 / RATE), db = v => 10 * Math.log10(v / hop + 1e-9);
  let l1 = 0, l2 = 0, h1 = 0, h2 = 0;
  for (let i = 0; i < n; i++) {
    let s = 0, m = 0, h = 0, w = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) { l1 += a * (x[j] - l1); l2 += a * (l1 - l2); h1 += b * (x[j] - h1); h2 += b * (h1 - h2); s += l2 * l2; m += (h2 - l2) ** 2; h += (x[j] - h2) ** 2; w += x[j] * x[j]; }
    low[i] = db(s); mid[i] = db(m); high[i] = db(h); all[i] = db(w);
  }
  const level = (e, p = 0.95) => e.slice().sort()[Math.floor((n - 1) * p)], top = level(low), floor = level(all) - 25;
  let hits = 0, last = -99, on = 0, air = 0;
  for (let i = 0; i < n; i++) if (all[i] > floor) { on++; air += high[i] - mid[i]; }
  for (let i = 3; i < n; i++) if (low[i] - low[i - 3] > 8 && low[i] > top - 12 && i - last > 8) { hits++; last = i; }
  return { thumps: hits / Math.max(1, on / 100), swing: level(all) - level(all, 0.3), air: air / Math.max(1, on) };
}

/** How filled the gaps between the notes are from 300 to 2000 Hz, in dB: 0 is noise, lower is cleaner. The middle of 700 spots. */
function filled(x) {
  const got = [], gap = Math.max(1, Math.floor((x.length - N) / 700));
  for (let at = 0; at + N <= x.length; at += gap) {
    const re = new Float64Array(N), im = new Float64Array(N);
    let e = 0, logs = 0, sum = 0;
    for (let i = 0; i < N; i++) { re[i] = x[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); e += re[i] ** 2; }
    if (e < 1e-4) continue;
    fft(re, im);
    for (let k = 20; k < 130; k++) { const p = re[k] ** 2 + im[k] ** 2 + 1e-10; logs += Math.log(p); sum += p; }
    got.push(10 * Math.log10(Math.exp(logs / 110) / (sum / 110)));
  }
  return got.sort((a, b) => a - b)[got.length >> 1] ?? 0;
}

/**
 * How hard a whole song drives, 0 to 1: the plain average of four things, each over the range that recorded music covers, so no single one
 * decides and no limit sits next to one song. `press`: pressed flat, never letting go. `air`: cymbals, hiss and overdrive on top.
 * `wall`: no gaps between the notes. `hits`: deep drum hits.
 * shortcut: those ranges come from 23 songs, mostly Japanese rock and pop. Widen them if other music piles up at one end.
 */
export function traits(x) {
  const s = shape(x);
  return { press: part((9 - s.swing) / 5), air: part((s.air + 17) / 8), wall: part((filled(x) + 10.5) / 4.5), hits: part((s.thumps - 1) / 2.5) };
}
export const driveOf = (x, all = traits(x)) => Object.values(all).reduce((a, b) => a + b) / 4;

// Listens to the four tracks of a song that was taken apart. It has all of each track, so it looks ahead as well as back, and
// measures against the whole song: the same chorus is heard the same way twice. Everything comes 60 times a second.
const RATE = 44100, HOP = 735;
const part = v => Math.max(0, Math.min(1, v)), top = (v, p) => v.slice().sort()[Math.floor((v.length - 1) * p)];

/** One FFT for both directions: swap the two parts to go back. */
export function fft(size) {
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

/** How loud two sounds are in each range of pitches (Hz), in dB, one row a range. A full sine is 0. Gives a function that measures the steps `from` to `to`, and the rows. */
export function meter(one, two, size, first, second = []) {
  const go = fft(size), steps = Math.floor(one.length / HOP), re = new Float64Array(size), im = new Float64Array(size), w = re.map((_, i) => (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)) * 4 / size);
  const bins = list => list.map(([lo, hi]) => [Math.max(1, Math.round(lo * size / RATE)), Math.max(2, Math.round(hi * size / RATE))]), a = bins(first), b = bins(second), rows = list => list.map(() => new Float32Array(steps)), out = [rows(a), rows(b)];
  const run = (from, to) => { for (let s = from; s < Math.min(steps, to); s++) {
    // The window ends with the step, so nothing shows before it sounds.
    for (let i = 0, j = (s + 1) * HOP - size; i < size; i++, j++) { re[i] = (one[j] ?? 0) * w[i]; im[i] = (two?.[j] ?? 0) * w[i]; }
    go(re, im);
    [a, b].forEach((list, n) => list.forEach(([lo, hi], r) => {
      let e = 0;
      for (let k = lo; k < hi; k++) { const q = size - k; e += n ? (im[k] + im[q]) ** 2 + (re[q] - re[k]) ** 2 : (re[k] + re[q]) ** 2 + (im[k] - im[q]) ** 2; }
      out[n][r][s] = 10 * Math.log10(e / 8 + 1e-12);
    }));
  } };
  return [run, ...out];
}
/** The same for all of it at once. */
export const ranges = (...of) => { const [run, ...out] = meter(...of); run(0, Infinity); return out; };

/** Where a sound starts: it gets `rise` dB louder within three steps, more than in the steps around it, and lands over `floor`. Gives [step, loudest]. */
export function starts(v, rise, floor, gap = 4) {
  const up = v.map((x, i) => i ? x - Math.min(v[i - 1], v[Math.max(0, i - 2)], v[Math.max(0, i - 3)]) : 0), got = [];
  for (let i = 1; i < v.length; i++) {
    if (up[i] < rise || v[i] - v[i - 1] < rise * 0.3) continue;
    // The steepest step of this climb. A later hit in the same climb is the same hit.
    if (v[i + 1] - v[i] > v[i] - v[i - 1]) continue;
    const peak = Math.max(v[i], v[i + 1] ?? -120, v[i + 2] ?? -120);
    if (peak < floor || (got.length && i - got.at(-1)[0] < gap)) continue;
    got.push([i, peak]);
  }
  return got;
}
/** How hard each start is next to the song's usual one: 0.5 for a usual one, 1 from 8 dB over it, 0 from 16 dB under. */
const weigh = got => { const usual = got.length ? top(Float32Array.from(got, g => g[1]), 0.5) : 0; return got.map(([i, v]) => [i, Math.max(0.05, part(0.5 + (v - usual) / (v > usual ? 16 : 32)))]); };

export const LOW = [[40, 400]], PLUCK = [[300, 3000]], KIT = [[40, 130], [150, 420], [1800, 6000], [7000, 15000]];
/** Kick, snare, hat and crash, each with how hard. They can land together. `loud`: how loud the whole song gets, in dB. */
export function drums([low, body, noise, air], loud) {
  const mean = (v, from, to) => { let e = 0, n = 0; for (let i = Math.max(0, from); i < Math.min(v.length, to); i++, n++) e += v[i]; return n ? e / n : -120; }, floor = v => Math.max(top(v, 0.98) - 24, loud - 32);
  const meets = (list, i) => list.some(g => Math.abs(g[0] - i) < 2);
  // Every drum spills into the ranges of the others. So one that lands with another only counts when it is about as loud as it is alone.
  const apart = (list, others, v, less) => { const alone = list.filter(([i]) => !meets(others, i)), usual = alone.length > 3 ? top(Float32Array.from(alone, ([i]) => v(i)), 0.5) : top(Float32Array.from(list, ([i]) => v(i)), 0.9); return list.filter(([i]) => !meets(others, i) || v(i) > usual - less); };
  // A snare rattles on for a while. The click of a kick is over at once, and a hat has no body.
  const rattle = top(noise, 0.97), tail = i => mean(noise, i + 2, i + 6), peak = v => i => Math.max(v[i], v[i + 1], v[i + 2]);
  // A deep kick swings while it rings. What comes soon after another, far softer and with no click at all, is that and no hit.
  const click = i => Math.max(...[body, noise, air].map(v => peak(v)(i) - Math.min(v[i - 1], v[i - 2] ?? 0, v[i - 3] ?? 0)));
  const thuds = starts(low, 5, floor(low)).filter(([i, v], k, all) => !(k && i - all[k - 1][0] <= 12 && v < all[k - 1][1] - 6 && click(i) < 6)), cracks = starts(noise, 6, floor(noise), 5).filter(([i]) => Math.max(body[i], body[i + 1]) - Math.min(body[i - 1], body[i - 2] ?? 0, body[i - 3] ?? 0) > 5 && tail(i) > rattle - 15);
  // A crash is as loud as the loudest and still there a third of a second later.
  const bright = top(air, 0.98), crash = []; // one on a kick also rattles on, but is no snare
  for (const [i, v] of starts(air, 5, Math.max(bright - 5, loud - 38))) if (mean(air, i + 15, i + 30) > v - 11 && mean(air, i - 20, i - 3) < v - 9 && !(i - crash.at(-1)?.[0] < 60)) crash.push([i, 1]);
  const snare = weigh(apart(cracks, thuds, tail, 4).filter(([i]) => !(meets(crash, i) && meets(thuds, i)))), kick = weigh(apart(thuds, cracks, peak(low), 9)), ticks = starts(air, 5, Math.max(top(air, 0.98) - 26, loud - 48)).filter(([i]) => !meets(snare, i));
  const high = apart(ticks, kick, i => mean(air, i + 1, i + 4), 4);
  // How big a drum is, the way vis.wasm says it: 0.25 for a full kick, over 0.6 for a big one. Full kicks are all as loud as the next, so
  // a big one is known by its company: a crash on top of it, or nothing for a while before it. Else it is 5 dB over the others.
  const deep = peak(low), full = kick.length ? top(Float32Array.from(kick, ([i]) => deep(i)), 0.85) : 0, all = [...kick, ...snare].sort((a, b) => a[0] - b[0]);
  const size = all.map(([i], k) => { const over = deep(i) - full, alone = i - (all[k - 1]?.[0] ?? -99) > 75; return [i, over > -4 && meets(crash, i) ? 0.85 : over > -4 && alone ? 0.7 : Math.max(0.08, part(0.25 + (over > 2 ? (over - 2) * 0.25 : Math.min(0, over) * 0.015)))]; });
  return { kick, snare, hat: weigh(high), crash, size };
}

/** The pitch of a bass in Hz, 0 when there is none: how long the wave takes to repeat itself. */
export function bassline(x) {
  const slim = 16, rate = RATE / slim, y = new Float32Array(Math.floor(x.length / slim)), steps = Math.floor(x.length / HOP), out = new Float32Array(steps), W = 180, from = Math.floor(rate / 330), to = Math.ceil(rate / 32), fit = new Float64Array(to + 2);
  // A running mean keeps what the slimmer copy cannot hold out of it.
  for (let i = 0; i < y.length; i++) { let e = 0; for (let j = -8; j < 24; j++) e += x[i * slim + j] ?? 0; y[i] = e / 32; }
  for (let s = 0; s < steps; s++) {
    const end = Math.round((s + 1) * HOP / slim), a = end - W; if (a < to + 1) continue;
    let own = 0; for (let i = a; i < end; i++) own += y[i] * y[i]; if (own < 1e-5) continue;
    let best = 0;
    for (let lag = from; lag <= to + 1; lag++) { let e = 0, n = 0; for (let i = a; i < end; i++) { e += y[i] * y[i - lag]; n += y[i - lag] * y[i - lag]; } fit[lag] = e / Math.sqrt(own * n + 1e-12); if (lag <= to) best = Math.max(best, fit[lag]); }
    if (best < 0.75) continue;
    // The first peak that is nearly the best: twice as long fits as well.
    for (let lag = from + 1; lag <= to; lag++) if (fit[lag] > best - 0.06 && fit[lag] >= fit[lag - 1] && fit[lag] >= fit[lag + 1]) { const d = fit[lag - 1] - 2 * fit[lag] + fit[lag + 1]; out[s] = rate / (lag + (d ? 0.5 * (fit[lag - 1] - fit[lag + 1]) / d : 0)); break; }
  }
  return out;
}

/** The notes of the bass: [step, how hard, pitch in Hz]. A new one is struck, or slides to another pitch and stays there. */
export function bass(level, pluck, hz, loud) {
  // Fast notes run into each other down low, and only the pluck of the string tells them apart.
  const floor = Math.max(top(level, 0.95) - 20, loud - 32), deep = starts(level, 5, floor, 6), picked = starts(pluck, 5, Math.max(top(pluck, 0.95) - 14, loud - 42), 6).filter(([i]) => level[i] > floor && !deep.some(g => Math.abs(g[0] - i) < 6));
  const struck = weigh([...deep, ...picked.map(([i]) => [i, level[i]])].sort((a, b) => a[0] - b[0])), got = struck.map(([i, v]) => [i, v, 0]);
  const near = (a, b) => a && b && Math.abs(Math.log2(a / b)) < 0.05, taken = new Set(struck.flatMap(([i]) => Array.from({ length: 13 }, (_, k) => i - 6 + k)));
  // While it slides there is no pitch for a moment, so `was` is the last one that held.
  for (let i = 7, was = 0, at = 0; i < hz.length - 2; i++) {
    if (!near(hz[i], hz[i - 2]) || !near(hz[i], hz[i - 4])) continue;
    if (was && !near(hz[i], was) && i - at < 12 && level[i] > floor && !taken.has(i - 7)) { got.push([i - 7, 0.4, 0]); for (let k = -7; k < 6; k++) taken.add(i + k); }
    was = hz[i]; at = i;
  }
  for (const g of got) g[2] = top(hz.slice(g[0] + 3, g[0] + 9).filter(Boolean), 0.5) || 0;
  return got.sort((a, b) => a[0] - b[0]);
}

/** Ranges a third of an octave wide: fine enough to tell one vowel from the next, too coarse to see a voice tremble. */
export const SHAPE = Array.from({ length: 16 }, (_, i) => [200 * 2 ** (i / 3), 200 * 2 ** ((i + 1) / 3)]);
/**
 * Sounds the singer holds for half a second or longer, and where the voice comes back after letting go: [from, to, back] in seconds. Those it does not
 * leave, as the next sound follows without a break, are not in here. `rows` are the SHAPE ranges of the voice alone, `loud` how loud the whole song gets.
 */
export function stretched(rows, loud) {
  const n = rows[0].length, level = new Float32Array(n).map((_, i) => 10 * Math.log10(rows.reduce((e, v) => e + 10 ** (v[i] / 10), 1e-12))), high = Math.max(top(level, 0.95), loud - 20), got = [];
  const smooth = rows.map(v => v.map((_, i) => { let e = 0; for (let k = -2; k <= 2; k++) e += v[Math.max(0, Math.min(n - 1, i + k))]; return Math.max(e / 5, high - 45); }));
  // How much the sound changes within a sixth of a second, in dB, however loud it is.
  const turns = i => { const by = smooth.map(v => v[Math.min(n - 1, i + 5)] - v[Math.max(0, i - 5)]), mean = by.reduce((a, b) => a + b, 0) / by.length; return Math.sqrt(by.reduce((e, x) => e + (x - mean) ** 2, 0) / by.length); };
  const all = (from, many, is) => { for (let k = from; k < from + many; k++) if (!is(level[k] ?? -120)) return false; return true; };
  for (let i = 0, from = -1, bad = 0; i <= n; i++) {
    if (i < n && level[i] > high - 14 && turns(i) < 5.5) { if (from < 0) from = i; bad = 0; continue; }
    if (from < 0 || ++bad <= 3) continue;
    const to = i - bad + 1, usual = level.subarray(from, to).reduce((a, b) => a + b, 0) / (to - from), start = from;
    from = -1; bad = 0;
    if (to - start < 30) continue;
    // It may still slide or swell for a moment before it lets go.
    let end = to;
    while (end < to + 42 && !all(end, 5, v => v < usual - 8)) end++;
    if (end === to + 42) continue;
    for (let k = end, low = level[end]; k < Math.min(n - 8, end + 300); k++) {
      low = Math.max(high - 40, Math.min(low, level[k]));
      // Back for good, not the last of an echo.
      if (level[k] > low + 5 && level.subarray(k, k + 8).filter(v => v > low + 5).length > 5 && level.subarray(k, k + 20).some(v => v > high - 16)) { got.push([start / 60, to / 60, k / 60]); break; }
    }
  }
  return got;
}

// The same ten ranges vis.wasm uses for the whole song.
export const TEN = [1, 3, 6, 10, 17, 28, 47, 80, 140, 270, 640].map(b => b * RATE / 2048).map((f, i, all) => [f, all[i + 1]]).slice(0, 10);
/** What starts in each of the ten ranges of guitars, keys and the rest, and how hard all of it together is struck. */
export function rest(rows, loud) {
  const ten = rows.map(v => starts(v, 6, Math.max(top(v, 0.95) - 18, loud - 45), 6)), all = new Float32Array(rows[0].length);
  // Strings of one chord land a step or two apart, so what starts together counts once.
  const count = new Float32Array(all.length); ten.forEach(list => list.forEach(([i]) => { count[i]++; }));
  const full = all.map((_, i) => 10 * Math.log10(rows.reduce((e, v) => e + 10 ** (v[i] / 10), 0) + 1e-12)), struck = [];
  for (let i = 1; i < count.length - 2; i++) { const n = count[i - 1] + count[i] + count[i + 1]; if (n >= 3 && count[i] && !(i - struck.at(-1)?.[0] < 6)) struck.push([i, Math.max(full[i], full[i + 1], full[i + 2])]); }
  return { ten, struck: weigh(struck), full };
}

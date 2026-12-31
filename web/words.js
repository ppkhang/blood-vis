// Lyrics as things in the scene. Words are known a second or two after they are sung, so the wait is the show:
// strokes fly in the moment someone sings, shuffle like a sign that cannot make up its mind, and the first hit after
// the word is known slams them into it.
const POOL = 260, GRID = 24, SURE = 0.6, STALE = 3.4, FLOATS = 8;
const cutter = new Intl.Segmenter('ja', { granularity: 'word' });

/** Whole words in one reading: every character sure, none touching the ends, where words get cut in half. */
export function wordsIn(heard, from, to) {
  const out = [];
  let i = 0;
  for (const { segment, isWordLike } of cutter.segment(heard.map(h => h[0]).join(''))) {
    const n = [...segment].length, part = heard.slice(i, i + n), first = !i;
    i += n;
    if (!isWordLike || part.length < n || n > 6 || !(/\p{Script=Han}/u.test(segment) || /^[ァ-ヴー]{2,}$/.test(segment))) continue;
    if (part.some(h => h[2] < SURE) || part.at(-1)[1] > to - 0.25 || (from > 0 && (first || part[0][1] < from + 0.4))) continue;
    out.push({ word: segment, at: part[0][1], end: part.at(-1)[1] });
  }
  return out;
}

const board = new OffscreenCanvas(GRID * 6, GRID), pen = board.getContext('2d', { willReadFrequently: true });
/** A word cut into rectangles: always the largest that still fits, so strokes stay whole. Units are characters, middle at 0. */
export function strokes(word) {
  const all = [], n = [...word].length;
  pen.clearRect(0, 0, board.width, GRID);
  pen.font = `900 ${GRID - 1}px "Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif`;
  pen.textBaseline = 'middle';
  pen.textAlign = 'center';
  [...word].forEach((c, i) => pen.fillText(c, (i + 0.5) * GRID, GRID / 2 + 1));
  for (let c = 0; c < n; c++) {
    const d = pen.getImageData(c * GRID, 0, GRID, GRID).data, on = Array.from({ length: GRID * GRID }, (_, i) => d[i * 4 + 3] > 120);
    for (let k = 0; k < Math.floor(POOL / n); k++) {
      let best = [0];
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) for (let h = 0, w = GRID; y + h < GRID && on[(y + h) * GRID + x]; h++) {
        let run = 0;
        while (run < w && x + run < GRID && on[(y + h) * GRID + x + run]) run++;
        w = run;
        if (w * (h + 1) > best[0]) best = [w * (h + 1), x, y, w, h + 1];
      }
      const [area, x, y, w, h] = best;
      if (!area) break;
      for (let j = y; j < y + h; j++) on.fill(false, j * GRID + x, j * GRID + x + w);
      all.push([c + (x + w / 2) / GRID - n / 2, 0.5 - (y + h / 2) / GRID, w / GRID, h / GRID]);
    }
  }
  return all;
}

const rnd = Math.random, span = (a, b) => a + rnd() * (b - a);
const pieces = Array.from({ length: POOL }, () => ({ at: [0, 0, 0], to: [0, 0, 0], size: [0, 0, 0], want: [0, 0, 0], spin: 0, turn: 0, fling: null }));
export const data = new Float32Array(POOL * FLOATS);
// off, gather (nobody knows the word yet), hold (it can be read), burst (thrown away).
let mode = 'off', since = 0, amount = 0, next = null, shown = null, vocal = -9, sung = -9, readTo = 0, saidTo = 0, wide = 2, size = 0.3, middle = [0, 0], yaw = 0, still = false;
export const log = [];

export function reset() { mode = 'off'; next = shown = null; vocal = sung = -9; readTo = saidTo = 0; for (const p of pieces) { p.size.fill(0); p.want.fill(0); } }
/** Takes one reading from the lyrics ear. `now` is the page's clock. */
export function hear({ heard, from, to, ago }, now) {
  if (to < readTo) readTo = saidTo = 0; // the ear started again
  const voice = heard.filter(h => h[2] > 0.3).at(-1);
  if (voice && voice[1] > readTo + 0.1) { vocal = now; readTo = voice[1]; }
  // One word a line: the biggest that has not been passed yet. Kanji and long words look best.
  const fresh = wordsIn(heard, from, to).filter(w => w.at > saidTo && to - w.end + ago < STALE - 0.8).map(w => ({ ...w, weight: [...w.word].length + (/\p{Script=Han}/u.test(w.word) ? 1 : 0) + w.end * 0.1 }));
  const best = fresh.sort((a, b) => b.weight - a.weight)[0];
  if (best) { saidTo = best.end; say(best.word, now - (to - best.end) - ago, now); }
}
/** Queues a word that was sung at `sungAt`. */
export function say(word, sungAt, now) { next = { word, sungAt, parts: strokes(word) }; vocal = now; }

/** A slab somewhere in the block the word will fill, on the same grid as real strokes, so it looks like writing but is none. */
function jumble(p) {
  const long = span(0.12, 0.75), thin = span(0.05, 0.12), flat = rnd() < 0.55;
  p.to = [middle[0] + (rnd() - 0.5) * wide * size, middle[1] + (Math.floor(rnd() * 9) / 8 - 0.5) * size * 0.95, span(-0.12, 0.12)];
  p.want = flat ? [long * size, thin * size, 0.05] : [thin * size, long * size, 0.05];
  p.turn = rnd() < 0.15 ? 0.785 : 0;
  p.fling = null;
}
function enter(p) {
  const a = rnd() * 6.28;
  p.at = [Math.cos(a) * 1.5, Math.sin(a) * 1.1, span(-0.6, 0.7)];
  p.size = [0.02, 0.02, 0.05];
  p.spin = span(-2, 2);
  jumble(p);
}
function place(word, aspect) {
  const n = [...word].length;
  wide = n;
  size = Math.min(0.62, 0.86 * aspect / n);
  middle = [n * size < aspect * 0.6 ? span(-0.16, 0.16) * aspect : 0, span(-0.1, 0.1)];
}
/**
 * Moves everything on by `dt`. `beat` says what was hit. Returns { slam } on the frame a word lands and
 * { readable } while one can be read, so the page can cut with it and then leave it alone.
 */
export function move(dt, now, beat, aspect, calm) {
  still = calm;
  const go = m => { mode = m; since = now; };
  if (beat.lead > 0.25) sung = now;
  // The guitar can lead too, so someone must also have been heard singing lately.
  const singing = now - vocal < 3 && now - sung < 0.6, hit = beat.kick || beat.snare;
  if (next && now - next.sungAt > STALE) next = null;
  let slam = false;
  if (mode === 'off' && (singing || next)) { place('二つ', aspect); amount = 0; go('gather'); }
  if (mode === 'gather') {
    const old = Math.floor(amount);
    amount = Math.min(POOL * 0.42, amount + dt * (14 + (next ? 160 : singing ? 48 : 0)) + (amount ? 0 : 12));
    for (let i = old; i < Math.floor(amount); i++) enter(pieces[i]);
    // Every note and every hit reshuffles some of it, in one jump.
    if ((beat.note || hit) && !calm) for (let i = 0; i < amount; i++) if (rnd() < (hit ? 0.35 : 0.15)) jumble(pieces[i]);
    const waited = next ? now - next.from : 0;
    if (next && !next.from) {
      // Known, not shown: the block takes the word's shape and half its strokes go home, waiting for the hit.
      next.from = now;
      place(next.word, aspect);
      for (let i = 0; i < amount; i++) jumble(pieces[i]);
      for (let i = 0; i < Math.min(amount, next.parts.length); i += 2) home(pieces[i], next.parts[i]);
    } else if (next && now - since > 0.25 && (hit || (beat.beat && waited > 0.2) || waited > 0.55)) {
      shown = next; next = null; slam = true;
      log.push({ word: shown.word, late: +(now - shown.sungAt).toFixed(2), wait: +waited.toFixed(2) });
      yaw = span(0.12, 0.3) * (rnd() < 0.5 ? -1 : 1);
      pieces.forEach((p, i) => {
        const part = shown.parts[i];
        if (part) { if (p.size[0] < 0.001) enter(p); home(p, part); } else p.want = [0, 0, 0];
      });
      go('hold');
    } else if (!next && now - sung > 1 && now - vocal > 1.2 && (hit || now - vocal > 2.2)) burst(), go('burst');
  } else if (mode === 'hold') {
    const age = now - since;
    if (age > 0.75 && (hit || beat.beat) && (next || singing || age > 1.4) || age > 2.4) burst(), go('burst');
  } else if (mode === 'burst' && now - since > 0.35) {
    shown = null;
    amount = 0;
    go(singing || next ? 'gather' : now - since > 0.35 ? 'off' : 'burst');
    if (mode === 'gather') place('二つ', aspect);
  }
  const quick = mode === 'hold' ? (calm ? 9 : 34) : calm ? 5 : 11, k = 1 - Math.exp(-dt * quick);
  pieces.forEach((p, i) => {
    if (p.fling) for (let j = 0; j < 3; j++) { p.at[j] += p.fling[j] * dt; p.size[j] *= Math.exp(-dt * 3.2); }
    else for (let j = 0; j < 3; j++) { p.at[j] += (p.to[j] - p.at[j]) * k; p.size[j] += (p.want[j] - p.size[j]) * k; }
    p.spin += p.fling ? p.turn * dt : (p.turn - p.spin) * k;
    data.set([...p.at, p.spin, ...p.size, 0], i * FLOATS);
  });
  const deep = mode === 'hold' ? yaw * (1 + (now - since) * 0.25) : Math.sin(now * 1.7) * 0.35;
  return { on: mode !== 'off', slam, readable: mode === 'hold' && now - since < 0.75, age: now - since, count: POOL, yaw: deep, pitch: mode === 'hold' ? 0.08 : Math.cos(now * 1.3) * 0.2, word: shown?.word ?? '' };
}
function home(p, [x, y, w, h]) {
  p.to = [middle[0] + x * size, middle[1] + y * size, 0];
  p.want = [w * size, h * size, 0.07];
  p.turn = 0;
  p.fling = null;
}
function burst() {
  for (const p of pieces) if (p.size[0] > 0.001 && !p.fling) {
    const dx = p.at[0] - middle[0], dy = p.at[1] - middle[1], f = still ? 1 : 4.5;
    p.fling = [dx * f + span(-0.5, 0.5), dy * f + span(-0.5, 0.5), span(-1, 1.4)];
    p.turn = still ? 0 : span(-9, 9);
  }
}

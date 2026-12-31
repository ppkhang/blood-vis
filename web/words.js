// Lyrics as type. The song was read ahead, so every character or whole word is there in its place the moment it is sung, stays while the
// phrase is sung, and is cut off when it is over. Drums only nudge it: it has to be readable.
const SURE = 0.6, LOOSE = 0.25, CELL = 192, MOST = 30, FONT = `900 ${CELL * 0.92}px "Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif`;
export const COUNT = MOST * 2;
const cutter = new Intl.Segmenter('ja', { granularity: 'word' });

/** Whole words of two characters or more in one reading, since single ones are mostly cut-off pieces: every character sure, none touching the ends, where words get cut in half. */
export function wordsIn(heard, from, to) {
  const out = [];
  let i = 0;
  for (const { segment, isWordLike } of cutter.segment(heard.map(h => h[0]).join(''))) {
    const n = [...segment].length, part = heard.slice(i, i + n), first = !i;
    i += n;
    if (!isWordLike || part.length < n || n < 2 || n > 6 || !(/\p{Script=Han}/u.test(segment) || /^[ァ-ヴー]{2,}$/.test(segment))) continue;
    if (part.some(h => h[2] < SURE) || part.at(-1)[1] > to - 0.25 || (from > 0 && (first || part[0][1] < from + 0.4))) continue;
    out.push({ word: segment, at: part[0][1], end: part.at(-1)[1] });
  }
  return out;
}

/** Where a repeating sound starts is a guess: イチョイチョ is チョイ. Takes the turn of it that is a word, or at least starts like one. */
function begin(unit) {
  const turns = [...unit].map((_, i, a) => [...a.slice(i), ...a.slice(0, i)].join('')), whole = turns.find(t => [...cutter.segment(t)].length === 1 && !/^[いんーっゃゅょ]/.test(t));
  const best = whole ?? turns.find(t => !/^[いんーっゃゅょ]/.test(t)) ?? unit;
  // Only a sound, so sharp katakana. With kanji in it, it already looks right.
  return /\p{Script=Han}/u.test(best) ? best : best.replace(/[ぁ-ゖ]/g, x => String.fromCharCode(x.charCodeAt(0) + 96));
}
/** The last sound sung three or more times in a row, like アイアイアイ. The repeating itself is the proof, so each one may be less sure than a word. */
export function repeatIn(heard) {
  const c = heard.map(h => h[0]);
  let best = null;
  for (let n = 1; n <= 4; n++) for (let i = 0; i + n * 3 <= c.length; i++) {
    let k = 1;
    while (c.slice(i + k * n, i + k * n + n).join('') === c.slice(i, i + n).join('')) k++;
    const part = heard.slice(i, i + k * n), unit = c.slice(i, i + n).join('');
    // One long held vowel is written the same way, so a single sound needs more of them.
    if (k < (n === 1 ? 4 : 3) || !/^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]+$/u.test(unit)) continue;
    if (part.some((h, j) => j && h[1] - part[j - 1][1] > 1) || part.reduce((a, h) => a + h[2], 0) / part.length < LOOSE) continue;
    // Found at the shortest length first: アイアイ twice over is still アイ.
    if (!best || part.at(-1)[1] > best.end + 0.5) best = { word: begin(unit), sure: part.reduce((a, h) => a + h[2], 0) / part.length, at: part[0][1], end: part.at(-1)[1], count: k };
    i += k * n - 1;
  }
  return best;
}

/** The characters of the phrase on show, side by side. form.js uploads it when `version` goes up. */
export const sheet = new OffscreenCanvas(CELL * MOST, CELL);
const pen = sheet.getContext('2d');
export let version = 0;
/** One box a character, behind it its shadow: middle x, y, width, height, then left and right edge in the sheet and 1 for the front, 0.5 for the shadow. */
export const data = new Float32Array(COUNT * 8);
export const log = [];
let shown = null, look = null, nudge = 0;
export function reset() { shown = null; }

/**
 * What appears at once: for each character, the number of the one it comes in with. English comes word by word, a repeated sound
 * (ランラン) one sound at a time, and a phrase that is a single word all together. Other phrases come character by character.
 */
export function together(text) {
  const c = [...text], first = c.map((_, i) => i), join = (from, n) => { for (let i = from; i < from + n; i++) first[i] = from; };
  for (const m of text.matchAll(/[\p{Script=Latin}0-9'’]+/gu)) join([...text.slice(0, m.index)].length, [...m[0]].length);
  let again = false;
  for (const m of text.matchAll(/([\p{Script=Hiragana}\p{Script=Katakana}ー]{1,4}?)\1+/gu)) {
    const n = m[1].length, at = [...text.slice(0, m.index)].length;
    for (let i = 0; i < m[0].length; i += n) join(at + i, n);
    again ||= m[0] === text && m[0].length > 2;
  }
  const parts = [...cutter.segment(text)].map(s => s.segment), rest = parts.slice(1).join('');
  // The cutter splits 食べた and 忘れない. An ending is one word with it, a particle is not.
  // shortcut: a list of particles, a real dictionary if it often takes a phrase for a word
  const word = parts.length === 1 || /^[\p{Script=Katakana}ー]+$/u.test(text) || (/^\p{Script=Han}{1,2}\p{Script=Hiragana}{0,2}$/u.test(parts[0]) && /^\p{Script=Hiragana}{1,3}$/u.test(rest) && !/^(は|が|を|に|で|と|の|も|へ|や|か|よ|ね|から|まで|より|だけ|など|には|では|とは|にも|でも|なら|だ|な|さ)$/.test(rest));
  if (word && !again && !/\s/.test(text)) join(0, c.length);
  return first;
}

/** Where a phrase stands. The same words always get the same place, so a chorus looks like itself. */
function place(text, aspect, power) {
  const c = [...text], loud = 0.65 + 0.35 * power, narrow = /[\p{Script=Latin}0-9]/u.test(text);
  let seed = 7;
  for (const x of c) seed = seed * 31 + x.codePointAt(0) >>> 0;
  const rnd = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, span = (a, b) => a + rnd() * (b - a);
  pen.font = FONT;
  const wide = c.map(x => narrow ? Math.min(1, pen.measureText(x).width / CELL / 0.92) : 1), all = wide.reduce((a, b) => a + b, 0);
  // Too much for one row: the second starts at the word nearest the middle.
  const starts = c.map((x, i) => i).filter(i => i && (narrow ? c[i - 1] === ' ' : true)), left = i => wide.slice(0, i).reduce((a, b) => a + b, 0);
  const turn = all > 10.5 && starts.length ? starts.reduce((a, i) => Math.abs(left(i) - all / 2) < Math.abs(left(a) - all / 2) ? i : a) : c.length, rows = [left(turn), all - left(turn)], n = Math.max(...rows);
  const tall = !narrow && c.length > 1 && c.length < 5 && rnd() < 0.5, size = (tall ? Math.min(0.45, 0.92 / n) : Math.min(turn < c.length ? 0.34 : 0.62, 0.86 * aspect / n)) * loud;
  const middle = tall ? [span(0.12, 0.34) * aspect * (rnd() < 0.5 ? -1 : 1), 0] : [n * size < aspect * 0.6 ? span(-0.16, 0.16) * aspect : 0, span(-0.1, 0.1)];
  pen.clearRect(0, 0, sheet.width, CELL);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  let before = 0;
  const at = c.map((x, i) => {
    pen.save();
    pen.translate((i + 0.5) * CELL, CELL * 0.52);
    // A long-vowel bar stands up in vertical writing.
    if (tall && /[ー〜～]/.test(x)) pen.rotate(Math.PI / 2);
    pen.fillText(x, 0, 0);
    pen.restore();
    if (i === turn) before = 0;
    const mid = before + wide[i] / 2 - rows[i < turn ? 0 : 1] / 2;
    before += wide[i];
    return tall ? [0, -mid] : [mid, turn === c.length ? 0 : i < turn ? 0.53 : -0.53];
  });
  version++;
  return { size, middle, tall, wide, at, first: together(text) };
}
/**
 * Fills `data` for this moment. `phrases` come from lines.js, `t` is where the song is in seconds or null, `hit` how hard a drum
 * lands right now, `held` how long the singer has been on one note, both 0 to 1. Returns { on, word }.
 */
export function show(phrases, t, dt, { hit = 0, held = 0, power = 1 }, aspect, calm) {
  const p = t === null ? undefined : phrases.findLast(p => p.at - 0.03 <= t && t < p.out);
  data.fill(0);
  nudge = Math.max(calm ? 0 : hit, nudge * Math.exp(-dt * 14));
  if (!p) { shown = null; return { on: false, word: '' }; }
  // The plan gets better while the song plays, and the same phrase may move a little. It keeps its place.
  if (shown?.text !== p.text || Math.abs(shown.at - p.at) > 0.6) { look = place(p.text, aspect, power); log.push({ word: p.text, late: +(t - p.at).toFixed(3) }); }
  shown = p;
  const { size, middle, tall, wide, at, first } = look, last = p.times.length - 1, leave = Math.min(1, (p.out - t) / (calm ? 0.15 : 0.06)), grow = 1 + nudge * 0.07;
  p.times.forEach((when, i) => {
    const since = t - p.times[first[i]] + 0.03, age = t - when + 0.03;
    if (since < 0) return;
    const pop = 1 + (calm ? 0 : 0.3 * Math.exp(-since * 28)), s = size * grow;
    // A held note pulls its character out along the line, into the room of the next one, and lets go when that is sung.
    // Not if the next one is there already.
    const next = first[i + 1] === i + 1 ? p.times[i + 1] : 0, pull = i === last ? (age > 0.35 ? held * 0.7 : 0) : t < next && next - when > 0.45 ? Math.max(0, Math.min(0.7, (age - 0.25) * 1.1)) : 0, w = wide[i] * s * pop * (tall ? 1 : 1 + pull), h = s * pop * (tall ? 1 + pull : 1) * leave;
    const x = middle[0] + at[i][0] * s + (tall ? 0 : pull * wide[i] * s / 2), y = middle[1] + at[i][1] * s - (tall ? pull * s / 2 : 0), half = wide[i] / 2 * 0.98, u = i + 0.5;
    data.set([x + size * 0.045, y - size * 0.045 * leave, w, h, (u - half) / MOST, (u + half) / MOST, 0.5, 0], i * 8);
    data.set([x, y, w, h, (u - half) / MOST, (u + half) / MOST, 1, 0], (MOST + i) * 8);
  });
  return { on: true, word: p.text };
}

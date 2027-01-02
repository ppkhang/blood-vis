// Lyrics as type. The song was read ahead, so every character is there in its place the moment it is sung, a short English word or a しょ all at once, stays while the
// phrase is sung, and is cut off when it is over. Drums only nudge it: it has to be readable.
import { WIDE, STEP, LOWS } from '../parts.js';
const SURE = 0.6, LOOSE = 0.25, CELL = 192, MOST = 30, FONT = `900 ${CELL * 0.92}px "Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif`;
// Some parts of a song are set in a thin face with feet instead. shortcut: Windows has no Japanese one unless the language is installed, and SimSun draws a few kanji the Chinese way. Ship a font if that shows.
const SERIF = `600 ${CELL * 0.92}px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif CJK JP", SimSun, serif`;
export const COUNT = MOST * 12;
/** How far each box is turned, and how much it slants. */
export const lean = new Float32Array(COUNT * 2);
// So many of the same sound in one line may fill the page as a grid.
const MANY = 5;
// In seconds. A phrase replaced sooner than FAST stays STAY longer, next to the new one. A held last word stays up to HOLD longer.
const FAST = 0.8, STAY = 0.8, HOLD = 2.5;
// How much bigger the word is that the singer stays on.
const BIG = 1.4;
// Jumping sounds leave in the order they came, as far apart as they were sung but never more than this, in seconds.
const APART = 0.18;
// How long the pieces of a key word take to come together, in seconds. They are nearly there after a third of it.
const BUILD = 0.28;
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

/** The characters of the phrases on show, side by side, a row for each of the two, and a third for the pieces of a key word, each alone in its cell. form.js uploads it when `version` goes up. */
export const sheet = new OffscreenCanvas(CELL * MOST, CELL * 3);
const pen = sheet.getContext('2d');
export let version = 0;
/** One box a character, behind it its shadow: middle x, y, width, height, then left and right edge in the sheet, 1 for the front or 0.5 for the shadow, and the row in the sheet. */
export const data = new Float32Array(COUNT * 8);
export const log = [];
/** What is on screen, newest last: { p: the phrase, look: from place() or lay(), slot: its row in the sheet, end: when it goes }. Of a group also `g` from grouped(), `of`: the part each character is in, and `till`: when each part has to make room. */
let cards = [], nudge = 0, hitAt = -9;
export function reset() { cards = []; }

/**
 * The English words of a text that are quick to sing, however long to write: one or two syllables, like "straight", as { from, n, beats }.
 * shortcut: syllables are counted by their vowels, wrong for about one word in ten. A word list if that shows.
 */
export function short(text) {
  return [...text.matchAll(/[\p{Script=Latin}'’]+/gu)].map(m => {
    const w = m[0].toLowerCase().replace(/(?<=[^aeiouyl])e$|(?<=[^aeiouytd])ed$|(?<=[^aeiouyscgxz])es$/, '');
    return { from: [...text.slice(0, m.index)].length, n: [...m[0]].length, beats: w.match(/[aeiouyà-ü]+/g)?.length || 1 };
  }).filter(w => w.beats < 3);
}

/** Small kana that make one sound with the character before: しょ, ティ. Not っ, which is a beat of its own. */
export const joins = c => /^[ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ]/.test(c ?? '');

// Sounds that are sung rather than said. In turn: ああああ, アイアイ and ドキドキ, la la and haha, single ones in English, single ones in kana, ダリラ.
const SOUNDS = /([ぁ-んァ-ン])\1{2,}|([ぁ-んァ-ン][ぁ-んァ-ンー]{1,2}?)\2+|\b([a-z]{1,5})(?:[\s-]*\3)+\b|\b(?:[ln]a|da|pa|ba|a+h+|o+h+|u+h+|e+h+|huh|hey+|yeah+|yay|yo|ay|wow+|whoa+|woah+|woo+|hoo+|ha|doo|dum|h?m{2,}|boom|bang)\b|(?<![ぁ-んァ-ンー])(?:[あアおオうウえエわワ][ーぁァ]+|ああ|アア|おお|オオ|[はハ][ぁァー]+|わお|ワオ|ヘイ|ホイ|イェ[イアー]+|イエー+|フー+|ウォー*|オーイェー)(?![ぁ-んァ-ンー])|[ダラリルレロ]{3,}/giu;
/** The sounds in a phrase, as [[first character, how many]], one for each time around, and `all` if there is hardly anything else. shortcut: the single ones are a list, so add those that are missing. */
export function sounds(text) {
  const long = s => [...s].length, each = [...text.matchAll(SOUNDS)].flatMap(m => {
    const one = m[1] ?? m[2] ?? m[3], from = long(text.slice(0, m.index));
    return one ? [...m[0].matchAll(new RegExp(one, 'gi'))].map(k => [from + long(m[0].slice(0, k.index)), long(k[0])]) : [[from, long(m[0])]];
  });
  return { each, all: each.length > 0 && each.reduce((a, [, n]) => a + n, 0) >= long(text.replace(/[\s,.!?~、。！？～-]/g, '')) * 0.7 };
}
// Words that go down or up, and so do their letters.
const DOWN = /(?<!洒)落|[堕墜沈降溺崩]|飛べな|おち[るてた]|\b(?:fall\w*|fell|down|drop\w*|drown\w*|sink\w*)\b/i, UP = /[飛昇登翔跳]|(?<!仕)舞い|浮か|のぼ[るっり]|\b(?:fly\w*|rise|rising|climb\w*|jump\w*|higher)\b/i;
/** Which way a phrase goes like stairs: 1 down, -1 up, 0 not at all. Only when the words say so, or on the way into a chorus. */
const scrap = new OffscreenCanvas(CELL, CELL).getContext('2d', { willReadFrequently: true }), PIECES = 5;
/** A character taken apart into what is not joined in its drawing, biggest first, as images. What is all one piece is cut in three. The idea is from JIZURA (github.com/852wa/JIZURA). */
export function pieces(x, face = FONT) {
  scrap.clearRect(0, 0, CELL, CELL);
  scrap.font = face; scrap.textAlign = 'center'; scrap.textBaseline = 'middle';
  scrap.fillText(x, CELL / 2, CELL * 0.52);
  const from = scrap.getImageData(0, 0, CELL, CELL), part = new Uint8Array(CELL * CELL), ink = i => from.data[i * 4 + 3] > 60, found = [];
  for (let i = 0; i < part.length; i++) {
    if (part[i] || !ink(i) || found.length > 250) continue;
    const one = [i];
    part[i] = 1;
    for (let k = 0; k < one.length; k++) {
      const at = one[k], col = at % CELL;
      for (const to of [col && at - 1, col < CELL - 1 && at + 1, at - CELL, at + CELL]) if (to > 0 && to < part.length && !part[to] && ink(to)) { part[to] = 1; one.push(to); }
    }
    found.push(one);
  }
  found.sort((a, b) => b.length - a.length);
  // Dots and crumbs come along with the last piece.
  let list = found.length > PIECES ? [...found.slice(0, PIECES - 1), found.slice(PIECES - 1).flat()] : found;
  if (list.length === 1) {
    const rows = list[0].map(i => Math.floor(i / CELL) + (i % CELL) * 0.35), top = rows.reduce((a, r) => Math.min(a, r), Infinity), high = rows.reduce((a, r) => Math.max(a, r), 0) - top + 1;
    list = [0, 1, 2].map(k => list[0].filter((_, i) => Math.floor((rows[i] - top) / high * 3) === k)).filter(p => p.length);
  }
  return list.map(p => { const to = new ImageData(CELL, CELL); for (const i of p) to.data.set(from.data.subarray(i * 4, i * 4 + 4), i * 4); return to; });
}
const stairs = (text, lead) => [...text].length < 3 || [...text].length > 8 ? 0 : DOWN.test(text) ? 1 : lead || UP.test(text) ? -1 : 0;
const hash = text => [...text].reduce((a, x) => a * 31 + x.codePointAt(0) >>> 0, 7);
/** Where a phrase stands, and in what shape. The same words in the same part always get the same place, so a chorus looks like itself. The pieces of one line cross the page in reading order, so the eye knows where to go next. `pair`: 'down' or 'across' when lines come so fast that two are up at once, and `by` is the look of the one that is there already. The chorus is always big. */
function place({ text, chorus, big, fold = 0, run = [text], nth = 0, lead = false, key = null, across = false, part = null, solid = false }, aspect, power, pair, by, slot) {
  const c = [...text], more = c.map((_, i) => big?.[i] ? BIG : 1), cap = big ? 1 / BIG : 1, loud = chorus ? 1.08 : 0.65 + 0.35 * power, narrow = /[\p{Script=Latin}0-9]/u.test(text);
  let seed = hash(text);
  const rnd = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, span = (a, b) => a + rnd() * (b - a);
  const face = part && (part.seed >>> 7) % 3 === 0 ? SERIF : FONT;
  pen.font = face;
  const wide = c.map(x => narrow ? Math.min(1, pen.measureText(x).width / CELL / 0.92) : 1).map((w, i) => w * more[i]), all = wide.reduce((a, b) => a + b, 0), left = i => wide.slice(0, i).reduce((a, b) => a + b, 0);
  // Too much English for one row: the second starts at the word nearest the middle.
  const starts = all > 10.5 ? c.map((x, i) => i).filter(i => i && c[i - 1] === ' ') : [];
  let turn = starts.length ? starts.reduce((a, i) => Math.abs(left(i) - all / 2) < Math.abs(left(a) - all / 2) ? i : a) : c.length, rows = [left(turn), all - left(turn)], n = Math.max(...rows), spots;
  let tall, size, middle, row = 0, loose = null, high = null, tile = null, hollow = null, copies = null, band = false, slant = 0, tilt = 0, turned = null;
  if (!pair) {
    // A whole line goes down or across, never both. Down reads from the right. Loud parts get the big shapes, quiet ones stand at the edges.
    const line = hash(run.join('')), m = c.length, big2 = chorus || power > 0.6;
    // Sounds: each one jumps somewhere else. If there is more to the phrase than that, they only hop in their row.
    const { each, all: only } = sounds(text), round = i => Math.max(0, each.findLastIndex(([from]) => i >= from)), inside = i => each.some(([from, n]) => i >= from && i < from + n);
    const climb = stairs(text, lead);
    tall = !across && !key && !run.some(t => sounds(t).all || stairs(t, lead)) && each.length < 2 && line % 10 < 3 && run.every(t => /^[^\p{Script=Latin}0-9]{2,7}$/u.test(t));
    const shapes = tall ? [fold && m > 4 ? 'columns' : 'tall'] : turn < m ? ['rows', 'rows', 'split'] : [...(big2 ? ['mid', m > 1 && !narrow && 'uneven', 'mid'] : ['edge', 'tags', 'mid', part && aspect > 1 ? 'strip' : 'tags']), ...(fold && m > 4 ? ['rows', 'rows', 'split'] : [])].filter(Boolean);
    // A key word fills the page, and the rest of its phrase stands small over and under it.
    const fill = key && !each.length && !climb, style = part ? line >>> 5 : 0, roll = Math.floor(rnd() * shapes.length);
    // A few words of a chorus may fill the page with themselves, row over row.
    const stack = part && chorus && !key && !climb && !each.length && turn === m && !fold && m > 1 && all < 6 && aspect > 1 && (line >>> 7) % 3 === 0;
    const shape = fill ? 'fill' : stack ? 'stack' : only ? 'jump' : each.length > 1 ? 'hop' : climb && turn === m ? 'steps' : shapes[((part ? part.seed + (line >>> 3) % 97 : roll) + nth) % shapes.length];
    // Some stairs go in black and white squares.
    if (shape === 'tags' || shape === 'strip') tile = c.map(() => true);
    // One letter after the other on a band that runs across the whole page.
    if (shape === 'strip') { band = true; c.forEach((_, i) => { wide[i] *= 1.35; }); rows = [left(m), 0]; }
    if (shape === 'steps' && !narrow && line % 2) tile = c.map((_, i) => i % 2 === 0);
    if (shape === 'uneven') c.forEach((_, i) => { const g = span(0.7, 1.25); wide[i] *= g; more[i] *= g; });
    if (shape === 'uneven') rows = [left(m), 0];
    if (shape === 'rows' || shape === 'columns' || shape === 'split') { if (turn === m) turn = fold; rows = [left(turn), all - left(turn)]; }
    // Some lines are only outlines, or stand in boxes. Of two rows it is the second.
    const two = turn < m, look = part && !tile && ['mid', 'uneven', 'rows', 'columns', 'split', 'tall', 'fill'].includes(shape) ? style % 4 : 3;
    if (look === 0 && !solid) hollow = c.map((_, i) => fill ? key[i] : !two || i >= turn);
    if (look === 1 && two && !narrow) tile = c.map((_, i) => i >= turn);
    // Some parts slant, some phrases climb or sink a little, and letters of uneven size each stand in their own way.
    if (part && face === FONT && !tile && (part.seed >>> 11) % 3 === 0 && ['mid', 'rows', 'split', 'fill', 'stack'].includes(shape)) slant = 0.22;
    if (part && shape === 'mid' && (line >>> 9) % 6 === 0) tilt = (line >>> 12) % 2 ? 0.12 : -0.12;
    if (part && shape === 'uneven') turned = c.map(() => span(-0.14, 0.14));
    const shift = span(0.2, 0.8), highest = [0, 1].map(r => Math.max(1, ...more.filter((_, i) => (i < turn ? 0 : 1) === r)));
    // Every character's middle, in letters. Then the box around them says how big it can be, and how much room is left to move.
    spots = c.map((_, i) => {
      const second = i >= turn, along = left(i) + wide[i] / 2 - (second ? left(turn) : 0), aside = (second ? -1 : 1) * (highest[0] + highest[1]) * 0.265;
      return shape === 'columns' ? [aside, -along - (second ? shift : 0)] : shape === 'tall' ? [0, -along] : shape === 'rows' ? [along + (second ? shift : 0), aside] : shape === 'steps' ? [along, -i * climb * 0.4] : shape === 'uneven' ? [along, i && i < m - 1 ? (i % 2 ? 0.2 : -0.2) : 0] : shape === 'hop' ? [along, !inside(i) ? 0 : round(i) % 2 ? 0.3 : -0.3] : [along, 0];
    });
    if (tilt) spots = spots.map(([x, y]) => [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)]);
    const box = [0, 1].map(d => { const half = i => (d ? tall ? wide[i] : more[i] : tall ? more[i] : wide[i]) / 2, a = Math.min(...spots.map((s, i) => s[d] - half(i))), b = Math.max(...spots.map((s, i) => s[d] + half(i))); return { mid: (a + b) / 2, long: b - a }; });
    spots = spots.map(s => [s[0] - box[0].mid, s[1] - box[1].mid]);
    size = Math.min({ fill: 1, mid: 0.62, edge: 0.3, tall: 0.42, columns: 0.3, rows: 0.36, split: 0.42, tags: 0.17, strip: 0.15, stack: 0.4, uneven: 0.56, steps: 0.4, hop: 0.5, jump: 0.36 }[shape] * cap * loud, 0.86 * aspect / box[0].long, 0.86 / box[1].long);
    // The pieces of a line stand side by side or under each other. Corner to corner is for one line in six.
    const line6 = (line >>> 4) % 6, way = run.length > 1 && !tall ? ['row', 'row', 'pile', 'pile', 'sway', 'corner'][line6] : 'corner', still = ((line >>> 14) % 5 - 2) / 2.5, far = run.length > 1 ? nth / (run.length - 1) * 2 - 1 : span(0.4, 1) * (rnd() < 0.5 ? -1 : 1), free = [0.9 * aspect - box[0].long * size, 0.9 - box[1].long * size].map(f => Math.max(0, f) / 2);
    middle = [free[0] * 0.85 * (tall ? -far : way === 'sway' ? nth % 2 * 2 - 1 : way === 'pile' ? still * 0.5 : far), free[1] * (shape === 'edge' ? Math.sign(way === 'row' ? still : -far) || 1 : 0.8 * (way === 'row' ? still : -far))];
    if (shape === 'split') {
      // One half in each corner, so that the picture is free between them.
      size = Math.min(0.42 * cap * loud, 0.88 * aspect / Math.max(...rows));
      const far = 0.44 * aspect / size, up = (0.44 - size * Math.max(...more) / 2) / size;
      spots = c.map((_, i) => i < turn ? [left(i) + wide[i] / 2 - far, up] : [far - rows[1] + left(i) - left(turn) + wide[i] / 2, -up]);
      middle = [0, 0];
    }
    if (shape === 'strip') middle[0] = 0;
    if (shape === 'stack') {
      size = Math.min(0.3, 0.9 * aspect / all);
      const many = Math.min(5, Math.floor(0.96 / size) - (Math.floor(0.96 / size) % 2 ? 0 : 1)) >> 1;
      middle = [0, 0];
      copies = [];
      for (let r = -many; r <= many; r++) if (r) spots.forEach((at, i) => copies.push({ i, at: [at[0], at[1] + r * 1.02], late: Math.abs(r) * 0.06, tone: 0.5, slide: r % 2 ? 1 : -1 }));
    }
    // A key word of one character may stand all over the page instead, with the rest of its phrase left and right of the one in the middle.
    const a1 = fill ? key.indexOf(true) : 0, alone = fill && key.filter(Boolean).length === 1 && /\p{Script=Han}/u.test(c[a1]) && part && (part.seed >>> 3) % 2 === 1 && aspect > 1.2;
    if (alone) {
      size = 0.25 * (chorus ? 1.1 : 1);
      const before = c.slice(0, a1).length, after = m - a1 - 1, small = Math.min(0.1, (0.46 * aspect - size * 0.7) / Math.max(1, before, after));
      hollow = null;
      high = c.map(() => 1);
      c.forEach((_, i) => { if (i !== a1) more[i] = small / size; wide[i] = (narrow ? wide[i] : 1) * more[i]; });
      spots = c.map((_, i) => i === a1 ? [0, 0] : [(i < a1 ? -size * 0.7 - (a1 - i - 0.5) * small : size * 0.7 + (i - a1 - 0.5) * small) / size, 0]);
      copies = [[0.21, 0.24], [0.41, 0.35]].flatMap(([x, y], r) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([h, v]) => ({ i: a1, at: [h * x * aspect / size, v * y / size], late: 0.02 + r * 0.04, burst: true })));
      turn = m;
      middle = [0, 0];
    } else if (fill) {
      const a = key.indexOf(true), b = key.lastIndexOf(true) + 1, base = wide.map((w, i) => w / more[i]), long = (i, j) => base.slice(i, j).reduce((a, w) => a + w, 0), K = long(a, b), full = chorus ? 1 : 0.75 + 0.25 * power;
      const small = Math.min(0.11, 0.9 * aspect / Math.max(long(0, a), long(b), 1)), over = a ? small * 1.35 : 0, under = b < c.length ? small * 1.35 : 0;
      // Stretched to fit, but never so far that it is hard to read.
      let W = 0.9 * aspect * full / K, H = (0.86 - over - under) * full;
      if (H > W * 1.8) H = W * 1.8; else if (W > H * 1.5) W = H * 1.5;
      size = W;
      turn = c.length;
      high = c.map((_, i) => i >= a && i < b ? H / W : 1);
      c.forEach((_, i) => { more[i] = i >= a && i < b ? 1 : small / W; wide[i] = base[i] * more[i]; });
      // In reading order: what comes before stands over its left end, what comes after under its right end.
      const x = i => i < a ? -K / 2 * W + (long(0, i) + base[i] / 2) * small : i < b ? (long(a, i) + base[i] / 2 - K / 2) * W : K / 2 * W - (long(i, c.length) - base[i] / 2) * small, off = [Math.max(0, long(0, a) * small - K * W), Math.max(0, long(b) * small - K * W)];
      const y = (under - over) / 2;
      spots = c.map((_, i) => [(x(i) - (i < a ? off[0] / 2 : i < b ? 0 : -off[1] / 2)) / W, (i < a ? y + H / 2 + over / 2 : i < b ? y : y - H / 2 - under / 2) / W]);
      middle = [0, 0];
    }
    // Sung many times over: a grid, and each one lights the next diagonal of it. Not every time, and never with more letters than there is room for.
    const many = each.length, longest = Math.max(0, ...each.map(([, n]) => n)), down = Math.max(2, Math.round((many + 1) * (aspect > 1 ? 0.36 : 0.64))), cols = many + 1 - down;
    if (shape === 'jump' && many > 2 && run.reduce((a, t) => a + sounds(t).each.length, 0) >= MANY && line % 3 && cols * down * longest <= MOST * 3) {
      const jumps = c.map((_, i) => round(i)), starts = Array.from({ length: many }, (_, k) => jumps.indexOf(k)), long = starts.map((a, k) => left(jumps.lastIndexOf(k) + 1) - left(a));
      const W = 0.94 * aspect / cols, H = 0.9 / down, flip = nth % 2 ? -1 : 1;
      size = Math.min(W / Math.max(...long) * 0.86, H * 0.8 * cap);
      // Every second diagonal is made of tiles, and that is what shows the direction.
      if (style % 3 === 1) hollow = jumps.map(k => k % 2 === 0); else tile = jumps.map(k => k % 2 === 0);
      copies = [];
      spots = [];
      c.forEach((_, i) => {
        const k = jumps[i], cells = [];
        for (let r = 0; r < down; r++) if (k - r >= 0 && k - r < cols) cells.push([((k - r + 0.5) * W - 0.47 * aspect) / size + left(i) + wide[i] / 2 - left(starts[k]) - long[k] / 2, (0.45 - (r + 0.5) * H) * flip / size]);
        const first = cells.length >> 1;
        spots.push(cells[first]);
        cells.forEach((at, n) => { if (n !== first) copies.push({ i, at, late: Math.abs(n - first) * 0.035 }); });
      });
      middle = [0, 0];
      loose = jumps;
    } else if (shape === 'jump') {
      const jumps = c.map((_, i) => round(i)), many = jumps.at(-1) + 1, grow = Array.from({ length: many }, () => span(0.65, 1.15));
      jumps.forEach((k, i) => { wide[i] *= grow[k]; more[i] *= grow[k]; });
      const boxes = grow.map((g, k) => { const a = left(jumps.indexOf(k)), b = left(jumps.lastIndexOf(k) + 1); return { mid: (a + b) / 2, w: (b - a) * 1.15, h: g * (big ? BIG : 1) * 1.15 }; });
      // Thrown at the page until each one is clear of the others and of the line that is still up, and far from the last. If they do not fit, all get smaller.
      const free = (x, y, w, h, land) => !(by && (by.tall ? x + w / 2 > by.left - 0.04 && x - w / 2 < by.right + 0.04 : y * by.row + h / 2 > 0.02)) && land.every((o, k) => (Math.abs(x - o.x) > (w + o.w) / 2 || Math.abs(y - o.y) > (h + o.h) / 2) && (k < land.length - 1 || Math.hypot(x - o.x, (y - o.y) * 1.6) > (by ? 0.25 : 0.45)));
      let land = [];
      for (size = (solid ? 0.7 : 0.36) * cap * loud; land.length < many && size > 0.03; size *= 0.9) {
        land = [];
        for (const b of boxes) for (let go = 0; go < 60; go++) {
          const w = b.w * size, h = b.h * size, x = span(-0.5, 0.5) * (0.92 * aspect - w), y = span(-0.5, 0.5) * (0.9 - h);
          if (w < 0.92 * aspect && h < 0.9 && free(x, y, w, h, land)) { land.push({ x, y, w, h }); break; }
        }
      }
      size /= 0.9;
      spots = c.map((_, i) => { const k = jumps[i], o = land[k] ?? { x: 0, y: 0 }; return [o.x / size + left(i) + wide[i] / 2 - boxes[k].mid, o.y / size]; });
      middle = [0, 0];
      loose = jumps;
    }
  } else {
    // Two up at once, in different sizes: both down, one at each side, or both across, one in each half.
    const vary = Math.min(1.05, span(0.6, 1.05) * loud), edge = 0.46 * aspect, gap = 0.04, sides = by ? [[-edge, by.left - gap], [by.right + gap, edge]].sort((a, b) => b[1] - b[0] - a[1] + a[0])[0] : null;
    const side = sides ?? (rnd() < 0.5 ? [-edge, -0.1 * aspect] : [0.1 * aspect, edge]), room = side[1] - side[0], down = Math.min(0.4 * vary * cap, 0.9 / n, room * cap);
    tall = pair === 'down';
    // Beside one that goes down there is only that side. Under or over one that goes across there is the whole width.
    const [from, to] = by?.tall || tall ? side : [-edge, edge];
    size = tall ? down : Math.min((turn < c.length ? 0.34 : 0.62) * 0.56 * vary * cap, (to - from) / n);
    row = tall ? 1 : by && !by.tall ? -by.row : rnd() < 0.5 ? 1 : -1;
    const free = (to - from - (tall ? 1 / cap : n) * size) / 2;
    middle = [(from + to) / 2 + span(-0.8, 0.8) * Math.min(free, 0.2 * aspect), tall ? 0 : row * 0.21];
  }
  const half = (tall ? 1 / cap : n) * size / 2;
  ink(c, slot, { tall, tile, hollow, band, size, more });
  let before = 0;
  const at = c.map((_, i) => {
    if (i === turn) before = 0;
    const mid = before + wide[i] / 2 - rows[i < turn ? 0 : 1] / 2;
    before += wide[i];
    return tall ? [0, -mid] : [mid, turn === c.length ? 0 : i < turn ? 0.53 : -0.53];
  });
  const bits = high && !hollow && !copies ? build(c, key, part, face, span) : [];
  return { aspect, face, loose, tile, hollow, copies, band, slant, tilt, turned, high, bits, size, middle, tall, wide: wide.map((w, i) => w / more[i]), more, at: spots ?? at, first: firsts(text), pair, row, left: middle[0] - half, right: middle[0] + half };
}
/** For each character, the number of the one it comes in with. */
function firsts(text) {
  const c = [...text], first = c.map((_, i) => i);
  for (const w of short(text)) first.fill(w.from, w.from, w.from + w.n);
  c.forEach((x, i) => { if (i && joins(x)) first[i] = first[i - 1]; });
  return first;
}
/** Draws the characters into their row of the sheet, in the face that `pen` has. */
function ink(c, slot, { tall, tile, hollow, band, size, more, halo = false }) {
  pen.clearRect(0, slot * CELL, sheet.width, CELL);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  c.forEach((x, i) => {
    pen.save();
    pen.translate((i + 0.5) * CELL, CELL * (slot + 0.52));
    // A long-vowel bar stands up in vertical writing.
    if (tall && /[ー〜～]/.test(x)) pen.rotate(Math.PI / 2);
    if (tile?.[i]) {
      // A solid box. What is red in the sheet gets the colour of the page.
      pen.fillRect(-CELL / 2, -CELL * 0.52, CELL, CELL);
      pen.scale(band ? 0.82 / 1.35 : 0.82, 0.82);
    }
    if (tile?.[i] || hollow?.[i]) pen.fillStyle = '#f00';
    // An edge in the colour of the page, so that small type can be read on top of the form.
    if (halo) { pen.scale(0.88, 0.88); pen.strokeStyle = '#f00'; pen.lineWidth = CELL * 0.2; pen.lineJoin = 'round'; pen.strokeText(x, 0, 0); }
    pen.fillText(x, 0, 0);
    if (hollow?.[i]) { pen.lineWidth = Math.max(5, Math.min(10, CELL * 0.015 / (size * more[i]))); pen.lineJoin = 'round'; pen.strokeText(x, 0, 0); }
    pen.restore();
  });
  version++;
}
/** The pieces of a key word, in the third row: which character each belongs to, and where it comes from. */
function build(c, key, part, face, span) {
  const bits = [];
  pen.clearRect(0, 2 * CELL, sheet.width, CELL);
  c.forEach((x, i) => {
    if (!key[i] || !x.trim()) return;
    const all = pieces(x, face);
    if (bits.length + all.length > MOST) return;
    all.forEach((img, j) => {
      pen.putImageData(img, bits.length * CELL, 2 * CELL);
      const way = part?.move ?? 0, turn = span(0, Math.PI * 2), far = span(0.35, 0.8), side = j % 2 ? -1 : 1;
      bits.push({ i, late: Math.min(j, 3) * 0.025, x: (way === 1 ? side : Math.cos(turn) * (way === 2 ? 0.2 : 1)) * far, y: (way === 2 ? side : Math.sin(turn) * (way === 1 ? 0.2 : 1)) * far });
    });
  });
  return bits;
}

// Lines as one layout. The lessons are from five lyric videos: the pieces of a line answer each other and stay until it is done, the form stays free, a part of the song has its own way
// to show words, and only a hit gets the whole page. Most pieces in one layout, and the longest wait inside one, in seconds.
const TOGETHER = 4, WAIT = 1.2;
const groups = new WeakMap(), down = text => /^[^\p{Script=Latin}0-9]{1,7}$/u.test(text);
/** The phrases that are sung alone and softly, as a set. It goes by whole lines: no drums, and a voice clearly under what it is in the rest of the song. A bare or half soft line between two of them belongs to them, and a moment of it is none. */
export function lonely(phrases, heard) {
  const KICK = 0, SNARE = 1, VOICE = 25, wide = WIDE.length, lines = [];
  for (const p of phrases) if (p.line !== undefined) { if (lines.at(-1)?.[0].line === p.line) lines.at(-1).push(p); else lines.push([p]); }
  const read = (slot, line) => line.flatMap(p => { const out = [], k = WIDE.findIndex(w => w[0] === slot), to = Math.min(heard.length / wide, Math.min(p.out, p.times.at(-1) + 0.4) / STEP); for (let i = Math.max(0, Math.floor(p.at / STEP)); i < to; i++) out.push(heard[i * wide + k]); return out; });
  const middle = a => a.sort((x, y) => x - y)[a.length >> 1] ?? 0, sung = lines.map(l => read(VOICE, l).filter(v => v > 0.3)), usual = middle(sung.flat());
  // In dB, as the voice goes over 30 of them.
  const under = sung.map(a => a.length ? (usual - middle(a)) * 30 : -99), bare = lines.map(l => ![KICK, SNARE].some(slot => read(slot, l).some(v => v > 0.05))), empty = lines.map((l, i) => bare[i] && middle(read(LOWS, l)) < 0.1);
  // 2 dB under is soft if nobody drums, 1 with no bass either, 8 even if somebody drums. Next to such a line the usual voice is alone enough with no drums and no bass.
  const sure = lines.map((_, i) => under[i] > 8 || (bare[i] && under[i] > (empty[i] ? 1 : 2))), open = lines.map((_, i) => sure[i] || (bare[i] && under[i] > (empty[i] ? -0.5 : 1))), out = new Set();
  for (let i = 0; i < lines.length; i++) {
    if (!open[i]) continue;
    let k = i;
    while (open[k + 1] && lines[k + 1][0].at - lines[k].at(-1).out < 4) k++;
    if (sure.slice(i, k + 1).some(Boolean) && lines[k].at(-1).out - lines[i][0].at > 2) lines.slice(i, k + 1).flat().forEach(p => out.add(p));
    i = k;
  }
  return out;
}
/** A word said twice or more in one breath, like 遠い遠い, as one phrase for each time. */
function turns(p) {
  const m = p.text.match(/^(.{2,}?)\1+$/u), c = [...p.text], n = m ? [...m[1]].length : c.length, many = c.length / n;
  return Array.from({ length: many }, (_, k) => ({ ...p, text: c.slice(k * n, k * n + n).join(''), at: p.times[k * n], times: p.times.slice(k * n, k * n + n), out: k < many - 1 ? p.times[(k + 1) * n] - 0.03 : p.out, key: p.key?.slice(k * n, k * n + n), big: p.big?.slice(k * n, k * n + n) }));
}
/** Fills in what a group is as one text. */
function joined(g) {
  const { parts } = g;
  return Object.assign(g, { of: parts.flatMap((q, k) => [...q.text].map(() => k)), whole: { ...parts[0], text: parts.map(q => q.text).join(''), times: parts.flatMap(q => q.times), out: parts.at(-1).out, key: parts.some(q => q.key || q.big) ? parts.flatMap(q => q.key ?? q.big ?? [...q.text].map(() => false)) : null } });
}
/** The phrases of a song in groups that share the page, as [{ parts, list, giant, sound, quiet }]. `lone`: the phrases that are sung alone and softly. Those are small, in one place, and nothing else happens to them. */
function grouped(phrases, lone) {
  // Said three times or more in a row it is a list. Sounds have their own ways.
  const items = [], all = phrases.filter(p => p.line !== undefined).map(p => ({ p, turns: sounds(p.text).all || lone.has(p) ? [p] : turns(p) }));
  for (let i = 0; i < all.length;) {
    const word = all[i].turns[0].text, same = [];
    let k = i;
    if (!sounds(word).all && !lone.has(all[i].p)) while (k < all.length && all[k].turns[0].text === word && (k === i || all[k].p.at - all[k - 1].p.at < 2.5)) same.push(...all[k++].turns);
    if (same.length > 2 && [...word].length < 9) { same.forEach((p, n) => items.push({ p, list: same, n })); i = k; } else items.push({ p: all[i++].p });
  }
  // A chorus opens with a word that fills the page, and for a while before that no other one may.
  const opens = all.filter(({ p }, i) => p.chorus && i && !all[i - 1].p.chorus).map(x => x.p), SOON = 8;
  const out = [], long = g => g.parts.reduce((a, p) => a + [...p.text].length, 0);
  for (const { p, list, n } of items) {
    const g = out.at(-1), last = g?.parts.at(-1), quiet = lone.has(p), sound = !quiet && (sounds(p.text).each.length > 1 || sounds(p.text).all), lasts = p.out - p.at, room = g && long(g) + [...p.text].length <= MOST;
    // The last one of a list gets the page, and so does a held word, or the key word of some lines.
    const first = opens.includes(p) && !quiet && !sound && !list && lasts > 0.35 && (p.key ? 'key' : [...p.text].length < 7 ? 'list' : false), soon = opens.some(q => q.at > p.at && q.at - p.at < SOON);
    const giant = !!first || !quiet && !sound && lasts > (list ? 0.35 : 0.45) && (list ? n === list.length - 1 : !soon && !!p.key && (!!p.big || hash((p.run ?? [p.text]).join('')) % (p.chorus ? 3 : 5) === 0));
    const near = last && p.part?.seed === last.part?.seed && p.at - last.out < WAIT && room && !giant && !sound && !g.giant && !g.sound && quiet === g.quiet;
    if (near && (list ? g.list === list && g.parts.length < 6 : !g.list && g.parts.length < TOGETHER && (p.line === last.line || (g.short && p.run?.length === 1 && g.parts.length < 2 + (p.at - last.at < FAST) && p.at - last.at < 2.5)))) g.parts.push(p);
    else out.push({ parts: [p], list: list && !giant ? list : null, giant: giant && (first || (list ? 'list' : 'key')), opens: !!first || (sound && opens.includes(p)), sound, short: p.run?.length === 1, quiet });
  }
  // Five pieces are three and two, not four and one.
  for (let i = 1; i < out.length; i++) { const [a, b] = [out[i - 1], out[i]]; if (!a.list && !b.giant && !b.sound && a.quiet === b.quiet && b.parts.length === 1 && a.parts.length === TOGETHER && a.parts.at(-1).line === b.parts[0].line) b.parts.unshift(a.parts.pop()); }
  const words = [], seen = {};
  let before;
  for (const g of out) {
    const { parts } = g;
    // Every word that is counted up has its own direction, and another one the next time it is counted.
    if (g.list && g.list !== before) { const w = parts[0].text; if (!words.includes(w)) words.push(w); seen[w] = (seen[w] ?? -1) + 1; g.list.way = [0, 3, 1, 2][(words.indexOf(w) + seen[w]) % 4]; }
    before = g.list ?? before;
    joined(g);
    // The same line right after itself is an echo, and does not get the page again.
    if (out[out.indexOf(g) - 1]?.whole.text === g.whole.text && !g.list) g.giant = false;
  }
  return out;
}
/** Where the parts of a group stand, tried one after the other: each fills `put` with { u: letter size, x, y: the middle of its first letter's outer edge, .. }. All in page heights from the middle. */
const WAYS = {
  // One row along the top and one along the bottom, the picture free between them. Two in a row stand at its two ends.
  ends({ long, high, aspect, cap, side }) {
    const n = long.length, rows = aspect > 1 ? Math.min(2, n) : n, W = 0.92 * aspect, sum = (a, b) => long.slice(a, b).reduce((x, v) => x + v, 0) + (b - a - 1) * 0.7;
    let cuts = Array.from({ length: rows - 1 }, (_, k) => k + 1);
    if (rows === 2) for (let k = 1; k < n; k++) if (Math.max(sum(0, k), sum(k, n)) < Math.max(sum(0, cuts[0]), sum(cuts[0], n))) cuts = [k];
    return [0, ...cuts].flatMap((a, r) => {
      const b = cuts[r] ?? n, tall = Math.max(...high.slice(a, b)), u = Math.min(cap, W / sum(a, b), (rows > 2 ? 0.84 / rows : 0.38) / tall), y = rows > 2 ? 0.46 - (r + 0.5) * 0.92 / rows : (rows === 1 ? side : r ? -1 : 1) * (0.46 - u * tall / 2);
      const spare = W - sum(a, b) * u, left = r % 2 === 0 === side > 0;
      return long.slice(a, b).map((_, k) => ({ u, y, x: -W / 2 + (k ? sum(a, a + k) + 0.7 : 0) * u + (b - a > 1 ? spare * k / (b - a - 1) : left ? 0 : spare) }));
    });
  },
  // Columns at the edges, read from the right.
  columns({ deep, high, aspect, cap, side, can }) {
    const n = deep.length, edge = 0.46 * aspect, W = Math.min(0.2, 0.24 * aspect / Math.ceil(n / 2));
    if (!can) return null;
    return deep.map((d, k) => { const right = n === 1 ? side > 0 : k < n / 2, u = Math.min(cap, W / high[k], 0.88 / d), rank = right ? k : n - 1 - k; return { u, tall: true, x: (right ? 1 : -1) * (edge - W * (rank + 0.5)), y: right ? 0.44 : -0.44 + d * u }; });
  },
  // Left and right of the form in turn.
  sides({ long, high, aspect, cap, side }) {
    const n = long.length, rows = Math.ceil(n / 2), edge = 0.46 * aspect;
    return aspect < 1.2 ? null : long.map((l, k) => { const u = Math.min(cap, 0.31 * aspect / l, (rows > 1 ? 0.4 : 0.6) / high[k]), left = k % 2 === 0 === side > 0; return { u, x: left ? -edge : edge - l * u, y: n < 3 ? (k ? -0.1 : 0.1) * (n - 1) : n === 3 ? 0.24 - k * 0.24 : k < 2 ? 0.23 : -0.23 }; });
  },
  // A block at one side, every row as wide as the others, so short pieces get big. The form goes to the other side.
  poster({ long, high, aspect, side }) {
    if (aspect < 1.2 || long.length < 2) return null;
    const tall = long.map((l, k) => high[k] / l * 1.06), W = Math.min(0.5 * aspect, 0.88 / tall.reduce((a, v) => a + v, 0), 0.4 / Math.max(...tall)), x = side > 0 ? -0.46 * aspect : 0.46 * aspect - W;
    let y = tall.reduce((a, v) => a + v, 0) * W / 2;
    return long.map((l, k) => { y -= tall[k] * W; return { u: W / l, x, y: y + tall[k] * W / 2 }; });
  },
  // Bent around the form: the first half of the line over it, the second half under it.
  arc({ long, high, aspect, cap, side }) {
    if (aspect < 1.2) return null;
    const n = long.length, half = Math.ceil(n / 2), rows = n > 1 ? [[0, half], [half, n]] : [[0, 1]];
    return rows.flatMap(([a, b], r) => {
      const sum = long.slice(a, b).reduce((x, v) => x + v, 0) + (b - a - 1) * 0.7, u = Math.min(cap, 1.5 / sum, 0.22 / Math.max(...high.slice(a, b))), up = n > 1 ? (r ? -1 : 1) : side;
      let x = -sum * u / 2;
      return long.slice(a, b).map((l, k) => { const at = x; x += (l + 0.7) * u; return { u, x: at, y: up * (0.47 - u * Math.max(...high.slice(a, b)) / 2), bend: up }; });
    });
  },
  // Sung alone and softly: one small line under the form, always the same size and in the same place. What does not fit goes under it.
  low({ long, aspect }) {
    for (let u = aspect > 1 ? 0.08 : 0.065; ; u *= 0.9) {
      const rows = [[]], wide = r => r.reduce((a, k) => a + long[k] + 0.6, -0.6) * u;
      long.forEach((_, k) => { if (rows.at(-1).length && wide([...rows.at(-1), k]) > 0.88 * aspect) rows.push([]); rows.at(-1).push(k); });
      if (u > 0.02 && (rows.length > (aspect > 1 ? 2 : 3) || rows.some(r => wide(r) > 0.88 * aspect))) continue;
      return rows.flatMap((r, n) => r.map((_, i) => ({ u, x: -wide(r) / 2 + (i ? wide(r.slice(0, i)) + 0.6 * u : 0), y: -0.36 - n * u * 1.15 })));
    }
  },
  // The same step for each time it is said: from the left, from the right, down the page, or each in a column of its own, read from the right.
  count({ long, deep, aspect, cap, way, can }) {
    if (way === 3 && can && aspect > 1) {
      const n = deep.length, u = Math.min(cap, 0.13, 0.88 / Math.max(...deep), 0.92 * aspect / (n * 1.35)), step = Math.min(u * 1.8, n > 1 ? (0.92 * aspect - u) / (n - 1) : 0);
      return deep.map((_, k) => ({ u, tall: true, x: 0.46 * aspect - u / 2 - k * step, y: 0.44 }));
    }
    const n = long.length, l = long[0], W = 0.92 * aspect, u = Math.min(cap, W / (n * (l + 0.35)), way === 2 || aspect < 1 ? 0.9 / n / 1.1 : 1), step = n > 1 ? (W - l * u) / (n - 1) : 0;
    return long.map((_, k) => ({ u, x: (way === 1 ? W / 2 - l * u : -W / 2) + k * Math.min(step, aspect > 1 && way < 2 ? l * u * 1.6 : step) * (way === 1 ? -1 : 1), y: way === 2 || aspect < 1 ? 0.45 - u / 2 - k * (0.9 - u) / Math.max(1, n - 1) : 0.3 }));
  },
};
/** The box each part of a look takes, as [left, right, bottom, top]. */
const boxes = ({ at, more, wide, size, middle, high }, of) => of.reduce((a, k, i) => { const x = middle[0] + at[i][0] * size, y = middle[1] + at[i][1] * size, w = wide[i] * more[i] * size / 2, h = more[i] * size * (high?.[i] ?? 1) / 2, b = a[k] ??= [Infinity, -Infinity, Infinity, -Infinity]; a[k] = [Math.min(b[0], x - w), Math.max(b[1], x + w), Math.min(b[2], y - h), Math.max(b[3], y + h)]; return a; }, []);
const touch = (a, b) => a[0] < b[1] + 0.02 && b[0] < a[1] + 0.02 && a[2] < b[3] + 0.02 && b[2] < a[3] + 0.02;
/** One layout for a whole group: every part has its place from the start. `seed` is the way of this part of the song, `round` how many choruses came before, `taken` the boxes that are still in use. */
function lay({ parts, whole, of, list, quiet }, aspect, { seed, round, taken, slot }) {
  const c = [...whole.text], { chorus, part, key } = whole, latin = x => /[\p{Script=Latin}0-9\s\p{P}]/u.test(x) && x.charCodeAt(0) < 0x2000, line = hash(whole.text), face = quiet || (seed >>> 7) % 3 === 0 ? SERIF : FONT;
  let roll = line;
  const span = (a, b) => a + (roll = roll * 1664525 + 1013904223 >>> 0) / 2 ** 32 * (b - a);
  pen.font = face;
  const width = c.map(x => latin(x) ? Math.min(1, pen.measureText(x).width / CELL / 0.92) : 1), mixed = parts.map(p => /\p{Script=Han}/u.test(p.text) && /[ぁ-んァ-ン]/.test(p.text));
  // The word that says most is about twice as big as the rest, and kanji are bigger than the kana between them.
  const sizes = strong => c.map((x, i) => quiet ? 1 : !list && key?.[i] ? strong : mixed[of[i]] && /[ぁ-んァ-ン]/.test(x) ? 0.76 : 1);
  const tries = (names, strong, side) => names.map(name => {
    const m = sizes(strong), sum = f => parts.map((_, k) => c.reduce((a, _, i) => of[i] === k ? a + f(i) : a, 0)), high = parts.map((_, k) => Math.max(...m.filter((_, i) => of[i] === k)));
    const put = WAYS[name]({ long: sum(i => width[i] * m[i]), deep: sum(i => m[i]), high, aspect, side, way: list?.way, can: parts.every(p => down(p.text)), cap: list ? 0.2 : chorus || whole.lead ? 0.34 : 0.26 });
    if (!put) return null;
    const run = parts.map(() => 0), tall = !!put[0].tall, at = c.map((_, i) => { const q = put[of[i]], s = m[i] * q.u, along = tall ? s : s * width[i], mid = run[of[i]] + along / 2; run[of[i]] += along; const X = q.x + mid, Y = q.y - (high[of[i]] - m[i]) * q.u * 0.4; return tall ? [q.x, q.y - mid] : q.bend ? [Math.sin(X), Y - q.bend * (1 - Math.cos(X)), -X * q.bend] : [X, Y]; });
    const size = Math.max(...put.map(q => q.u)), look = { tall, at, size, more: c.map((_, i) => m[i] * put[of[i]].u / size), name }, all = boxes({ ...look, at: at.map(q => q.slice(0, 2).map(v => v / size)), middle: [0, 0], wide: width }, of);
    return { ...look, all, least: Math.min(...put.map((q, k) => q.u * Math.min(...m.filter((_, i) => of[i] === k)))), free: !taken.some(b => touch(b, all[0])) };
  }).filter(Boolean);
  const mirror = part?.dir ?? 1, turned = (names, by) => names.map((_, k) => names[(k + by) % names.length]);
  // Parts have two ways in turn, other ones after eight lines, and change sides with every line. A chorus has one way for each of its lines. Right before it: top, then bottom.
  const names = list ? ['count'] : quiet ? ['low'] : whole.lead ? ['ends', 'columns', 'sides'] : turned(['ends', 'poster', 'columns', 'arc', 'sides'], (seed >>> 3) + (chorus ? line >>> 5 : whole.line % 2 + Math.floor(whole.line / 8)));
  const all = quiet || list ? tries(names, 1, 1) : [mirror, -mirror].flatMap(side => [1.9, 1.35].flatMap(strong => tries(names, strong, side))), fits = all.filter(l => l.least >= 0.1);
  const look = (quiet || list ? fits[0] : fits.filter(l => l.free).sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name))[0] ?? fits[0]) ?? all.reduce((a, l) => l.least > a.least ? l : a), { tall, size, more } = look;
  // The same layout when a chorus is back, with one new thing: outlines, then boxes, on every second piece.
  const extra = chorus ? round % 3 : (seed >>> 5) % 4, odd = of.map(k => k % 2 === 1), tile = list && (seed >>> 9) % 2 ? c.map(() => true) : !quiet && !list && extra === 2 && parts.length > 1 ? odd : null, hollow = !quiet && !list && extra === 1 && parts.length > 1 ? odd : null;
  ink(c, slot, { tall, tile, hollow, band: false, size, more, halo: quiet });
  const edges = [0, 1].map(d => [Math.min(...look.all.map(b => b[d * 2])), Math.max(...look.all.map(b => b[d * 2 + 1]))]), middle = edges.map(([a, b]) => (a + b) / 2);
  const shown = key?.map((k, i) => k && !tile?.[i] && !hollow?.[i]), starts = parts.map((_, k) => of.indexOf(k));
  return { aspect, face, loose: null, tile, hollow, copies: null, band: false, slant: face === FONT && !tile && !quiet && look.name !== 'arc' && (seed >>> 11) % 3 === 0 ? 0.22 : 0, tilt: 0, turned: look.name === 'arc' ? look.at.map(q => q[2]) : null, leaves: (seed >>> 13) % 3, moves: (seed >>> 15) % 3, high: null, bits: !quiet && !list && look.name !== 'arc' && shown?.some(Boolean) ? build(c, shown, part, face, span) : [], size, middle, tall, wide: width, more, at: look.at.map(q => [0, 1].map(d => (q[d] - middle[d]) / size)), first: parts.flatMap((p, k) => firsts(p.text).map(i => i + starts[k])), board: look.name };
}
/**
 * Fills `data` for this moment. `phrases` come from lines.js, `t` is where the song is in seconds or null, `hit` how hard a drum
 * lands right now, `held` how long the singer has been on one note, both 0 to 1, `sung` whether anyone sings, `force` how hard they push, 0 to 1. `split`: what parts.js heard in
 * the whole song, if it was taken apart. Returns { on, at, key, word, chorus }, `at` being the middle of the words in page heights `key` that of the word that matters, and `around`: they stand at the edges with the middle free.
 */
export function show(phrases, t, dt, { hit = 0, held = 0, sung = false, power = 1, force = 0.6, split = null, opens = false }, aspect, calm) {
  const p = t === null ? undefined : phrases.findLast(p => p.at - 0.03 <= t && t < p.out);
  data.fill(0);
  lean.fill(0);
  nudge = Math.max(calm ? 0 : hit, nudge * Math.exp(-dt * 14));
  if (t !== null && (hit > 0.3 && t - hitAt > 0.25 || t < hitAt)) hitAt = t;
  if (t === null || t < cards.at(-1)?.p.at - 0.1) cards = [];
  let top = cards.at(-1);
  if (p?.line !== undefined) top = together(phrases, p, t, aspect, power, split, opens);
  else if (p) {
    // The plan gets better while the song plays, and the same phrase may move a little. It keeps its place.
    if (top?.p.text === p.text && Math.abs(top.p.at - p.at) <= 0.6) top.p = p;
    else {
      const next = phrases[phrases.indexOf(p) + 1], fast = (a, b) => b && b.at - a.at < FAST && b.at - a.out < 0.1, stays = !!top?.look.pair && fast(top.p, p);
      const slot = stays ? 1 - top.slot : 0, down = p => /^[^\p{Script=Latin}0-9]{1,5}$/u.test(p.text);
      // Lines that are up together all go the same way, or they are hard to read. Down only if every one until the next slow line can.
      let pair = sounds(p.text).all ? null : stays ? top.look.tall && down(p) ? 'down' : 'across' : null;
      if (!stays && fast(p, next) && !sounds(p.text).all) {
        const run = [p];
        for (let i = phrases.indexOf(p); fast(phrases[i], phrases[i + 1]); i++) run.push(phrases[i + 1]);
        pair = aspect > 1 && run.every(down) && hash(run.map(p => p.text).join('')) % 5 < 3 ? 'down' : 'across';
      }
      if (stays) top.end = top.p.out + STAY;
      cards = [...(stays ? [top] : []), top = { p, slot, feel: [], gone: [], look: place(p, aspect, power, pair, stays ? top.look : null, slot) }];
      log.push({ word: p.text, late: +(t - p.at).toFixed(3) });
    }
    top.end = p.out;
  }
  // The last word is still being sung: it stays until the singer lets go. Not for ever, as a guitar may pass for a singer.
  if (top && sung && t < Math.max(top.end, top.p.out) + 0.05) top.end = Math.max(top.end, Math.min(t + 0.15, top.p.out + HOLD));
  cards = cards.filter(c => t < c.end);
  for (const c of cards) draw(c, t, c === top ? held : 0, force, calm);
  const marked = top?.p.key?.flatMap((k, i) => k ? [i] : []) ?? [], spot = d => top.look.middle[d] + marked.reduce((a, i) => a + top.look.at[i][d], 0) / marked.length * top.look.size;
  return { on: cards.length > 0, at: [0, 1].map(d => cards.reduce((a, c) => a + c.look.middle[d], 0) / (cards.length || 1)), key: marked.length ? [spot(0), spot(1)] : null, around: !!top?.g && !top.g.quiet && !!top.look.board && top.look.board !== 'poster' && top.g.parts.length > 1, word: cards.at(-1)?.p.text ?? '', chorus: !!cards.at(-1)?.p.chorus };
}
/** The card for the group that is sung at `t`, a new one if it just began. */
function together(phrases, p, t, aspect, power, split, opens) {
  const top = cards.at(-1);
  // shortcut: only a song that was taken apart has small lines, as the mix cannot tell a soft voice from a loud one. Judge it live if YouTube needs them.
  if (groups.get(phrases)?.split !== split) groups.set(phrases, { split, list: grouped(phrases, split ? lonely(phrases, split.heard) : new Set()) });
  const { list } = groups.get(phrases);
  let g = list.findLast(g => g.parts[0].at - 0.03 <= t) ?? list[0];
  // The word that lands just as the picture is let go fills the page, and what its line had up is gone. shortcut: a plan that gets better in that very second undoes it. Keep the time of it if that shows.
  const k = g.parts.indexOf(p);
  if (opens && k >= 0 && !g.giant && !g.quiet && !g.sound && !g.list && p.key && p.out - p.at > 0.35 && t - p.at < 0.4) {
    const some = (from, to, more) => to > from ? [joined({ ...g, ...more, parts: g.parts.slice(from, to) })] : [], now = some(k, k + 1, { giant: 'key', opens: true, clears: true });
    list.splice(list.indexOf(g), 1, ...some(0, k), ...now, ...some(k + 1, g.parts.length));
    [g] = now;
  }
  // The plan may move a little while the song plays. What is up keeps its place.
  if (top?.g && top.p.text === g.whole.text && Math.abs(top.p.at - g.whole.at) <= 0.6) { top.p = g.whole; top.end = g.whole.out; return top; }
  let round = 0;
  for (let i = 1; i < phrases.length && phrases[i - 1].at < g.whole.at; i++) if (phrases[i - 1].chorus && !phrases[i].chorus) round++;
  // Every verse shows words the same way, every chorus does, and what comes after the second chorus is something else.
  const { whole, parts } = g, kind = whole.chorus ? 1 : round > 1 ? 2 : 0, own = hash(phrases.find(q => q.line !== undefined).text + 'vcb'[kind]), slot = top ? 1 - top.slot : 0;
  // The old words leave while the new ones are written, and what came too fast to read stays longer, each part until its place is needed. Sounds leave in their own way, and small lines make way for the next one at the same spot.
  const stays = top && !g.clears && !g.quiet && !top.look.loose && !top.look.copies && !top.look.band && parts[0].at - top.p.out < 0.1, fast = stays && parts[0].at - (top.g?.parts.at(-1).at ?? top.p.at) < FAST, linger = fast ? STAY : 0.2, taken = fast ? boxes(top.look, top.of ?? [...top.p.text].map(() => 0)).slice(-1) : [];
  const alone = g.giant || g.sound, look = alone ? place({ ...whole, key: g.giant === 'list' ? [...whole.text].map(() => true) : g.giant ? whole.key : null, solid: g.opens, run: g.giant ? [whole.text] : whole.run, part: whole.part && { ...whole.part, seed: own } }, aspect, power, null, null, slot) : lay(g, aspect, { seed: own, round, taken, slot });
  if (stays) {
    const mine = boxes(look, g.of), copied = !!look.copies, theirs = boxes(top.look, top.of ?? [...top.p.text].map(() => 0));
    top.till = theirs.map(b => Math.min(top.p.out + linger, ...(copied ? [parts[0].at] : mine.map((m, k) => touch(b, m) ? parts[k].at - 0.03 : Infinity))));
    top.end = top.p.out + linger;
  }
  log.push({ word: whole.text, late: +(t - whole.at).toFixed(3), board: look.board });
  const card = { g, p: whole, of: g.of, slot, feel: [], gone: [], look, end: whole.out, began: t };
  cards = [...(stays ? [top] : []), card];
  return card;
}
/** When jumping sound `k` leaves, for a phrase that ends at `end`. `loose`: which sound each character belongs to. */
export function leaves(loose, times, k, end) {
  const many = loose.at(-1);
  return end - (many - k) * (many ? Math.min(APART, (times[loose.indexOf(many)] - times[0]) / many) : 0);
}
function draw(card, t, held, force, calm) {
  const { p, look, slot, end, feel, gone, g, of, till } = card;
  // A small line is just there, and neither drums nor the voice move it.
  if (g?.quiet) { calm = true; held = 0; force = 0.6; }
  const { aspect, loose, tile, hollow, copies, band, slant, tilt, turned, high, bits, size, middle, tall, wide, more, at, first } = look, { move = 0, dir = 1 } = p.part ?? {}, last = p.times.length - 1, grow = g?.quiet ? 1 : 1 + nudge * 0.07, box = slot * MOST * 2;
  p.times.forEach((when, i) => {
    const since = t - p.times[first[i]] + 0.03, age = t - when + 0.03;
    if (since < 0) return;
    // One that has left stays away, also when the end moves on because the last one is held.
    // Lines go the way they came, first letter first.
    const until = loose ? leaves(loose, p.times, loose[i], end) : Math.min(end, till?.[of ? of[i] : 0] ?? end) - (look.board && last && !calm ? 0.07 * (1 - i / last) : 0), quick = Math.min(1, (until - t) / (calm ? 0.15 : 0.06)), long = Math.max(0.06, Math.min(0.24, (until - p.times[last]) * 0.4));
    // Some parts let their letters fall, others blow them out of the page. Both are over before the next words need the place.
    const away = look.leaves && !calm && !g?.quiet && quick > 0 ? Math.max(0, 1 - (until - t) / long) ** 2 : 0, leave = look.leaves && !calm && !g?.quiet ? Math.min(1, Math.ceil(quick)) : quick, falls = look.leaves === 1, side = i % 2 ? 1 : -1;
    if (leave <= 0 && !loose) return;
    if (loose && (gone[loose[i]] ||= leave <= 0)) return;
    // Each one is as big as it was sung, and stays so. The page needs a moment to hear how hard that is.
    if (since < 0.2 || feel[i] === undefined) feel[i] = force;
    const shout = Math.max(0, Math.min(1, (feel[i] - 0.78) / 0.17)), soft = Math.max(0, Math.min(1, (0.52 - feel[i]) / 0.25)), s = size * grow * more[i] * (1 + shout * 0.08 - soft * 0.2) * (falls ? 1 : 1 + away);
    // Screamed ones slam in and shake, soft ones ease in.
    const come = calm ? 0 : Math.exp(-since * 20), pop = 1 + (calm ? 0 : ((move ? 0.1 : 0.3) + shout * 0.6) * (1 - soft) * Math.exp(-since * (28 - shout * 12)) - soft * 0.45 * Math.exp(-since * 9)), shake = calm ? 0 : shout * size * 0.06 * Math.exp(-since * 7), tick = Math.floor(t * 30) + first[i] * 7;
    // A held note pulls its character out along the line, into the room of the next one, and lets go when that is sung.
    // Not if the next one is there already.
    const room = loose || high ? 0 : Math.max(0, tall ? (0.48 + middle[1] + at[i][1] * size) / s - 0.5 : (0.48 * aspect - middle[0] - at[i][0] * size) / (wide[i] * s) - 0.5);
    const next = first[i + 1] === i + 1 ? p.times[i + 1] : 0, pull = Math.min(room, i === last ? (age > 0.35 ? held * 0.7 : 0) : t < next && next - when > 0.45 && !g?.quiet ? Math.max(0, Math.min(0.7, (age - 0.25) * 1.1)) : 0), w = wide[i] * s * pop * (tall ? 1 : 1 + pull) * (move === 3 ? 1 - come * 0.9 : move === 6 ? 1 + come * 0.8 : 1) * (move === 4 ? 1 + come * 1.5 : 1), h = (move === 4 ? 1 + come * 1.5 : move === 6 ? 1 - come * 0.9 : 1) * s * (high?.[i] ?? 1) * pop * (tall ? 1 + pull : 1) * leave;
    // Each part of the song has its own way in: from the side, from above or below, or opening up.
    // Or landing from close up, spreading out from the middle, standing up from flat, or tumbling in.
    const roll = calm ? 0 : Math.exp(-since * 11), angle = tilt + (turned ? turned[i] + (calm || look.board ? 0 : Math.sin(t * 2.2 + i * 1.7) * 0.04) : 0) + (move === 7 ? roll * 1.3 * dir : 0) + away * side * (falls ? 0.9 : 0.4);
    // A drum makes lines grow and hop, but not over the edge of the page.
    const off = look.board && leave < 1 && !calm ? (1 - leave) * s * dir * 0.6 : 0, drift = look.board && !g.quiet && !calm && look.moves === 0 ? 1 + Math.min(4, t - p.at) * 0.012 : 1, slide = look.board && !g.quiet && !calm && look.moves === 1 ? (of[i] % 2 ? -1 : 1) * dir * (Math.min(4, t - p.at) - 2) * 0.014 : 0, hop = look.board && !g.quiet && !calm && look.moves === 2 ? Math.max(0, Math.sin(Math.max(0, Math.min(1, (t - hitAt - i * 0.025) / 0.18)) * Math.PI)) * s * 0.14 * ((tall ? middle[0] + at[of.indexOf(of[i])][0] * size : middle[1] + at[of.indexOf(of[i])][1] * size) > 0.1 ? -1 : 1) : 0, shift = s * come * dir, open = move === 5 && !loose ? 1 - come : 1, inside = (v, far) => look.board && come < 0.05 && !away && leave === 1 ? Math.max(-far, Math.min(far, v)) : v, x = inside(middle[0] * drift - (move === 1 ? shift + off : 0) + Math.sin(tick * 12.9) * shake + at[i][0] * size * grow * drift * open + (tall ? hop : slide) + (falls ? 0 : away * (middle[0] + at[i][0] * size) * 1.6) + (tall ? 0 : pull * wide[i] * s / 2), aspect / 2 - w / 2), y = inside(middle[1] * drift - (move === 2 ? shift + off : 0) + (move === 7 ? roll * s * 0.4 : 0) + Math.sin(tick * 78.2) * shake + at[i][1] * size * grow * drift + (tall ? slide : hop) + away * (falls ? -1.1 : (middle[1] + at[i][1] * size) * 1.6) - (tall ? pull * s / 2 : 0), 0.5 - h / 2), half = Math.min(1, wide[i]) / 2 * 0.98, u = i + 0.5, deep = size * (p.chorus ? 0.1 : 0.045) * (high ? 0.45 : 1);
    // Built from its pieces, which fly in and then make way for the whole character.
    if (!calm && since < BUILD + 0.08 && bits.some(b => b.i === i)) {
      const [cx, cy] = [middle[0] + at[i][0] * size * grow, middle[1] + at[i][1] * size * grow], W = wide[i] * s, H = s * (high?.[i] ?? 1);
      bits.forEach((b, j) => {
        if (b.i !== i || since < b.late) return;
        const far = 2 ** (-10 * (since - b.late) / BUILD), bx = cx + b.x * H * far, by = cy + b.y * H * far;
        data.set([bx + deep, by - deep * leave, W, H * leave, (j + 0.5 - half) / MOST, (j + 0.5 + half) / MOST, 0.5, 2], (MOST * 4 + j) * 8);
        data.set([bx, by, W, H * leave, (j + 0.5 - half) / MOST, (j + 0.5 + half) / MOST, 1, 2], (MOST * 5 + j) * 8);
      });
      return;
    }
    // Boxes, outlines and small lines have no shadow.
    const put = (x, y, w, h, back, front, tone = 1) => {
      if (!tile?.[i] && !hollow?.[i] && !g?.quiet && tone === 1) data.set([x + deep, y - deep * leave, w, h, (u - half) / MOST, (u + half) / MOST, 0.5, slot], back * 8);
      data.set([x, y, w, h, (u - half) / MOST, (u + half) / MOST, tone, slot], front * 8);
      for (const k of [back, front]) lean.set([angle, slant], k * 2);
    };
    // The band is the edge of its first box, drawn out to both ends of the page.
    if (band && !i) data.set([0, middle[1], aspect * 1.1 * (calm ? 1 : 1 - Math.exp(-since * 14)), size * 1.15 * leave, (u - half + 0.01) / MOST, (u - half + 0.03) / MOST, 1, slot], box * 8);
    put(x, y, w, h, box + i, box + MOST + i);
    // The rest of its diagonal in the grid, shooting out from it.
    copies?.forEach((o, n) => { if (o.i !== i || since < o.late) return;
      // Thrown at the page far too big, then small in its place. Rows of a stack slide past each other.
      const big = o.burst && !calm ? 1 + 2.5 * Math.exp(-(since - o.late) * 13) : 1;
      put(middle[0] + o.at[0] * size * grow + (o.slide && !calm ? o.slide * size * (0.3 - Math.min(1.2, since) * 0.25) : 0), middle[1] + o.at[1] * size * grow, w * big, h * big, MOST * 6 + n, MOST * 9 + n, o.tone);
    });
  });
}

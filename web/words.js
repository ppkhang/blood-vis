// Lyrics as type. The song was read ahead, so every character is there in its place the moment it is sung, a short English word or a しょ all at once, stays while the
// phrase is sung, and is cut off when it is over. Drums only nudge it: it has to be readable.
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
/** What is on screen, newest last: { p: the phrase, look: from place(), slot: its row in the sheet, end: when it goes }. */
let cards = [], nudge = 0;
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
function place({ text, chorus, big, fold = 0, run = [text], nth = 0, lead = false, key = null, across = false, part = null }, aspect, power, pair, by, slot) {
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
    if (look === 0) hollow = c.map((_, i) => fill ? key[i] : !two || i >= turn);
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
      for (size = 0.36 * cap * loud; land.length < many && size > 0.03; size *= 0.9) {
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
  pen.clearRect(0, slot * CELL, sheet.width, CELL);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  let before = 0;
  const at = c.map((x, i) => {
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
    pen.fillText(x, 0, 0);
    if (hollow?.[i]) { pen.lineWidth = Math.max(5, Math.min(10, CELL * 0.015 / (size * more[i]))); pen.lineJoin = 'round'; pen.strokeText(x, 0, 0); }
    pen.restore();
    if (i === turn) before = 0;
    const mid = before + wide[i] / 2 - rows[i < turn ? 0 : 1] / 2;
    before += wide[i];
    return tall ? [0, -mid] : [mid, turn === c.length ? 0 : i < turn ? 0.53 : -0.53];
  });
  version++;
  // The pieces of a key word, in the third row: which character each belongs to, and where it comes from.
  const bits = [];
  if (high && !hollow && !copies) {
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
  }
  // For each character, the number of the one it comes in with.
  const first = c.map((_, i) => i);
  for (const w of short(text)) first.fill(w.from, w.from, w.from + w.n);
  c.forEach((x, i) => { if (i && joins(x)) first[i] = first[i - 1]; });
  return { aspect, loose, tile, hollow, copies, band, slant, tilt, turned, high, bits, size, middle, tall, wide: wide.map((w, i) => w / more[i]), more, at: spots ?? at, first, pair, row, left: middle[0] - half, right: middle[0] + half };
}
/**
 * Fills `data` for this moment. `phrases` come from lines.js, `t` is where the song is in seconds or null, `hit` how hard a drum
 * lands right now, `held` how long the singer has been on one note, both 0 to 1, `sung` whether anyone sings, `force` how hard they push, 0 to 1. Returns { on, at, word, chorus }, `at` being the middle of the words in page heights.
 */
export function show(phrases, t, dt, { hit = 0, held = 0, sung = false, power = 1, force = 0.6 }, aspect, calm) {
  const p = t === null ? undefined : phrases.findLast(p => p.at - 0.03 <= t && t < p.out);
  data.fill(0);
  lean.fill(0);
  nudge = Math.max(calm ? 0 : hit, nudge * Math.exp(-dt * 14));
  if (t === null || t < cards.at(-1)?.p.at - 0.1) cards = [];
  let top = cards.at(-1);
  if (p) {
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
  return { on: cards.length > 0, at: [0, 1].map(d => cards.reduce((a, c) => a + c.look.middle[d], 0) / (cards.length || 1)), word: cards.at(-1)?.p.text ?? '', chorus: !!cards.at(-1)?.p.chorus };
}
/** When jumping sound `k` leaves, for a phrase that ends at `end`. `loose`: which sound each character belongs to. */
export function leaves(loose, times, k, end) {
  const many = loose.at(-1);
  return end - (many - k) * (many ? Math.min(APART, (times[loose.indexOf(many)] - times[0]) / many) : 0);
}
function draw({ p, look, slot, end, feel, gone }, t, held, force, calm) {
  const { aspect, loose, tile, hollow, copies, band, slant, tilt, turned, high, bits, size, middle, tall, wide, more, at, first } = look, { move = 0, dir = 1 } = p.part ?? {}, last = p.times.length - 1, grow = 1 + nudge * 0.07, box = slot * MOST * 2;
  p.times.forEach((when, i) => {
    const since = t - p.times[first[i]] + 0.03, age = t - when + 0.03;
    if (since < 0) return;
    // One that has left stays away, also when the end moves on because the last one is held.
    const until = loose ? leaves(loose, p.times, loose[i], end) : end, leave = Math.min(1, (until - t) / (calm ? 0.15 : 0.06));
    if (loose && (gone[loose[i]] ||= leave <= 0)) return;
    // Each one is as big as it was sung, and stays so. The page needs a moment to hear how hard that is.
    if (since < 0.2 || feel[i] === undefined) feel[i] = force;
    const shout = Math.max(0, Math.min(1, (feel[i] - 0.78) / 0.17)), soft = Math.max(0, Math.min(1, (0.52 - feel[i]) / 0.25)), s = size * grow * more[i] * (1 + shout * 0.08 - soft * 0.2);
    // Screamed ones slam in and shake, soft ones ease in.
    const come = calm ? 0 : Math.exp(-since * 20), pop = 1 + (calm ? 0 : ((move ? 0.1 : 0.3) + shout * 0.6) * (1 - soft) * Math.exp(-since * (28 - shout * 12)) - soft * 0.45 * Math.exp(-since * 9)), shake = calm ? 0 : shout * size * 0.06 * Math.exp(-since * 7), tick = Math.floor(t * 30) + first[i] * 7;
    // A held note pulls its character out along the line, into the room of the next one, and lets go when that is sung.
    // Not if the next one is there already.
    const room = loose || high ? 0 : Math.max(0, tall ? (0.48 + middle[1] + at[i][1] * size) / s - 0.5 : (0.48 * aspect - middle[0] - at[i][0] * size) / (wide[i] * s) - 0.5);
    const next = first[i + 1] === i + 1 ? p.times[i + 1] : 0, pull = Math.min(room, i === last ? (age > 0.35 ? held * 0.7 : 0) : t < next && next - when > 0.45 ? Math.max(0, Math.min(0.7, (age - 0.25) * 1.1)) : 0), w = wide[i] * s * pop * (tall ? 1 : 1 + pull) * (move === 3 ? 1 - come * 0.9 : move === 6 ? 1 + come * 0.8 : 1) * (move === 4 ? 1 + come * 1.5 : 1), h = (move === 4 ? 1 + come * 1.5 : move === 6 ? 1 - come * 0.9 : 1) * s * (high?.[i] ?? 1) * pop * (tall ? 1 + pull : 1) * leave;
    // Each part of the song has its own way in: from the side, from above or below, or opening up.
    // Or landing from close up, spreading out from the middle, standing up from flat, or tumbling in.
    const roll = calm ? 0 : Math.exp(-since * 11), angle = tilt + (turned ? turned[i] + (calm ? 0 : Math.sin(t * 2.2 + i * 1.7) * 0.04) : 0) + (move === 7 ? roll * 1.3 * dir : 0);
    const mine = s * come * dir, open = move === 5 && !loose ? 1 - come : 1, x = middle[0] - (move === 1 ? mine : 0) + Math.sin(tick * 12.9) * shake + at[i][0] * size * grow * open + (tall ? 0 : pull * wide[i] * s / 2), y = middle[1] - (move === 2 ? mine : 0) + (move === 7 ? roll * s * 0.4 : 0) + Math.sin(tick * 78.2) * shake + at[i][1] * size * grow - (tall ? pull * s / 2 : 0), half = Math.min(1, wide[i]) / 2 * 0.98, u = i + 0.5, deep = size * (p.chorus ? 0.1 : 0.045) * (high ? 0.45 : 1);
    // Built from its pieces, which fly in and then make way for the whole character.
    if (!calm && since < BUILD + 0.08 && bits.some(b => b.i === i)) {
      const [cx, cy] = [middle[0] + at[i][0] * size * grow, middle[1] + at[i][1] * size * grow], W = wide[i] * s, H = s * high[i];
      bits.forEach((b, j) => {
        if (b.i !== i || since < b.late) return;
        const far = 2 ** (-10 * (since - b.late) / BUILD), bx = cx + b.x * H * far, by = cy + b.y * H * far;
        data.set([bx + deep, by - deep * leave, W, H * leave, (j + 0.5 - half) / MOST, (j + 0.5 + half) / MOST, 0.5, 2], (MOST * 4 + j) * 8);
        data.set([bx, by, W, H * leave, (j + 0.5 - half) / MOST, (j + 0.5 + half) / MOST, 1, 2], (MOST * 5 + j) * 8);
      });
      return;
    }
    // Boxes and outlines have no shadow.
    const put = (x, y, w, h, back, front, tone = 1) => {
      if (!tile?.[i] && !hollow?.[i] && tone === 1) data.set([x + deep, y - deep * leave, w, h, (u - half) / MOST, (u + half) / MOST, 0.5, slot], back * 8);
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

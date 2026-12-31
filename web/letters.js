// Hand-cut katakana. Each letter is a list of strokes in a 100 by 100 box; a stroke is
// [width, x, y, x, y, ...]. Corners are square and ends are cut flat, like a blade through paper.
const W = 21;
const BASE = {
  'ト': [[W + 2, 36, 0, 36, 100], [W, 36, 36, 88, 62]],
  'ン': [[W, 4, 16, 38, 34], [W, 6, 88, 44, 84, 92, 24]],
  'ハ': [[W, 36, 12, 30, 48, 4, 94], [W, 60, 8, 96, 94]],
  'キ': [[W - 3, 6, 34, 90, 24], [W - 3, 2, 66, 98, 54], [W, 42, 0, 60, 100]],
  'コ': [[W, 6, 20, 88, 20, 88, 94.5], [W, 4, 84, 98, 84]],
  'サ': [[W - 2, 0, 34, 100, 34], [W - 2, 28, 6, 28, 66], [W - 1, 72, 4, 72, 60, 34, 96]],
  'タ': [[W - 2, 40, 0, 6, 54], [W - 2, 32, 22, 88, 22, 64, 70, 22, 98], [W - 5, 34, 44, 66, 66]],
  'ス': [[W, 10, 16, 80, 16, 58, 56, 6, 94], [W, 54, 54, 96, 94]],
  'カ': [[W, 2, 32, 86, 32, 82, 90, 56, 90], [W, 44, 2, 40, 52, 6, 96]],
  'ク': [[W - 1, 38, 0, 6, 50], [W, 30, 20, 88, 20, 68, 68, 20, 98]],
  'ッ': [[W - 5, 18, 46, 28, 66], [W - 5, 44, 40, 54, 60], [W - 3, 86, 42, 76, 74, 38, 98]],
  'ー': [[W + 3, 4, 50, 96, 50]],
};
const VOICED = { 'ド': 'ト', 'バ': 'ハ', 'ギ': 'キ', 'ゴ': 'コ', 'ザ': 'サ', 'ダ': 'タ', 'ズ': 'ス', 'ガ': 'カ', 'グ': 'ク' };
const MARKS = [[10, 80, -10, 87, 10], [10, 98, -14, 105, 6]];
const strokes = ch => BASE[ch] ?? [...BASE[VOICED[ch]], ...MARKS];

const cache = {};
/** The letter as one Path2D of solid quads, so it can be filled or outlined as a single shape. */
export function letter(ch) {
  if (cache[ch]) return cache[ch];
  const path = new Path2D();
  for (const [w, ...p] of strokes(ch)) {
    const n = p.length / 2, side = [[], []];
    for (let i = 0; i < n; i++) {
      const dir = (a, b) => { const x = p[b * 2] - p[a * 2], y = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(x, y); return [x / l, y / l]; };
      const a = i ? dir(i - 1, i) : dir(0, 1), b = i < n - 1 ? dir(i, i + 1) : a;
      // The miter: the normal of the corner's bisector, stretched so both edges keep their width.
      const nx = -(a[1] + b[1]), ny = a[0] + b[0], l = Math.hypot(nx, ny);
      const k = w / 2 / Math.max(0.35, (nx * -a[1] + ny * a[0]) / l);
      side[0].push([p[i * 2] + nx / l * k, p[i * 2 + 1] + ny / l * k]);
      side[1].unshift([p[i * 2] - nx / l * k, p[i * 2 + 1] - ny / l * k]);
    }
    [...side[0], ...side[1]].forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
    path.closePath();
  }
  return cache[ch] = path;
}

/** Draws `word` centred on (x, y), `size` tall per letter, slanted. `layers` is [colour, outline width][], back to front. */
export function drawWord(g, word, x, y, size, angle, layers, vertical = false) {
  const step = 112, half = (word.length - 1) * step / 2;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.transform(size / 100, 0, -0.22 * size / 100, size / 100, 0, 0);
  g.lineJoin = 'miter';
  g.miterLimit = 3;
  for (const [colour, width, dx = 0, dy = 0] of layers) {
    g.fillStyle = g.strokeStyle = colour;
    g.lineWidth = width;
    [...word].forEach((ch, i) => {
      g.save();
      const at = i * step - half, small = 'ッ'.includes(ch) ? 0.85 : 1;
      g.translate((vertical ? 0 : at) + dx, (vertical ? at : 0) + dy);
      g.scale(small, small);
      g.translate(-50, -50);
      if (width) g.stroke(letter(ch));
      g.fill(letter(ch));
      g.restore();
    });
  }
  g.restore();
}

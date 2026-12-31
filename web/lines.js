// Which phrases to show and when. Two sources: what the speech model heard in the file (right moment, sometimes wrong words)
// and lyrics looked up by title (right words, timed for another recording). Lyrics only count once they match what was heard.
import { wordsIn, repeatIn } from './words.js';

const plain = c => c.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, x => String.fromCharCode(x.charCodeAt(0) - 96)).replace(/[^\p{L}\p{N}ー]/gu, '');
// What is worth showing: letters, and the apostrophe inside a word. English letters go by much faster than Japanese ones.
const letter = c => plain(c) || (/['’]/.test(c) ? "'" : ''), latin = c => /[\p{Script=Latin}0-9'’]/u.test(c), size = c => latin(c) ? 0.4 : 1;
const median = a => a.sort((x, y) => x - y)[a.length >> 1];

/** Title and artist as written in the file's first bytes (MP3, or anything with TITLE= in it), or ''. */
export function tags(bytes) {
  const out = { title: '', artist: '' }, v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), ascii = (i, n) => String.fromCharCode(...bytes.subarray(i, i + n));
  const seven = i => bytes[i] << 21 | bytes[i + 1] << 14 | bytes[i + 2] << 7 | bytes[i + 3];
  if (ascii(0, 3) === 'ID3' && bytes[3] > 2) {
    const end = Math.min(bytes.length, 10 + seven(6));
    for (let i = 10; i + 10 < end && bytes[i]; ) {
      const id = ascii(i, 4), n = bytes[3] > 3 ? seven(i + 4) : v.getUint32(i + 4), key = { TIT2: 'title', TPE1: 'artist' }[id];
      if (key && n > 1 && i + 10 + n <= end) out[key] = new TextDecoder(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][bytes[i + 10]] ?? 'utf-8').decode(bytes.subarray(i + 11, i + 10 + n)).replace(/\0.*/s, '').trim();
      i += 10 + n;
    }
  } else {
    const text = new TextDecoder().decode(bytes);
    for (const key of ['title', 'artist']) out[key] = text.match(new RegExp(`\\b${key}=([^\\0-\\x1f]{1,100})`, 'i'))?.[1].trim() ?? '';
  }
  return out;
}

/** What the song may be called. Video titles bury it: 【Singer】Song 歌いました - Channel. The best guess comes first. */
export function titles(name, { title = '', artist = '' } = {}) {
  const out = [];
  for (const raw of [title, name.replace(/\.\w+$/, '')]) {
    if (!raw) continue;
    const quoted = [...raw.matchAll(/[『「]([^』」]+)[』」]/g)].map(m => m[1]);
    const bare = raw.replace(/【[^】]*】|\[[^\]]*\]|[(（][^)）]*[)）]|[『「][^』」]*[』」]/g, ' ').replace(/\b(covered by|feat\.?|ft\.?)\s.*$/i, ' ')
      .replace(/歌いました|歌ってみた|を?歌った|\b(cover|official|music|video|mv|full|lyrics?|audio|rock arrange)\b/gi, ' ');
    out.push(...quoted, ...bare.split(/\s[-_–—|｜/／]+\s|[_|｜/／]| - /));
    // Another version of the song may be the only one with lyrics.
    const version = /\s*\b(acoustic|piano|live|remix|tv size|short|long)?\s*(ver\b\.?|version|arrange|remix|live)\s*$/i;
    out.push(...out.filter(t => version.test(t)).map(t => t.replace(version, '')));
  }
  const seen = new Set([plain(artist)]);
  return out.map(t => t.replace(/^[\s\-–—_.:]+|[\s\-–—_.:]+$/g, '').replace(/\s+/g, ' ')).filter(t => { const k = plain(t); return k.length > 1 && !seen.has(k) && seen.add(k); }).slice(0, 5);
}

/** Lyrics as [{ at, text }], `at` null when the lyrics carry no times. */
export function linesOf({ syncedLyrics, plainLyrics }) {
  const lines = [];
  for (const l of (syncedLyrics || plainLyrics || '').split(/\r?\n/)) {
    const stamps = [...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)], text = l.replace(/\[[^\]]*\]|<[^>]*>/g, '').trim();
    if (!text || /^(作詞|作曲|編曲|歌詞?|詞|曲|唄|vocals?|lyrics?|music|arrange\w*|written|composed)\s*(by)?\s*[:：]/i.test(text)) continue;
    if (syncedLyrics) for (const [, m, s] of stamps) lines.push({ at: m * 60 + +s, text }); else lines.push({ at: null, text });
  }
  return syncedLyrics ? lines.sort((a, b) => a.at - b.at) : lines;
}

/**
 * Lays the lyrics over what was heard ([character, second, how sure]). Returns { score, shift, lines }: how much of what was heard
 * is in the lyrics, 0 to 1, how many seconds later this file is than the lyrics' own times, and for each line its characters as [character, second, 1, what stands before it: 0 nothing, 1 a break, 2 a space between English words].
 */
export function align(lines, heard, done) {
  const none = { score: 0, shift: null, lines: [] }, L = [], H = heard.map(([c, t]) => ({ n: plain(c), t })).filter(h => h.n);
  lines.forEach(({ at, text }, line) => {
    const chars = [], all = [...text];
    all.forEach((c, i) => { if (letter(c)) chars.push([c, !i || letter(all[i - 1]) ? 0 : latin(c) && all[i - 1] === ' ' && latin(all[i - 2] ?? '') ? 2 : 1]); });
    const whole = chars.reduce((a, [c]) => a + size(c), 0), room = Math.min((lines[line + 1]?.at ?? Infinity) - at, whole * 0.25);
    let gone = 0;
    chars.forEach(([c, cut]) => { L.push({ c, cut, n: letter(c), line, est: at === null ? null : at + room * 0.9 * gone / whole }); gone += size(c); });
  });
  const n = L.length, m = H.length;
  if (m < 12 || n < 12) return none;
  // This recording may start earlier or later than the one the lyrics were timed for: the shift most three-letter pieces agree on.
  let shift = null;
  if (L[0].est !== null) {
    const where = new Map(), piece = (a, i) => a[i].n + a[i + 1].n + a[i + 2].n, gaps = [], bins = new Map();
    for (let i = 0; i + 2 < n; i++) where.set(piece(L, i), [...(where.get(piece(L, i)) ?? []), i]);
    for (let j = 0; j + 2 < m; j++) for (const i of where.get(piece(H, j)) ?? []) gaps.push(H[j].t - L[i].est);
    for (const g of gaps) for (const b of [-1, 0, 1]) bins.set(Math.round(g) + b, (bins.get(Math.round(g) + b) ?? 0) + 1);
    const [at, votes] = [...bins].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
    if (votes >= Math.max(5, m * 0.08)) shift = median(gaps.filter(g => Math.abs(g - at) <= 1.5));
  }
  // Without times to go by, half a song could be laid over the wrong chorus, so that waits until all of it was heard.
  if (shift === null && !done) return none;
  // The longest way through both in order, where neighbours that match together count double.
  const w = m + 1, best = new Uint16Array((n + 1) * w), step = new Uint8Array((n + 1) * w);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const k = i * w + j, up = best[k - w], left = best[k - 1];
    let top = up, how = 1;
    if (left > top) { top = left; how = 2; }
    if (L[i - 1].n === H[j - 1].n && (shift === null || Math.abs(H[j - 1].t - L[i - 1].est - shift) < 4)) {
      const both = best[k - w - 1] + (step[k - w - 1] === 3 ? 2 : 1);
      if (both >= top) { top = both; how = 3; }
    }
    best[k] = top; step[k] = how;
  }
  const pairs = [];
  for (let i = n, j = m; i && j; ) { const how = step[i * w + j]; if (how === 3) { pairs.push([--i, --j]); } else if (how === 1) i--; else j--; }
  pairs.reverse();
  // A letter that matches all by itself is chance.
  let kept = 0;
  for (let a = 0, b; a < pairs.length; a = b) {
    for (b = a + 1; b < pairs.length && pairs[b][0] === pairs[b - 1][0] + 1 && pairs[b][1] === pairs[b - 1][1] + 1; ) b++;
    if (b - a >= (shift === null ? 3 : 2)) for (let k = a; k < b; k++) { L[pairs[k][0]].t = H[pairs[k][1]].t; kept++; }
  }
  const out = lines.map((_, line) => ({ chars: L.filter(l => l.line === line) }));
  for (const l of out) { const known = l.chars.filter(c => c.t !== undefined && c.est !== null); l.shift = known.length ? median(known.map(c => c.t - c.est)) : null; }
  out.forEach((l, k) => {
    const known = l.chars.map((c, i) => c.t === undefined ? -1 : i).filter(i => i >= 0);
    if (known.length) l.chars.forEach((c, i) => {
      if (c.t !== undefined) return;
      const a = known.findLast(x => x < i), b = known.find(x => x > i);
      // Between two heard letters: in proportion. Outside them: the line's own times, moved along, or else a usual speed.
      const run = (x, y) => l.chars.slice(x, y).reduce((s, c) => s + size(c), 0), near = l.chars[a ?? b];
      c.t = a !== undefined && b !== undefined ? near.t + (l.chars[b].t - near.t) * run(a, i) / run(a, b) : c.est !== null ? near.t + c.est - near.est : a === undefined ? near.t - run(i, b) * 0.17 : near.t + run(a, i) * 0.17;
    });
    else {
      // Nothing heard of this line: loud parts drown the singer. Its own time will do if the lines around it agree on the shift.
      const a = out.slice(0, k).findLast(x => x.shift !== null)?.shift, b = out.slice(k + 1).find(x => x.shift !== null)?.shift, s = a === undefined ? b : b === undefined ? a : Math.abs(a - b) < 1.5 ? (a + b) / 2 : undefined;
      l.guess = true;
      l.chars.forEach(c => { c.t = s === undefined || c.est === null ? undefined : c.est + s; });
    }
  });
  return { score: kept / m, shift, lines: out.filter(l => l.chars.length && l.chars[0].t !== undefined).map(l => ({ guess: !!l.guess, chars: l.chars.map(c => [c.c, c.t, 1, c.cut]) })) };
}

const LONG = 7, MOST = 18, cutter = new Intl.Segmenter('ja', { granularity: 'word' });
/** Cuts a line into phrases short enough to stand on the page: at pauses, spaces and commas, or before a new word once there is enough. */
function phrases(chars) {
  const out = [];
  let i = 0;
  // English words are told apart by the spaces, which are not in `chars` any more.
  const words = chars.reduce((a, c) => { if (!a.length || c[3]) a.push(''); a[a.length - 1] += c[0]; return a; }, []).flatMap(w => [...cutter.segment(w)].map(s => s.segment)).reduce((a, w) => { if (/^['’]/.test(w) || (/['’]$/.test(a.at(-1) ?? ''))) a[a.length - 1] += w; else a.push(w); return a; }, []);
  for (const segment of words) for (const part of [...segment].reduce((a, c, k) => { if (k % (latin(c) ? MOST : LONG) === 0) a.push([]); a.at(-1).push(c); return a; }, [])) {
    const word = chars.slice(i, i + part.length), now = out.at(-1), kana = /^\p{Script=Hiragana}+$/u.test(segment);
    i += part.length;
    // English letters are about half as wide.
    const wide = now ? [...now, ...word].reduce((a, c) => a + (latin(c[0]) ? 0.55 : 1) + (c[3] === 2 ? 0.3 : 0), 0) : 0, letters = now ? [...now, ...word].reduce((a, c) => a + 1 + (c[3] === 2), 0) : 0;
    const enough = now?.length > 2 && word[0][1] - now[0][1] > 0.7;
    if (!now || word[0][3] === 1 || word[0][1] - now.at(-1)[1] > 0.6 || wide > LONG || letters > MOST || (enough && !kana)) out.push(word); else now.push(...word);
  }
  // One leftover sung at once with the phrase before it belongs to it.
  return out.reduce((a, p) => { const b = a.at(-1); if (b && p.length === 1 && b.length < LONG && p[0][1] - b.at(-1)[1] < 0.5) b.push(...p); else a.push(p); return a; }, []);
}
/** What to show, as [{ text, at, times, out }]: when it starts, when each character is sung, and when it goes. `heard` and `eager` are the model's, `lines` come from align(). */
export function plan(heard, eager, lines) {
  const parts = c => c.reduce((a, h, i) => { if (!i || h[1] - c[i - 1][1] > 0.8) a.push([]); a.at(-1).push(h); return a; }, []);
  const covered = t => lines.some(({ chars }) => t > chars[0][1] - 1 && t < chars.at(-1)[1] + 1), all = [];
  const add = part => {
    const chars = part.flatMap((c, i) => i && c[3] === 2 ? [[' ', c[1]], c] : [c]);
    all.push({ text: chars.map(c => c[0]).join(''), at: chars[0][1], times: chars.map(c => c[1]) });
  };
  // Real lyrics are shown whole. From the model alone, only the words it was sure of, and sounds it heard over and over.
  for (const { chars } of lines) phrases(chars).forEach(add);
  const even = (word, at, end) => [...word].map((c, i, a) => [c, at + (end - at) * i / a.length]);
  const chant = p => { const r = repeatIn(p); if (r) for (let i = 0, n = Math.max(1, Math.round(0.6 / ((r.end - r.at) / r.count))); i < r.count; i += n) add(even(r.word.repeat(Math.min(n, r.count - i)).slice(0, 12), r.at + (r.end - r.at) * i / r.count, r.at + (r.end - r.at) * Math.min(1, (i + n) / r.count))); return r; };
  const free = parts(heard).filter(p => !covered(p[0][1]) && !covered(p.at(-1)[1]));
  for (const p of free) { const r = chant(p); for (const w of wordsIn(p, 0, Infinity)) if (!r || w.end < r.at || w.at > r.end) add(even(w.word, w.at, w.end + 0.1)); }
  for (const p of parts(eager)) if (!covered(p[0][1]) && !free.some(f => repeatIn(f) && Math.abs(f[0][1] - p[0][1]) < 4)) chant(p);
  all.sort((a, b) => a.at - b.at);
  return all.map((p, i) => ({ ...p, out: Math.min(all[i + 1]?.at - 0.03 || Infinity, Math.max(p.at + 0.9, p.times.at(-1) + 1.1)) })).filter(p => p.out - p.at > 0.12);
}

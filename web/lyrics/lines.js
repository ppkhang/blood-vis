// Which phrases to show and when. Two sources: what the speech model heard in the file (right moment, sometimes wrong words)
// and lyrics looked up by title (right words, timed for another recording). Lyrics only count once they match what was heard.
import { wordsIn, repeatIn, short, joins } from './words.js';

const plain = c => c.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, x => String.fromCharCode(x.charCodeAt(0) - 96)).replace(/[^\p{L}\p{N}ー]/gu, '');
// What is worth showing: letters, and the apostrophe inside a word. English letters go by much faster than Japanese ones.
const letter = c => plain(c) || (/['’]/.test(c) ? "'" : ''), latin = c => /[\p{Script=Latin}0-9'’]/u.test(c);
/** How long each character of a line takes to sing, a Japanese one being 1. Among English words, short ones go by their syllables: "straight" is as quick as "go". */
function sizes(text) {
  const out = [...text].map(c => latin(c) ? 0.4 : 1);
  for (const w of short(text)) out.fill(1.3 * w.beats / w.n, w.from, w.from + w.n);
  // A run of English takes as long as it did, only shared out differently, so the Japanese around it stays where it is.
  for (const m of text.matchAll(/\p{Script=Latin}(?:[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]*[\p{Script=Latin}0-9'’])?/gu)) {
    const from = [...text.slice(0, m.index)].length, run = [...m[0]], sum = f => run.reduce((a, c, i) => a + (letter(c) ? f(c, from + i) : 0), 0), scale = sum(() => 0.4) / sum((_, i) => out[i]);
    run.forEach((_, i) => { out[from + i] *= scale; });
  }
  return out;
}
// How many letters of a line have to be heard before they say where it is.
const enough = n => Math.max(Math.min(3, n), n * 0.35);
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

const COVER = /\s*[-–—/／]?\s*(\bcovered\s+by\b|\bcover(ed)?\b(\s+by\b)?|を?歌いました|を?歌ってみた|を?歌った)\s*[-–—:：]?\s*/i;
const VERSION = /\s*\b(acoustic|piano|live|remix|tv size|short|long)?\s*(ver\b\.?|version|arrange|remix|live)\s*$/i;
/**
 * What to search for, best first. Video titles bury the song: 【Singer】Song 歌いました - Channel, or Song / Original artist cover Singer.
 * Lyrics belong to the original, so whoever covers it is left out and the original artist, if named, goes in.
 */
export function titles(name, { title = '', artist = '' } = {}) {
  const tidy = t => t.replace(/^[\s\-–—_.:/／]+|[\s\-–—_:/／]+$/g, '').replace(/\s+/g, ' '), singers = new Set(artist.split(/[/／_,&]/).concat(artist).map(plain)), songs = [], others = [], alike = [];
  for (const raw of title ? [title] : [name.replace(/\.\w+$/, '')]) {
    const quoted = [...raw.matchAll(/[『「]([^』」]+)[』」]/g)].map(m => m[1]), bare = raw.replace(/【[^】]*】|\[[^\]]*\]|[『「][^』」]*[』」]/g, ' / ');
    // The same name in other letters: ループザルーム, Basket Worm.
    for (const [, t] of bare.matchAll(/[(（]([^)）]+)[)）]/g)) if (!/feat|ft\.|cover|ver|mv|video|official|歌|full/i.test(t) && !/^\d+$/.test(t)) alike.push(t);
    const flat = bare.replace(/[(（][^)）]*[)）]/g, ' ').replace(/\b(feat\.?|ft\.?)\s[^/／_|]*/i, ' ').replace(/\b(official|music|video|mv|full|lyrics?|audio|rock arrange)\b/gi, ' ');
    // Behind the word "cover" stands who sings it, before it the song and whose it is.
    const [before, after] = [flat.split(COVER)[0], flat.split(COVER).at(-1)], parts = (tidy(before) ? before : after).split(/\s[-–—|｜]+\s|[_|｜/／]/).map(tidy).filter(t => plain(t).length > 1 && !singers.has(plain(t)));
    songs.push(...(quoted.length ? quoted : parts.slice(0, 1)));
    others.push(...(quoted.length ? parts : parts.slice(1)));
  }
  const [song] = songs, out = [...others.slice(0, 1).map(o => `${song} ${o}`), ...songs, ...songs.filter(t => VERSION.test(t)).map(t => t.replace(VERSION, '')), ...alike.map(tidy), ...others], seen = new Set();
  return out.filter(t => { const k = plain(t); return k.length > 1 && !seen.has(k) && seen.add(k); }).slice(0, 5);
}

/** The song's own name out of a file or video name, without who sings it. */
export const called = name => { const all = titles(name); return all.find(t => all[0].startsWith(t + ' ')) ?? all[0] ?? ''; };
/** Which part of the song second `t` is in. Only what the lyrics prove: a verse and a bridge look the same from here, so both are a PART. */
export function where(phrases, t) {
  const lines = phrases.filter(p => !p.nth), next = phrases.find(p => p.at > t), seen = { CHORUS: 0, PART: 0 };
  if (!lines.length) return '';
  if (t < lines[0].at) return 'INTRO';
  const last = phrases.findLast(p => p.at <= t);
  if (!next && t > last.out) return 'OUTRO';
  if (t > last.out && next.at - last.out > 6) return 'BREAK';
  let was, kind;
  for (const p of lines) {
    if (p.at > t) break;
    kind = p.chorus ? 'CHORUS' : 'PART';
    if (!was || was.chorus !== p.chorus || was.part?.seed !== p.part?.seed || p.at - was.at > 12) seen[kind]++;
    was = p;
  }
  return `${kind} ${seen[kind]}`;
}

/** Whether a site's song goes by the name looked for. Searching for the artist also brings their other songs. */
export const sameSong = (song, names) => { const k = plain(song ?? ''); return !!k && plain(names[0] ?? '').startsWith(k) && names.some(n => plain(n) === k); };

/** Lyrics as [{ at, text }], `at` null when the lyrics carry no times. */
export function linesOf({ syncedLyrics, plainLyrics }) {
  const lines = [];
  for (const l of (syncedLyrics || plainLyrics || '').split(/\r?\n/)) {
    const stamps = [...l.matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g)], text = l.replace(/\[[^\]]*\]|<[^>]*>/g, '').trim();
    if (!text || /^(作詞|作曲|編曲|歌詞?|詞|曲|唄|vocals?|lyrics?|music|arrange\w*|written|composed)\s*(by)?\s*[:：]/i.test(text)) continue;
    if (syncedLyrics) for (const [, m, s, part = 0] of stamps) lines.push({ at: m * 60 + +`${s}.${part}`, text }); else lines.push({ at: null, text });
  }
  if (!syncedLyrics) return lines;
  // Two lines for the same moment: the second is a translation, or the same in Latin letters.
  const kana = l => /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(l.text), same = [];
  for (const l of lines.sort((a, b) => a.at - b.at)) if (l.at - (same.at(-1)?.[0].at ?? -1) < 0.15) same.at(-1).push(l); else same.push([l]);
  return same.map(s => s.find(kana) ?? s[0]);
}

/** Every letter of the lyrics in a row, with `est`: when it is sung going by the lyrics' own times. */
function lay(lines) {
  const L = [];
  lines.forEach(({ at, text }, line) => {
    const chars = [], all = [...text], long = sizes(text);
    all.forEach((c, i) => { if (letter(c)) chars.push([c, !i || letter(all[i - 1]) ? 0 : latin(c) && all[i - 1] === ' ' && latin(all[i - 2] ?? '') ? 2 : 1, long[i]]); });
    const whole = chars.reduce((a, c) => a + c[2], 0), room = Math.min((lines[line + 1]?.at ?? Infinity) - at, whole * 0.25);
    let gone = 0;
    chars.forEach(([c, cut, size]) => { L.push({ c, cut, size, n: letter(c), line, est: at === null ? null : at + room * 0.9 * gone / whole }); gone += size; });
  });
  return L;
}
/** Lyrics with times, taken at their word: the same lines as from align(). */
export function written(lines) {
  const L = lay(lines);
  return lines.map((_, line) => ({ line, guess: true, chars: L.filter(l => l.line === line).map(l => [l.c, l.est, 1, l.cut, l.size]) })).filter(l => l.chars.length);
}
/** Takes over a new plan at second `now`, but leaves what is on screen as it is: nobody should see the words they are reading change.
 * A phrase heard too late, half a second in, does not come any more: it would only flash by. What is over stays in the plan, for when the song is wound back. */
export function keep(old, fresh, now) {
  const on = old.filter(p => p.at <= now && p.out > now);
  if (!on.length) return fresh.filter(p => p.at > now - 0.5 || p.out <= now);
  const from = on[0].at, end = Math.max(...on.map(p => p.out)), shown = on.map(p => p.text).join(' ');
  const rest = fresh.filter(p => p.at >= end || (p.at > now && !shown.includes(p.text)));
  return [...fresh.filter(p => p.at < from && p.out <= now).map(p => ({ ...p, out: Math.min(p.out, from) })), ...on.map(p => ({ ...p, out: Math.min(p.out, rest[0]?.at ?? p.out) })), ...rest];
}
/** The same for a song file, where the new plan is right about what comes next: the phrase on screen stays, but what is left of it and its end follow the new times. */
export function swap(old, fresh, now) {
  const p = old.findLast(p => p.at <= now && p.out > now);
  if (!p) return fresh;
  const same = fresh.find(f => f.text === p.text && f.out > now && f.at < p.out + 0.5), on = same ? { ...p, out: same.out, times: p.times.map((t, i) => t <= now ? t : Math.max(now, same.times[i])) } : p;
  // Lines that should have begun by now come as soon as there is room, if there is still something left of them.
  return [...fresh.filter(f => f !== same && f.at < p.at && f.out <= now).map(f => ({ ...f, out: Math.min(f.out, p.at) })), on, ...fresh.filter(f => f !== same && f.out > on.out + (f.at < on.out ? 0.5 : 0)).map(f => f.at < on.out ? { ...f, at: on.out } : f)];
}
/**
 * How many seconds later than the lyrics' own times this recording is, from the first few words on: slides all lyrics along what was heard
 * and takes the place where most of it fits, rare characters counting more. `sure` when that place cannot be chance: over eight songs, lyrics
 * of another song reached 17 points while little was heard, and later at most 0.13 of all points there were. The right ones had 23 and 0.24.
 * shortcut: one shift for the whole song, up to a minute. A video that leaves out a verse needs one for each part.
 */
export function slide(lines, heard) {
  const FAR = 60, STEP = 0.2, NEAR = 0.6, times = new Map(), all = lay(lines).filter(l => l.est !== null), points = new Float64Array(2 * FAR / STEP + 1);
  for (const l of all) times.set(l.n, [...(times.get(l.n) ?? []), l.est]);
  let most = 0;
  for (const [c, t] of heard) {
    const n = plain(c), at = times.get(n);
    if (!n) continue;
    if (!at) { most++; continue; }
    const rare = Math.log(all.length / at.length), mine = new Map();
    most += rare;
    for (const e of at) for (let k = Math.max(0, Math.ceil((t - e - NEAR + FAR) / STEP)); k < points.length && k * STEP - FAR <= t - e + NEAR; k++) mine.set(k, Math.max(mine.get(k) ?? 0, rare * (1 - Math.abs(k * STEP - FAR - t + e) / NEAR)));
    for (const [k, v] of mine) points[k] += v;
  }
  // A chorus fits every time it comes, so the smaller shift has a small lead.
  points.forEach((v, k) => { points[k] = v / (1 + Math.abs(k * STEP - FAR) / 120); });
  const top = points.indexOf(Math.max(...points)), next = Math.max(...points.filter((_, k) => Math.abs(k - top) * STEP > 1.5));
  return { shift: top * STEP - FAR, points: points[top], sure: points[top] >= 20 && points[top] > next * 1.15 && points[top] > most * 0.23 };
}
/**
 * Lays the lyrics over what was heard ([character, second, how sure]). Returns { score, shift, lines }: how much of what was heard
 * is in the lyrics, 0 to 1, how many seconds later this file is than the lyrics' own times, and for each line its characters as [character, second, 1, what stands before it: 0 nothing, 1 a break, 2 a space between English words].
 * `given`: the shift, if that is known already. `done`: all of the file was heard. `front`: everything up to some point was, and nothing after it.
 */
export function align(lines, heard, done, front = done, given = null) {
  const none = { score: 0, shift: null, lines: [] }, L = lay(lines), H = heard.map(([c, t]) => ({ n: plain(c), t })).filter(h => h.n);
  const n = L.length, m = H.length;
  if (n < 12 || (m < 12 && given === null)) return none;
  // This recording may start earlier or later than the one the lyrics were timed for: the shift most three-letter pieces agree on.
  let shift = given;
  if (shift === null && L[0].est !== null) {
    const where = new Map(), piece = (a, i) => a[i].n + a[i + 1].n + a[i + 2].n, gaps = [], bins = new Map();
    for (let i = 0; i + 2 < n; i++) where.set(piece(L, i), [...(where.get(piece(L, i)) ?? []), i]);
    for (let j = 0; j + 2 < m; j++) for (const i of where.get(piece(H, j)) ?? []) gaps.push(H[j].t - L[i].est);
    for (const g of gaps) for (const b of [-1, 0, 1]) bins.set(Math.round(g) + b, (bins.get(Math.round(g) + b) ?? 0) + 1);
    // A chorus fits every time it comes, so when it is close the smaller shift wins.
    const pull = ([g, v]) => v / (1 + Math.abs(g) / 30), [at, votes] = [...bins].sort((a, b) => pull(b) - pull(a))[0] ?? [0, 0];
    if (votes >= Math.max(5, m * 0.08)) shift = median(gaps.filter(g => Math.abs(g - at) <= 1.5));
  }
  // Without times to go by, a piece from the middle could be laid over the wrong chorus.
  if (shift === null && !front) return none;
  // The longest way through both in order, where neighbours that match together count double.
  const w = m + 1, best = new Uint16Array((n + 1) * w), step = new Uint8Array((n + 1) * w);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const k = i * w + j, up = best[k - w], left = best[k - 1];
    let top = up, how = 1;
    if (left > top) { top = left; how = 2; }
    if (L[i - 1].n === H[j - 1].n && (shift === null || Math.abs(H[j - 1].t - L[i - 1].est - shift) < 4)) {
      const both = best[k - w - 1] + (step[k - w - 1] === 3 ? 2 : 1);
      // While only the front was heard, the first chorus it fits is the right one.
      if (done || shift !== null ? both >= top : both > top) { top = both; how = 3; }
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
  for (const l of out) {
    const known = l.chars.filter(c => c.t !== undefined && c.est !== null);
    // Two or three letters may match by chance. Where the lyrics have times, those are the better guess then.
    if (known.length < enough(l.chars.length)) for (const c of known.splice(0)) c.t = undefined;
    l.shift = known.length ? median(known.map(c => c.t - c.est)) : null;
    // How late the line began. The end of a line is often sung slower than its times say, which would make the next one late.
    const begun = l.chars.slice(0, 3).filter(c => known.includes(c)).map(c => c.t - c.est);
    l.begin = begun.length ? median(begun) : null;
  }
  out.forEach((l, k) => {
    const known = l.chars.map((c, i) => c.t === undefined ? -1 : i).filter(i => i >= 0);
    if (known.length) l.chars.forEach((c, i) => {
      if (c.t !== undefined) return;
      const a = known.findLast(x => x < i), b = known.find(x => x > i);
      // Between two heard letters: in proportion. Outside them: the line's own times, moved along, or else a usual speed.
      const run = (x, y) => l.chars.slice(x, y).reduce((s, c) => s + c.size, 0), near = l.chars[a ?? b];
      c.t = a !== undefined && b !== undefined ? near.t + (l.chars[b].t - near.t) * run(a, i) / run(a, b) : c.est !== null ? near.t + c.est - near.est : a === undefined ? near.t - run(i, b) * 0.17 : near.t + run(a, i) * 0.17;
    });
    else {
      // Nothing heard of this line: loud parts drown the singer. Its own time will do if the lines around it agree on the shift.
      const a = out.slice(0, k).findLast(x => x.shift !== null)?.shift, b = out.slice(k + 1).find(x => x.shift !== null)?.shift, last = given === null || b !== undefined ? [] : out.slice(0, k).filter(x => x.begin !== null).slice(-5).map(x => x.begin),
        // Listening along, this line is still to come: the last few together, as one of them may be misheard.
        s = last.length > 2 ? median(last) : a === undefined ? b : b === undefined ? a : Math.abs(a - b) < 1.5 ? (a + b) / 2 : undefined, by = s ?? given ?? undefined;
      l.guess = true;
      l.chars.forEach(c => { c.t = by === undefined || c.est === null ? undefined : c.est + by; });
    }
  });
  // Lyrics without times: lines nothing was heard of share the time between their neighbours, if that is about how fast people sing.
  if (L[0].est === null) for (let a = 0, b; a < out.length; a = b) {
    for (b = a + 1; b < out.length && out[b].chars[0]?.t === undefined; ) b++;
    const from = out[a].chars.at(-1)?.t, to = out[b]?.chars[0].t, lost = out.slice(a + 1, b).flatMap(l => l.chars), whole = lost.reduce((x, c) => x + c.size, 0) + 2, each = (to - from) / whole;
    if (from !== undefined && each > 0.08 && each < 0.4) lost.reduce((x, c) => { c.t = from + x * each; return x + c.size; }, 1);
  }
  return { score: kept / m, shift, lines: out.map((l, line) => ({ ...l, line })).filter(l => l.chars.length && l.chars[0].t !== undefined).map(l => ({ line: l.line, guess: !!l.guess, chars: l.chars.map(c => [c.c, c.t, 1, c.cut, c.size]) })) };
}

/** Where in `all` the first character after a held sound is, or -1. Heard right where the sound begins, so that is the held one. Any after it that were not heard were only put there. */
function behind(all, from) {
  const i = all.findIndex(c => c[1] > from + 0.25);
  let own = all.findLastIndex((c, j) => (i < 0 || j < i) && c[5] && c[1] > from - 0.12 && c[1] <= from + 0.25);
  // Nobody sings that fast: a whole word in no time is the held sound taken for the end of it.
  const first = all.findLastIndex((c, j) => j < own && c[5]);
  if (first >= 0 && first < own - 1 && all[own][1] - all[first][1] < all.slice(first, own).reduce((s, c) => s + c[4], 0) * 0.05) own = first;
  return own >= 0 && own + 1 < all.length ? own + 1 : i;
}
/**
 * Nothing new is sung while a sound is held, and over six songs nothing clearly heard ever was. So what was "heard" there is not, and `soon`, the last
 * thing in a character, says from when on it can be looked for. To be asked again, before letGo().
 */
export function doubt(lines, holds) {
  const out = lines.map(l => l.guess ? l : { ...l, chars: l.chars.map(c => [...c]) }), all = out.flatMap(l => l.chars), sure = new Set(out.filter(l => l.guess).flatMap(l => l.chars));
  for (const [from, to, back] of holds) {
    const i = behind(all, from), c = all[i];
    if (!c || !i || sure.has(c) || all[i - 1][1] < from - 0.6 || c[1] > back + 0.5) continue;
    // Heard after the sound let go: softly sung, and it may stay.
    if (c[5] && c[1] > to - 0.1) continue;
    for (let k = i; k < all.length && !sure.has(all[k]) && all[k][1] < back + (k - i) * 0.06; k++) all[k][5] = false;
    c[6] = back;
  }
  return out;
}

/**
 * After a sound the singer holds, the next character starts where the voice comes back. `holds` are [from, to, back], in seconds, from the voice alone.
 * One that was not heard goes there, with those behind it. One that was heard only moves a little, as the model tends to hear soft starts late.
 */
export function letGo(lines, holds) {
  // Lines that are a guess stay where they are, and nothing is pushed past them.
  const moved = lines.map(l => l.guess ? l : { ...l, chars: l.chars.map(c => [...c]) }), fixed = new Set(), all = moved.flatMap(l => l.guess ? l.chars.map(c => { const x = [...c.slice(0, 5), true]; fixed.add(x); return x; }) : l.chars);
  for (const [from, , back] of holds) {
    const due = all.findIndex(c => c[6] === back), i = due < 0 ? behind(all, from) : due, held = all[i - 1], c = all[i];
    // The held sound has to be one that was found around there, or the words are somewhere else altogether.
    if (!c || !held || fixed.has(c) || held[1] < from - 0.6 || held[1] >= back) continue;
    const off = back - c[1];
    // Doubted and not found again: wherever it is now, somebody only put it there.
    const lost = !c[5] && c[6] === back;
    if (!lost && (c[5] ? off < -0.15 && off > -0.5 : off < 0 && off > -0.6)) { c[1] = back; continue; }
    if (!lost && (c[5] || off <= 0)) continue;
    // Those after it that were not heard either come along, closer together if the next one that was heard leaves less room.
    const end = all.findIndex((x, j) => j > i && (x[5] || x[1] >= back + 3)), run = all.slice(i, end < 0 ? undefined : end), room = (all[end]?.[1] ?? Infinity) - back, long = run.at(-1)[1] - c[1] + run.at(-1)[4] * 0.1;
    if (room < run.length * 0.06) continue;
    const at = c[1], tight = Math.min(1, room / long), whole = run.reduce((s, x) => s + x[4], 0);
    // Never later than its share of the time there is: what was guessed before may have been far too slow.
    let said = 0;
    for (const x of run) { x[1] = back + (said ? Math.min((x[1] - at) * tight, room * said / whole) : 0); said += x[4]; }
    c[5] = true;
  }
  return moved;
}

/**
 * Puts lines from align() where the model found each character when it was asked for exactly these words. `sung` maps a line's number
 * to a second for every character, or undefined where it was not sure. Those go in between, or keep their distance to the nearest one.
 */
export function sharpen(lines, sung) {
  let last = -Infinity;
  return lines.map(l => {
    const found = sung.get(l.line), known = [];
    let end = last;
    l.chars.forEach((c, i) => { if (found?.[i] !== undefined && found[i] > end) { known.push(i); end = found[i]; } });
    // A few letters alone may be anything.
    if (known.length < enough(l.chars.length)) return l;
    last = end;
    const run = (x, y) => l.chars.slice(x, y).reduce((s, c) => s + c[4], 0);
    return { ...l, guess: false, ...(l.guess && { weak: true }), chars: l.chars.map(([c, t, one, cut, size, , soon], i) => {
      const a = known.findLast(x => x <= i), b = known.find(x => x >= i), near = a ?? b;
      return [c, a !== undefined && b !== undefined && a < b ? found[a] + (found[b] - found[a]) * run(a, i) / run(a, b) : found[near] + t - l.chars[near][1], one, cut, size, known.includes(i), ...soon ? [soon] : []];
    }) };
  });
}

/** A line nothing was heard of yet, but that was sung before, like a chorus: the same rhythm again, from its first character on. */
export function again(lines) {
  const key = l => l.chars.map(c => c[0]).join('');
  return lines.map((l, k) => {
    if (!l.guess) return l;
    const like = o => !o.guess && key(o) === key(l), r = lines.slice(0, k).findLast(like) ?? lines.slice(k + 1).find(like);
    if (!r) return l;
    const from = l.chars[0][1], was = r.chars[0][1], long = r.chars.at(-1)[1] - was, room = ((lines[k + 1]?.chars[0][1] ?? Infinity) - from) * 0.95, fit = long > 0 ? Math.min(1, room / long) : 1;
    return { ...l, chars: l.chars.map(([c, , ...rest], i) => [c, from + (r.chars[i][1] - was) * fit, ...rest]) };
  });
}

/**
 * Lyrics without times: lines nothing was heard of, in a passage that comes more than once, stand where they stood the other time. Two lines or more that were heard
 * both times have to agree on how much later it is. A time guessed between lines that were heard close by is worth more than one guessed in a long stretch.
 * A line that was only found because it was asked for (`weak`) may be in the wrong place. So where such lines leave no room for another one of `all`, the lyrics
 * as written() gives them, the whole stretch is shared out again. One that is nearly all there stays, but without a last character found far behind the rest:
 * that one may be anything, and would hold up all lines after it. Unless the singer holds the sound before it, as in `holds`.
 */
export function retrace(heard, all = heard, holds = []) {
  const key = l => l.chars.map(c => c[0]).join(''), from = l => l.chars[0][1], to = l => l.chars.at(-1)[1], long = ls => ls.flatMap(l => l.chars).reduce((s, c) => s + c[4], 0);
  const trim = (l, k) => {
    const sure = l.chars.flatMap((c, i) => c[5] ? [i] : []), [a, b] = sure.slice(-2), first = sure[0], run = (x, y) => l.chars.slice(x, y).reduce((s, c) => s + c[4], 0);
    if (!l.weak || sure.length < 4 || l.chars[b][1] - l.chars[a][1] < 1 + run(a, b) * 0.22 || holds.some(([s, , back]) => s > l.chars[a][1] - 0.6 && Math.abs(back - l.chars[b][1]) < 0.6)) return l;
    const each = Math.min(0.2, Math.max(0.08, (l.chars[a][1] - l.chars[first][1]) / run(first, a)));
    // Only the lines right behind it were held up.
    return { ...l, trimmed: !!heard[k + 1] && from(heard[k + 1]) - to(l) < 0.5, chars: l.chars.map((c, i) => i > a ? [c[0], l.chars[a][1] + each * run(a, i), ...c.slice(2, 5), false] : c) };
  };
  // With the lines that were left out, as they may be known from the other time.
  const here = new Map(heard.map((l, k) => [l.line, trim(l, k)])), lines = [...all.filter(l => !here.has(l.line)).map(l => ({ ...l, guess: true, gone: true })), ...here.values()].sort((a, b) => a.line - b.line);
  const at = new Map(lines.map(l => [l.line, l])), found = new Map();
  // How many lines in a row were not heard here.
  const lost = l => { const i = lines.indexOf(l), b = lines.findIndex((x, k) => k >= i && !x.guess); return l.guess ? (b < 0 ? lines.length : b) - 1 - lines.findLastIndex((x, k) => k < i && !x.guess) : 0; };
  for (const l of lines) for (const o of lines) {
    const d = o.line - l.line, same = k => at.has(k) && at.has(k + d) && key(at.get(k)) === key(at.get(k + d));
    // From the first line of each passage that comes again `d` lines further on.
    if (!d || !same(l.line) || same(l.line - 1)) continue;
    const run = [];
    for (let k = l.line; same(k); k++) run.push([at.get(k), at.get(k + d)]);
    const lags = run.filter(([a, b]) => !a.guess && !b.guess).map(([a, b]) => from(a) - from(b)), lag = lags.length ? median(lags) : 0, sure = lags.filter(x => Math.abs(x - lag) < 0.6).length;
    if (sure < 2 || sure < lags.length * 0.6) continue;
    for (const [a, b] of run) if (!b.gone && lost(b) < lost(a) && sure > (found.get(a.line)?.sure ?? 0)) found.set(a.line, { sure, guess: b.guess, chars: a.chars.map(([c, , ...rest], i) => [c, b.chars[i][1] + lag, ...rest]) });
  }
  // Lines that are not sung here need no room.
  const sung = ls => long(ls.filter(l => !l.gone || found.has(l.line)));
  let out = lines.map((l, k) => {
    const p = found.get(l.line), a = lines.findLastIndex((x, i) => i < k && !x.guess), b = lines.findIndex((x, i) => i > k && !x.guess);
    // Between the lines that were heard, and with room for the ones that were not.
    if (!p || (a >= 0 && p.chars[0][1] - to(lines[a]) < sung(lines.slice(a + 1, k)) * 0.06 + 0.01)) return l;
    // One that was left out needs more proof before the first line or behind the last one.
    // shortcut: a chorus that stops halfway for an instrumental ending still gets its other lines. Needs a look at the voice there.
    if (l.gone && (p.chars[0][1] < 0 || (p.guess && (a < 0 || b < 0)))) return l;
    // A little faster if it would run into the next one.
    const start = p.chars[0][1], own = p.chars.at(-1)[1] - start, room = b < 0 ? Infinity : (from(lines[b]) - start - sung(lines.slice(k + 1, b)) * 0.06) * 0.95;
    return room < own * 0.7 ? l : { ...l, put: true, gone: false, back: l.gone, chars: own <= room ? p.chars : p.chars.map(([c, t, ...rest]) => [c, start + (t - start) * room / own, ...rest]) };
  }).filter(l => !l.gone).filter((l, k, ls) => !l.back || !k || (ls[k - 1].guess && !ls[k - 1].put) || from(l) > to(ls[k - 1]));
  // Nearly all there, and with room for all lines between it and those that were heard.
  const clear = l => {
    const c = l.chars.slice(0, l.chars.findLastIndex(c => c[5]) + 1), firm = o => o.put || (!o.guess && !o.weak), p = out.findLast(o => o.line < l.line && firm(o)), n = out.find(o => o.line > l.line && firm(o)), room = (a, b) => !a || !b || from(b) - to(a) > long(all.filter(o => o.line > a.line && o.line < b.line)) * 0.08;
    return l.weak && c.length > 3 && c.filter(c => c[5]).length >= c.length * (c.length > 4 ? 0.8 : 1) && room(p, l) && room(l, n);
  };
  // Shares what is between two lines. People sing at 0.08 to 0.4 s a character. With more room than that they are put right before the second one.
  const share = (a, b, ls) => { const all = long(ls) + 2, room = (from(b) - to(a)) / all, each = room > 0.4 ? 0.2 : room; let gone = 1; return each < 0.08 ? null : ls.map(l => ({ ...l, guess: true, chars: l.chars.map(([c, , one, cut, size]) => { const t = from(b) - each * (all - gone); gone += size; return [c, t, one, cut, size]; }) })); };
  const between = (firm, todo) => { for (let a = 0, b; a < out.length; a = b) { b = out.findIndex((l, k) => k > a && firm(l)); if (b < 0) break; const ls = firm(out[a]) && todo(out[a], out[b], out.slice(a + 1, b)); if (ls) { out.splice(a + 1, b - a - 1, ...ls); b = a + 1 + ls.length; } } };
  between(l => l.put || (!l.guess && !l.weak) || clear(l), (a, b, ls) => (a.trimmed || b.line - a.line - 1 > ls.length) && ls.some(l => l.weak) ? (ls = all.filter(l => l.line > a.line && l.line < b.line), (a.weak || b.weak) && (from(b) - to(a)) / (long(ls) + 2) > 0.4 ? null : share(a, b, ls)) : null);
  between(l => l.put || !l.guess, (a, b, ls) => ls.length && (a.put || b.put || a.trimmed) && !((from(b) - to(a)) / (long(ls) + 2) > 0.4 && from(ls[0]) > to(a) && to(ls.at(-1)) < from(b)) ? share(a, b, ls) : null);
  // Passages that do not agree with each other could mix up the order.
  return out.every((l, k) => !k || from(l) > to(out[k - 1])) ? out.map(({ put, gone, back, trimmed, ...l }) => l) : heard;
}

const SAME = 0.6, begins = l => l.chars[0][1], put = (l, t) => ({ ...l, chars: l.chars.map(([c, s, ...rest]) => [c, s + t - begins(l), ...rest]) });
/** A line that would still be sung when the next one starts goes faster. */
const fit = lines => lines.map((l, k) => {
  const from = begins(l), long = l.chars.at(-1)[1] - from, room = (k + 1 < lines.length ? begins(lines[k + 1]) - from : Infinity) * 0.95;
  return long <= room ? l : { ...l, chars: l.chars.map(([c, s, ...rest]) => [c, from + (s - from) * room / long, ...rest]) };
});
/**
 * Lyrics timed for this very recording, in a song that is hard to hear: their times lead, all moved by one shift. What was heard may move a line by
 * up to SAME. Further only if the first of `blind`, reads made without knowing the times, and one more agree on it. `seen` is the read that did know them.
 */
export function led(lines, seen, blind) {
  const ear = seen.filter(l => !l.guess), of = (read, k) => read.find(l => l.line === k && !l.guess);
  if (!ear.length) return seen;
  const shift = median(ear.map(l => begins(l) - lines[l.line].at)), own = written(lines).map(l => put(l, begins(l) + shift));
  const out = own.map(l => {
    const [e, a, ...more] = [seen, ...blind].map(r => of(r, l.line)), near = (x, y) => x && Math.abs(begins(x) - begins(y)) < SAME;
    if (near(e, l)) return e;
    const b = a && more.find(b => near(b, a));
    return b && Math.abs(begins(a) - begins(l)) < 4 ? put(a, (begins(a) + begins(b)) / 2) : l;
  });
  // Two lines that changed places, or nearly fell together, go back to their own times.
  for (let k; (k = out.findIndex((l, i) => i && begins(l) - begins(out[i - 1]) < SAME && (l !== own[i] || out[i - 1] !== own[i - 1]))) > 0; ) for (const i of [k - 1, k]) out[i] = own[i];
  return fit(again(out));
}
/** Lyrics without times, heard more than once: the likeliest way through all lines in order. Where reads agree counts most, a guess least. Lines left out share the time between their neighbours, if that is a speed people sing at: this recording may not have them at all. */
export function agreed(lines, reads) {
  const L = lay(lines), sizes = lines.map(l => Math.max(2, [...l.text.replace(/\s/g, '')].length)), run = (a, b) => sizes.slice(a, b).reduce((x, y) => x + y, 0), spots = [];
  lines.forEach((_, k) => {
    const all = reads.map(r => r.find(l => l.line === k)).filter(Boolean);
    for (const l of all) {
      const near = all.filter(o => Math.abs(begins(o) - begins(l)) < SAME), ears = near.filter(o => !o.guess);
      spots.push({ k, t: median(near.map(begins)), worth: ears.length > 1 ? 1 + ears.length : ears.length || 0.2 * near.length, l: ears.find(o => !o.weak) ?? ears[0] ?? l });
    }
  });
  let best = null;
  for (const a of spots.sort((a, b) => a.k - b.k || a.t - b.t)) {
    a.sum = a.worth;
    for (const b of spots) { if (b.k >= a.k) break; if (b.sum + a.worth > a.sum && a.t - b.t > sizes[b.k] * 0.06) { a.sum = b.sum + a.worth; a.from = b; } }
    if (!best || a.sum > best.sum) best = a;
  }
  const out = [];
  for (let b = best, later; b; later = b, b = b.from) {
    const each = later && (later.t - b.t) / run(b.k, later.k);
    if (each > 0.09 && each < 1.2) for (let k = later.k - 1; k > b.k; k--) {
      let gone = 0;
      const t = b.t + each * run(b.k, k), chars = L.filter(c => c.line === k).map(c => [c.c, t + (gone += c.size) * 0.17 - c.size * 0.17, 1, c.cut, c.size]);
      if (chars.length) out.unshift({ line: k, guess: true, chars });
    }
    out.unshift(put(b.l, b.t));
  }
  return fit(again(out));
}

const LONG = 6, WIDEST = 10, MOST = 18, ROWS = 30, cutter = new Intl.Segmenter('ja', { granularity: 'word' });
// Kana words that start something new. Other short kana, like particles and verb endings, belong to what stands before them.
const STARTS = /^(この|その|あの|どの|こんな|そんな|あんな|どんな|ここ|そこ|どこ|これ|それ|あれ|どれ|だれ|いつ|なに|なん[でて]?|どう|そう|ああ|もう|まだ|また|ただ|もし|きっと|ずっと|もっと|やっと|とても|すべて|みんな|あな?た|わたし|あたし|ぼく|きみ|おれ|ひと[つり]|いま|いざ|いっ[ぱそ]|つい$|あと$|ねえ|ねぇ|はぁ|ほら|どうせ|やはり|やっぱ|かなり|すっかり|さよなら|ありがと)/;
// These lean on what stands before them, but may stand alone when there is no better place.
// These mean nothing without it: 分かった|こと, 待って|いる.
const NEEDS = /^(こと|もの|ところ|とき|ため|まま|ほど|くらい|ぐらい|ばかり|よう|みたい|つもり|はず)/, AFTER = /^(い[るたまくっなて]|しま[うっいわ]|くれ|ほし|みた|みる|ある|あっ|あげ|やる|やっ|おい|おく|なら)/;
const LEANS = /^(ない|なく|なっ|なる|なれ|いい|ある|あっ|いる|いた|する|した|して|しまっ|くれ|ほし|たく)/;
const PARTICLE = /([はがをにへともでやてばけ]|から|まで|たり|ながら|けど|のに|って|なら)$/;
/** How bad it is to cut between two words, 0 to 9. `a` is all that belongs together before the cut, `last` its last word. */
function tear(a, b, last) {
  const kana = /^[\p{Script=Hiragana}ー]+$/u, han = /\p{Script=Han}/u;
  if (joins(b) || /[っッ]$/.test(a) || /([ぁ-んァ-ン])\1\1/.test(a.slice(-2) + b.slice(0, 2)) || (/ん$/.test(a) && /^[だでじね]/.test(b)) || NEEDS.test(b) || (/く$/.test(a) && /^し[たて]/.test(b)) || (/[てで]$/.test(a) && kana.test(b) && AFTER.test(b)) || /^[ーっッんン'’]/.test(b) || /['’]$/.test(a)) return 9;
  if (latin(b[0]) || latin(a.at(-1))) return kana.test(b) ? 9 : 1;
  // No particle follows を, so whatever does is a new word: を|の|ん|だ.
  if (last === 'を' && kana.test(b)) return 1;
  // A verb in kana comes apart into single letters: い|ただ|いて. After a particle one may start, anywhere else they stay together.
  if (kana.test(b) && /^[はがをに]$/.test(last) && !/^[はがをにへともでのねよさか]/.test(b) && !STARTS.test(b)) return LEANS.test(b) ? 5 : 2;
  if (kana.test(b) && (/^[^はがをにへともでねよただ]$/.test(last) || /^な([いく]|かっ|け)/.test(b) && !/[がはもに]$/.test(a))) return 9;
  if (kana.test(b)) return STARTS.test(b) ? 0.5 : LEANS.test(b) ? 5 : b.length > 2 && kana.test(a) && !/^(なの|なら|なん|られ|させ|ない|なけ|です|でし|ます|まし|ませ|だろ|だっ|たい|たか|ちゃ|じゃ|から|まで|けど|ので|もの|まま|みたい|よう|だら|つもり|だけ|のに|より|だけ|しか|ながら|たり|って|とか|には|では|とは|にも|でも)/.test(b) ? 1.5 : 9;
  if (/^[おご]$/.test(last)) return 9;
  if (/([こそあど]の|[こそあど]んな)$/.test(a) || (/の$/.test(a) && /^[上中下前後先方]/.test(b))) return 5;
  if (/\p{Script=Katakana}$/u.test(a) && /^\p{Script=Katakana}/u.test(b)) return 8;
  // Two verbs in one, like 乗り慣れた, and two nouns in one.
  if (han.test(a) && /[いきしちひみりぎじびえけせねめれげべ]$/.test(a) && !/だけ$/.test(a) && han.test(b)) return /い$/.test(a) || /^\p{Script=Han}{2}/u.test(b) ? 4 : 8;
  // A lone kanji is mostly the first half of a word the cutter does not know: 強|張った.
  if (/^\p{Script=Han}$/u.test(last) && /^\p{Script=Han}[ぁ-ん]*$/u.test(b)) return 8;
  if (/\p{Script=Han}$/u.test(a) && han.test(b[0])) return 3;
  return PARTICLE.test(a) ? 0 : 1;
}
/** Cuts a line into phrases short enough to stand on the page: of all ways to cut it, the one that hurts least. Counts are where the words end, how long each phrase is, how long it stays, and where the singer pauses. */
function phrases(chars) {
  // English words are told apart by the spaces, which are not in `chars` any more.
  const parts = chars.reduce((a, c) => { if (!a.length || c[3]) a.push(''); a[a.length - 1] += c[0]; return a; }, []).flatMap(w => [...cutter.segment(w)].map(s => s.segment));
  // The most that a word may be is cut off, or it would not fit.
  const words = parts.flatMap(w => [...w].reduce((a, c, k) => { if (!k || (k % (latin(c) ? MOST : WIDEST) === 0 && !joins(c))) a.push(''); a[a.length - 1] += c; return a; }, []));
  const at = words.reduce((a, w) => [...a, a.at(-1) + [...w].length], [0]), n = words.length, best = [{ cost: 0 }];
  // What a cut before each word costs. A pause makes up for a poor place, but not for the middle of a word. Where the lyrics have a space it is free,
  // unless a particle follows: that was the end of a quote.
  let unit = '';
  const cut = words.map((w, k) => {
    if (!k) { unit = w; return [0, 0]; }
    const c = chars[at[k]], bad = tear(unit, w, words[k - 1]), gap = c[1] - chars[at[k] - 1][1], loose = c[3] === 1 && /^([はがをにへともでのか]|って|には|とは|では|にも|から|けど|のに|まで|なら|だけ)$/.test(w);
    const unitWas = unit;
    unit = bad > 5 && (loose || c[3] !== 1) ? unit + w : w;
    return c[3] === 1 ? loose ? [12, 0] : [0, 5] : [joins(w) || w[0] === 'ー' ? 40 : bad > 5 || (/^た[いく]/.test(w) && /[いきしちにひみりぎじびえけせてねめれげべ]$/.test(unitWas)) ? 20 : bad > 3 ? bad : bad - Math.min(3, Math.max(0, gap - 0.4) * 5), 0];
  });
  const wide = p => p.reduce((a, c, i) => a + (latin(c[0]) ? 0.55 : 1) + (i && c[3] === 2 ? 0.3 : 0), 0);
  for (let e = 1; e <= n; e++) {
    best[e] = { cost: Infinity };
    for (let b = e - 1; b >= 0; b--) {
      const p = chars.slice(at[b], at[e]), w = wide(p), next = chars[at[e]], letters = p.length + p.filter(c => c[3] === 2).length;
      // Short English words sung like a machine gun would each flash by alone, so they gather, over two rows if they have to.
      const rows = p.at(-1)[1] - p[0][1] < 0.8 && p.every(c => latin(c[0]));
      if (b < e - 1 && (rows ? letters >= ROWS : w > WIDEST || letters > MOST)) break;
      const stays = (next?.[1] ?? p.at(-1)[1] + 1) - p[0][1];
      let cost = 0.8 + (rows ? 0 : Math.max(0, w - LONG) * 3) + (w < 2 ? 3 : w < 3 ? 1.5 : 0) + (stays < 0.5 ? 8 : stays < 0.7 ? 2.5 : 0);
      // Kept together over a pause, or over a space the lyrics have there.
      for (let i = 1; i < p.length; i++) cost += Math.min(6, Math.max(0, p[i][1] - p[i - 1][1] - 0.6) * 8);
      for (let k = b + 1; k < e; k++) cost += cut[k][1];
      if (next) cost += Math.max(0, cut[e][0]);
      if (best[b].cost + cost < best[e].cost) best[e] = { cost: best[b].cost + cost, b };
    }
  }
  const out = [];
  for (let e = n; e > 0; e = best[e].b) {
    // `fold`: where it may go on two rows, the best place near its middle.
    const { b } = best[e], p = chars.slice(at[b], at[e]), folds = words.map((_, k) => k).slice(b + 1, e).filter(k => cut[k][0] <= 3), hurts = k => cut[k][0] + Math.abs(at[k] * 2 - at[b] - at[e]) / 2;
    if (folds.length) { const k = folds.reduce((a, k) => hurts(k) < hurts(a) ? k : a); p.fold = at[k] - at[b]; }
    out.unshift(p);
  }
  // The word the singer stays on: one character heard to last much longer than the others, with the next one heard too. At most one a line, none in most.
  // Not before a space, where they may just breathe. shortcut: nobody knows how long the last character lasts, so that one never counts.
  const lasts = chars.slice(1).map((c, i) => (c[1] - chars[i][1]) / chars[i][4]), usual = median([...lasts]);
  const held = lasts.reduce((a, d, i) => chars[i][5] && chars[i + 1][5] && !chars[i + 1][3] && d > Math.max(0.4, usual * 1.8) && !(d <= lasts[a]) ? i : a, -1);
  if (held >= 0 && n > 1) {
    let b = at.findLastIndex(x => x <= held), e = b + 1;
    while (b > 0 && cut[b][0] > 5) b--;
    while (e < n && cut[e][0] > 5) e++;
    const p = out.find(p => p.includes(chars[held]));
    p.big = new Set(chars.slice(at[b], at[e]));
  }
  return out;
}
const splitter = new Intl.Segmenter('ja', { granularity: 'word' }), PLAIN = /^(that|this|with|have|what|when|your|from|just|like|been|were|will|then|than|they|them|there|where|here|about|would|could|should|into|some|don't|it's|i'm|you're)$/i;
/** The word of a line that gets the page to itself, as { p: its phrase, key: which characters }: the one the singer stays on, or else the one that says most. Not in a phrase that is gone too soon to read. */
export function keyWord(run) {
  let best = null;
  for (const p of run) {
    if (p.out - p.at < 0.7) continue;
    const held = p.big && p.big.filter(Boolean).length < 7 ? p.big : null, c = [...p.text], to = [];
    c.forEach((x, i) => { for (const _ of x) to.push(i); });
    for (const { segment: w, index } of held ? [{ segment: c.filter((_, i) => held[i]).join(''), index: 0 }] : splitter.segment(p.text)) {
      const n = [...w].length, count = r => w.match(r)?.length ?? 0, kanji = count(/\p{Script=Han}/gu), kata = count(/[ァ-ヺ]/g), abc = count(/\p{Script=Latin}/gu);
      const says = held ? 20 : n > (abc ? 9 : 6) || PLAIN.test(w) ? 0 : kanji * 1.6 + (kata > 1 ? kata : 0) + (abc > 3 ? abc * 0.5 : 0);
      if (says > (best?.says ?? 0)) { const a = to[index], b = a + n; best = { p, says, key: held ?? c.map((_, i) => i >= a && i < b) }; }
    }
  }
  return best;
}
const MOVES = 8, mark = text => [...text].reduce((a, x) => a * 31 + x.codePointAt(0) >>> 0, 7);
/** The part of the song each line is in, as { seed, move, dir }: a new one starts after a break, and where the chorus starts or ends. A part keeps to one way in, from one side and then the other. The chorus always has the same one, and no other part has that. */
function songParts(lines, chorus, key) {
  const first = lines.findIndex((_, k) => chorus(k)), loud = first < 0 ? null : mark(key(lines[first]));
  let part = null, from = 0;
  return lines.map((l, k) => {
    if (!k || chorus(k) !== chorus(k - 1) || l.chars[0][1] - lines[k - 1].chars.at(-1)[1] > 3) {
      const seed = chorus(k) ? loud : mark(key(l)), free = Array.from({ length: MOVES }, (_, m) => m).filter(m => chorus(k) || (m !== part?.move && m !== (loud === null ? -1 : loud % MOVES)));
      part = { seed, move: chorus(k) ? loud % MOVES : free[seed % free.length] };
      from = k;
    }
    return { ...part, dir: (k - from) % 2 ? -1 : 1 };
  });
}
/** What to show, as [{ text, at, times, out }]: when it starts, when each character is sung, and when it goes. `heard` and `eager` are the model's, `lines` come from align(). `big` says which characters are the word the singer stays on, if there is one. `fold` is where it may go on two rows, `run` all pieces of its line and `nth` which one this is. `lead`: the line right before a chorus. */
export function plan(heard, eager, lines) {
  const parts = c => c.reduce((a, h, i) => { if (!i || h[1] - c[i - 1][1] > 0.8) a.push([]); a.at(-1).push(h); return a; }, []);
  const covered = t => lines.some(({ chars }) => t > chars[0][1] - 1 && t < chars.at(-1)[1] + 1), all = [];
  const add = (part, chorus = false) => {
    const chars = part.flatMap((c, i) => i && (c[3] === 2 || (c[3] === 1 && latin(c[0]) && latin(part[i - 1][0]))) ? [[' ', c[1]], c] : [c]);
    all.push({ text: chars.map(c => c[0]).join(''), at: chars[0][1], times: chars.map(c => c[1]), chorus, big: part.big && !part.every(c => part.big.has(c)) ? chars.map(c => part.big.has(c)) : null, fold: part.fold ? chars.indexOf(part[part.fold]) : 0 });
  };
  // Real lyrics are shown whole. From the model alone, only the words it was sure of, and sounds it heard over and over.
  // The chorus: two lines or more in a row that all come again. One line alone may just be a common one.
  const key = l => l && l.chars.map(c => plain(c[0])).join(''), many = new Map();
  for (const l of lines) many.set(key(l), (many.get(key(l)) ?? 0) + 1);
  const comes = lines.map(l => many.get(key(l)) > 1);
  const chorus = k => !!comes[k] && !!(comes[k - 1] || comes[k + 1]);
  const parted = songParts(lines, chorus, key);
  lines.forEach(({ chars }, k) => {
    const from = all.length;
    phrases(chars).forEach(p => add(p, chorus(k)));
    // Each piece knows its line, so that they can cross the page together.
    all.slice(from).forEach((p, nth, run) => Object.assign(p, { line: k, part: parted[k], nth, run: run.map(p => p.text), lead: !chorus(k) && chorus(k + 1) }));
  });
  const even = (word, at, end) => [...word].map((c, i, a) => [c, at + (end - at) * i / a.length]);
  const chant = p => { const r = repeatIn(p); if (r) for (let i = 0, n = Math.max(1, Math.round(0.6 / ((r.end - r.at) / r.count))); i < r.count; i += n) add(even(r.word.repeat(Math.min(n, r.count - i)).slice(0, 12), r.at + (r.end - r.at) * i / r.count, r.at + (r.end - r.at) * Math.min(1, (i + n) / r.count))); return r; };
  const free = parts(heard).filter(p => !covered(p[0][1]) && !covered(p.at(-1)[1]));
  for (const p of free) { const r = chant(p); for (const w of wordsIn(p, 0, Infinity)) if (!r || w.end < r.at || w.at > r.end) add(even(w.word, w.at, w.end + 0.1)); }
  for (const p of parts(eager)) if (!covered(p[0][1]) && !free.some(f => repeatIn(f) && Math.abs(f[0][1] - p[0][1]) < 4)) chant(p);
  all.sort((a, b) => a.at - b.at);
  const shown = all.map((p, i) => ({ ...p, out: Math.min(all[i + 1]?.at - 0.03 || Infinity, Math.max(p.at + 0.9, p.times.at(-1) + 1.1)) })).filter(p => p.out - p.at > 0.12);
  const byLine = new Map();
  for (const p of shown) if (p.line !== undefined) byLine.set(p.line, [...(byLine.get(p.line) ?? []), p]);
  for (const run of byLine.values()) { const k = keyWord(run); if (k) { k.p.key = k.key; for (const p of run) p.across = true; } }
  return shown;
}

/** Asks again when a site does not answer: after 1 and then 3 seconds, until `found` says another site has it. Not once `most` ms have gone by: a site that hangs would only keep the song waiting. What it refuses (4xx) it will refuse again, except when it says "too many" (429). */
export async function patient(ask, found, rest = [1000, 3000], most = 10000) {
  const began = performance.now();
  for (let i = 0; ; i++) {
    try { return await ask(); } catch (e) {
      if (i >= rest.length || performance.now() - began > most || /^4(?!29)\d\d$/.test(e.message)) throw e;
      if (!found?.aborted) await new Promise(r => { setTimeout(r, rest[i]); found?.addEventListener('abort', r, { once: true }); });
      if (found?.aborted) throw e;
    }
  }
}
/** Asks all `sites` at once for these titles, each site one title after another. Once one of them has something the rest stop trying again, and get `grace` ms to finish. `counts` says which lyrics are good enough for that. Returns what each had, and how many were `down`. */
export async function askAll(sites, names, { pause = 300, grace = 2000, rest, most, counts = () => true } = {}) {
  const found = new AbortController(), late = new AbortController();
  let down = 0;
  const all = await Promise.all(sites.map(async ask => {
    const got = new Map();
    for (const q of names) {
      if (late.signal.aborted) break;
      try { for (const s of await patient(() => ask(q, late.signal), found.signal, rest, most)) got.set(s.id, s); } catch { down++; break; }
      await new Promise(r => setTimeout(r, pause));
    }
    if ([...got.values()].some(counts) && !found.signal.aborted) { found.abort(); setTimeout(() => late.abort(), grace); }
    return [...got.values()];
  }));
  return { all, down };
}

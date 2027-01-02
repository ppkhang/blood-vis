// Looks for lyrics online. Runs in the page and not in the lyrics ear: the speech model blocks that one for so long that answers time out unread.
// Only guessed titles are sent, one after another, as the services ask.
import { titles, sameSong, askAll, linesOf } from './lines.js';

/** Lyrics from lrclib.net, which often has times. */
const until = late => AbortSignal.any([AbortSignal.timeout(10000), late]);
async function lrclib(q, late) {
  const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { headers: { 'Lrclib-Client': 'music-visualizer' }, signal: until(late) });
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).filter(r => !r.instrumental && (r.syncedLyrics || r.plainLyrics)).map(r => ({ id: r.id, name: r.trackName, from: 'LRCLIB', long: r.duration, lines: linesOf(r) }));
}
/** VocaDB, and UtaiteDB for cover singers, which runs on the same software. Songs by their exact name, never with times. */
const vocadb = (host, from) => async (q, late) => {
  const res = await fetch(`https://${host}/api/songs?${new URLSearchParams({ query: q, nameMatchMode: 'Exact', maxResults: 5, sort: 'FavoritedTimes', fields: 'Lyrics', lang: 'Default' })}`, { signal: until(late) });
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).items.flatMap(s => s.lyrics.filter(l => l.translationType === 'Original' && l.value).map(l => ({ id: host + l.id, name: s.name, from, long: s.lengthSeconds, lines: linesOf({ plainLyrics: l.value }) })));
};
/** What every site has for these titles. A site that does not answer is left out and counted in `down`: the others, or the model alone, will do. */
export async function lookUp(name, tag, timed) {
  const names = titles(name, tag);
  // A file takes longer than this to read, so there a slow site costs nothing, and one that hangs is asked once more.
  const { all: found, down } = await askAll([lrclib, vocadb('vocadb.net', 'VocaDB'), vocadb('utaitedb.net', 'UtaiteDB')], names, { grace: timed ? 2000 : 10000, most: timed ? 9000 : 15000, counts: s => sameSong(s.name, names) && (!timed || s.lines[0]?.at != null) });
  // The same lyrics are often there many times over. The first site to have them gets the credit.
  const all = new Map();
  for (const s of found.flat()) { const k = s.lines.map(l => l.text).join('') + (s.lines[0]?.at != null); if (s.lines.length && (all.get(k)?.from ?? s.from) === s.from) all.set(k, s); }
  return { found: [...all.values()], down };
}

// What the page does to whoever is watching. The song only says when. One act at a time, and in between nothing lies on the picture,
// or none of them would count. Nothing here is taken in turn or by chance: if the moment for an act never comes, it never shows.
import { WIDE, STEP } from '../parts.js';

/** In seconds: how long each act lasts at least and at most, and how long until it may come again.
 *  breathe  just look                                    wait     it is held back: you want it             give     all of it at once: there it is
 *  squeeze  walls press on the form, it stays in sight   fooled   it opens, and nothing is there           after    the big moment hangs on
 *  hurt     a hit leaves a cut that heals slowly         crowd    too much at once, then all gone          look     everything else goes away
 *  closer   leans in on the spot that plays              alone    small, on a huge empty page               off      one piece sits wrong, until it clicks
 *  A chorus that is back does what it did the first time: you know this one. */
export const ACTS = {
  breathe: [0, Infinity, 0], wait: [0.4, 6, 20], give: [0.7, 0.9, 0], squeeze: [1.2, 8, 4], fooled: [0.3, 1.6, 45], after: [2.5, 3.5, 0], hurt: [0.5, 4, 8],
  crowd: [0.5, 1.2, 25], look: [0.8, 2.5, 8], closer: [1.2, 5, 10], alone: [2, 8, 15], off: [1.5, 5, 40],
};
/** Ways to hold back, for a chorus that is coming, for drums that come back, and for mild songs. The one used longest ago goes first, so none wears out.
 *  iris   a circle closes on the form     drain  the page runs out to one side     far    the whole page backs away     near   it comes closer and closer
 *  lid    shut from above and below       doors  shut from both sides              count  three panels go out one by one */
const WAYS = { chorus: ['iris', 'drain', 'far', 'near', 'lid'], kick: ['count', 'near', 'doors', 'iris'], mild: ['far', 'iris', 'near'] };
// Left out where the song is mild, and where less flashing is asked for.
const ROUGH = ['squeeze', 'fooled', 'hurt', 'crowd'], FAST = ['fooled', 'hurt', 'crowd'];

/** `log`: every act so far, so that a passage that comes back gets its acts back. */
export const newStage = () => ({ name: 'breathe', at: -9, freeAt: -9, last: {}, log: [], ways: [], due: Infinity });

/**
 * The act for this frame. `m` holds plain facts. Seconds: `due` until what the music is building to, Infinity if nobody knows, `kick` if that is the drums and not a chorus. Happening right now: `first` a chorus starts, `back` the kick
 * returns, `drop`, `gap` the music stopped, `left` the kick went away, `hit` a big one after a rest, `drum` any, `fill` a fast one, `key` the word that matters lands, `enters` the singer after a long rest. Going on: `press` 0 to 1,
 * `holds` one long note, `solo` one instrument alone, `quiet` nothing moves, `wounded` this form has a cut already. `again`: the act this passage had here before, `known`: the passage was heard before.
 */
export function choose(stage, m, now) {
  const { name } = stage, age = now - stage.at, [least, most] = ACTS[name];
  const may = to => !(m.mild && ROUGH.includes(to)) && !(m.calm && FAST.includes(to)) && now - (stage.last[to] ?? -99) >= (to === 'wait' ? m.kick || m.mild ? 30 : 20 : ACTS[to][2] * (m.mild ? 1.5 : m.tier > 5 ? 0.6 : 1));
  const go = (to, more = {}) => {
    if (name !== 'breathe') { stage.last[name] = now; stage.freeAt = now; }
    Object.assign(stage, { name: to, at: now, due: Infinity, spot: null }, more);
    if (to !== 'breathe') stage.log.push({ name: to, at: now, tier: m.tier });
    return stage;
  };
  const holding = name === 'wait' || name === 'squeeze', fresh = now - (stage.last.give ?? -99) > 6, arrives = m.first || (fresh || holding ? m.drop || m.back : false);
  // What was held back comes on the real moment, never on the second it was expected.
  if (arrives && name !== 'give' && (holding || name === 'fooled' || name === 'alone' || m.first || m.drop)) return go('give', { held: name !== 'breathe' && name !== 'after' });
  // The song itself has to do the fooling.
  if (m.gap && holding && age > 0.4 && (name === 'squeeze' || may('fooled'))) return go(may('fooled') ? 'fooled' : 'breathe');
  if (name === 'fooled' && age > least && (m.drum || age > most)) return go('give', { held: true });
  if (name === 'give') return age > least ? go(m.tier > 3 && !m.mild ? 'after' : 'breathe') : stage;
  if (name === 'wait') {
    // Lyrics get better while the song plays, so the moment may move. If it never comes, the page opens again quietly.
    if (m.due < Infinity) stage.due = now + m.due;
    return age > most || now > stage.due + 0.3 ? go('breathe') : stage;
  }
  // These may cut in on anything that is not holding back.
  if (m.due > 1 && m.due < 3.2 && m.tier && name !== 'alone' && may('wait')) {
    const way = WAYS[m.mild ? 'mild' : m.kick ? 'kick' : 'chorus'].reduce((a, b) => stage.ways.lastIndexOf(b) < stage.ways.lastIndexOf(a) ? b : a);
    stage.ways.push(way);
    return go('wait', { due: now + m.due, long: m.due, way });
  }
  if (name === 'squeeze' && m.press < 0.2 && age > least) return go('breathe');
  if (name !== 'squeeze' && m.press > 0.35 && m.tier && may('squeeze') && (name === 'breathe' || age > least)) return go('squeeze');
  if (m.again && m.again !== name && !holding && (name === 'breathe' || age > least)) return go(m.again);
  if (!m.known && m.hit && !m.wounded && !(m.due < 3.4) && m.tier > 2 && name !== 'squeeze' && name !== 'crowd' && (name === 'breathe' || name === 'after' || age > least) && may('hurt')) return go('hurt');
  const over = { after: false, hurt: m.turned, crowd: m.hit || (m.drum && age > 0.8), look: m.gone, closer: !m.holds && !m.solo, alone: false, off: m.drum || m.opened }[name];
  if (name !== 'breathe') return age > most || (over && age > least) ? go('breathe') : stage;
  // A rest between acts, longer where the music is calm. A word that matters may break it.
  if (m.known || m.gap || now - stage.freeAt < (m.mild ? 6 : m.tier > 5 ? 1.2 : m.tier > 3 ? 2 : 3.5) * (m.key ? 0.5 : 1)) return stage;
  const free = [['crowd', m.fill && m.tier > 3], ['alone', m.left && m.tier && !(m.due < 3.2)], ['look', m.key || m.enters], ['closer', (m.holds || m.solo) && m.tier < 5], ['off', m.quiet && m.tier && m.tier < 4]].find(([to, on]) => on && may(to));
  return free ? go(free[0]) : stage;
}

/** Seconds until the kick comes in for good in a song that was taken apart, with three more right behind it, if it has been gone for `rest` seconds. Or Infinity. */
export function returns(song, rest = 2.5, far = 3.2) {
  const hit = i => song.heard[i * WIDE.length] > 0, steps = x => Math.round(x / STEP);
  for (let k = 0; k < steps(rest); k++) if (hit(song.last - k)) return Infinity;
  for (let d = 1; d <= steps(far); d++) if (hit(song.last + d)) { let more = 0; for (let k = 1; k <= steps(2.5); k++) if (hit(song.last + d + k)) more++; return more > 2 ? d * STEP : Infinity; }
  return Infinity;
}

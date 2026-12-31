// The windows on the page as a band. Each one follows one part of the music and moves its own way, closes when that part
// stops, steps back for whoever leads, and learns the drum pattern well enough to wind up before a hit.
export const PARTS = ['voice', 'kick', 'snare', 'guitar', 'bass', 'hat'];
const each = v => Object.fromEntries(PARTS.map(p => [p, v]));
const FADE = { voice: 6, kick: 14, snare: 14, guitar: 10, bass: 6, hat: 20 }, STAY = { kick: 1.5, snare: 2, guitar: 1.5, hat: 1.5 };

/** `here`: how much a part plays right now. `seen`: how much of the song it has been. `pulse`: its last hit, dying away. `front`: how far it leads or steps back.
 *  `habit`: how often kick and snare land on each sixteenth of the bar. `windup`: 0 to 1 as an expected hit comes closer. */
export const newBand = () => ({ here: each(0), seen: each(0), pulse: each(0), open: each(0), front: each(0), lead: '', pitch: 0, side: 1, hop: 0, beat: 0, phase: 0, step: -1, marks: [[], []], habit: [new Array(16).fill(0), new Array(16).fill(0)], windup: [0, 0] });

/** One frame. In `m`, kick, snare, guitar and hat say how hard each was just hit (0: not), voice and bass are levels, pitch is -1 to 1. `phase`: how far into the beat, or null without a tempo. */
export function listen(b, m, phase, dt) {
  const near = (v, to, rate) => v + (to - v) * Math.min(1, dt * rate);
  for (const p of PARTS) {
    const level = !STAY[p], v = m[p];
    b.here[p] = level ? near(b.here[p], v, v > b.here[p] ? 12 : 0.8) : v > 0.2 ? 1 : b.here[p] * Math.exp(-dt / STAY[p]);
    b.seen[p] = near(b.seen[p], b.here[p], 0.12);
    b.pulse[p] = level ? near(b.pulse[p], v, FADE[p]) : Math.max(b.pulse[p] * Math.exp(-dt * FADE[p]), v);
  }
  if (m.snare > 0.2) b.side = -b.side;
  if (m.hat > 0.2) b.hop = (b.hop + 1) % 4;
  b.pitch = near(b.pitch, m.pitch, 10);
  // The singer leads. In their rests a guitar may.
  b.lead = b.here.voice > 0.4 ? 'voice' : b.here.guitar > 0.5 ? 'guitar' : '';
  for (const p of PARTS) {
    b.front[p] = near(b.front[p], !b.lead ? 0 : p === b.lead ? 1 : -0.5, 5);
    const on = b.here[p] > (b.open[p] > 0.5 ? 0.15 : 0.3);
    b.open[p] = near(b.open[p], on ? 1 : 0, on ? 16 : 7);
  }
  b.windup = [0, 0];
  if (phase === null) { b.step = -1; return; }
  if (phase < b.phase - 0.5) b.beat++;
  b.phase = phase;
  const at = (b.beat + phase) * 4, step = Math.floor(at);
  [m.kick, m.snare].forEach((v, k) => { if (v > 0.2) b.marks[k][Math.round(at) % 16] = 1; });
  if (step !== b.step) {
    // A sixteenth is over once the next one starts. A hit in its second half already counted for the next.
    if (step === b.step + 1) b.habit.forEach((h, k) => { const i = b.step % 16; h[i] += ((b.marks[k][i] ?? 0) - h[i]) * 0.34; b.marks[k][i] = 0; });
    b.step = step;
  }
  // Three bars of the same are enough to expect it.
  b.windup = b.habit.map((h, k) => h[(step + 1) % 16] > 0.6 && !b.marks[k][(step + 1) % 16] ? (at - step) ** 2 : 0);
}

/** Who gets which window, biggest first for whoever is most present. Only parts that are playing get one. */
export function seat(b, sizes) {
  const rank = p => b.here[p] + b.seen[p] + (p === b.lead ? 2 : 0);
  let players = PARTS.filter(p => b.here[p] > 0.3).sort((x, y) => rank(y) - rank(x));
  if (!players.length) players = ['bass'];
  const seats = [];
  sizes.map((s, i) => [s, i]).sort((x, y) => y[0] - x[0]).forEach(([, i], n) => { seats[i] = players[n % players.length]; });
  return seats;
}

/** How a part moves its window: sideways, up, wider, taller. */
export function move(b, part) {
  const p = b.pulse[part], [kick, snare] = b.windup, grow = 1 + b.front[part] * 0.22;
  const [x, y, w, h] = {
    voice: [0, b.pitch * 0.07 * p, 1 + p * 0.12, 1 + p * 0.12],         // rises and falls with the tune
    kick: [0, kick * 0.03 - p * 0.06, 1 + p * 0.16, 1 - p * 0.2],       // lifts, then drops and flattens
    snare: [b.side * (p * 0.07 + snare * 0.025), 0, 1 - snare * 0.12, 1], // draws in, then whips to the other side
    guitar: [p * 0.03, p * 0.03, 1 + p * 0.3, 1 - p * 0.12],            // stretches with every stroke
    bass: [0, -p * 0.02, 1 + p * 0.1, 1 + p * 0.1],                     // breathes
    hat: [[0, 0.02, 0.02, 0][b.hop], [0, 0, 0.02, 0.02][b.hop], 1, 1],  // ticks round a small square
  }[part];
  return [x, y, w * grow, h * grow];
}

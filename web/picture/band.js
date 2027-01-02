// The players as the picture needs them: who leads, and what the drums are about to do. It learns their pattern well enough to wind up before a hit.
const STAY = 1.5;

/** `here`: how much singer and guitar play right now. `lead`: who of them leads. `habit`: how often kick and snare land on each sixteenth of the bar. `windup`: 0 to 1 as an expected hit comes closer. */
export const newBand = () => ({ here: { voice: 0, guitar: 0 }, lead: '', beat: 0, phase: 0, step: -1, marks: [[], []], habit: [new Array(16).fill(0), new Array(16).fill(0)], windup: [0, 0] });

/** One frame. In `m`, kick, snare and guitar say how hard each was just hit (0: not), and voice is a level. `phase`: how far into the beat, or null without a tempo. */
export function listen(b, m, phase, dt) {
  b.here.voice += (m.voice - b.here.voice) * Math.min(1, dt * (m.voice > b.here.voice ? 12 : 0.8));
  b.here.guitar = m.guitar > 0.2 ? 1 : b.here.guitar * Math.exp(-dt / STAY);
  // The singer leads. In their rests a guitar may.
  b.lead = b.here.voice > 0.4 ? 'voice' : b.here.guitar > 0.5 ? 'guitar' : '';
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

// Remembers how the song has sounded, to notice when a passage comes back.
const EVERY = 0.1, SPAN = 30, LONGEST = 3000, NEAREST = 100, ALIKE = 0.9, STILL = 0.84;
export const newMemory = () => ({ wait: 0, past: [], ago: 0, look: 0 });

/** One frame. `notes`: strength of the 12 notes of the scale. `bands`: 32 bands, low to high. */
export function remember(m, notes, bands, dt) {
  m.wait -= dt;
  if (m.wait > 0) return;
  m.wait += EVERY;
  const groups = Array.from({ length: 8 }, (_, g) => bands.slice(g * 4, g * 4 + 4).reduce((a, b) => a + b, 0) / 4);
  // Each half only counts by its shape, so the same passage played louder is still the same.
  m.past.push([notes, groups].flatMap(v => { const mid = v.reduce((a, b) => a + b, 0) / v.length, long = Math.hypot(...v.map(x => x - mid)); return Array.from(v, x => long > 1e-6 ? (x - mid) / long : 0); }));
  // shortcut: five minutes, then the oldest is forgotten. Longer sets would need a coarser memory.
  if (m.past.length > LONGEST) m.past.shift();
}

/** How alike the last 3 s and those `lag` steps before are, up to 1. */
function alike(m, lag) {
  const n = m.past.length;
  if (lag < SPAN || lag + SPAN > n) return 0;
  let sum = 0;
  for (let i = 1; i <= SPAN; i++) {
    const a = m.past[n - i], b = m.past[n - i - lag];
    for (let k = 0; k < 20; k++) sum += a[k] * b[k];
    if (i === 6 && sum < 8) return 0; // nowhere near, most are not
  }
  return sum / SPAN / 2;
}

/** Seconds ago that this passage was heard before, or 0. Keeps to the one it found while that still fits. Call it every frame. */
export function recall(m, dt) {
  m.look -= dt;
  if (m.look > 0) return m.ago;
  m.look = 0.3;
  const lag = Math.round(m.ago / EVERY);
  if (lag && alike(m, lag) > STILL) return m.ago;
  let best = ALIKE;
  m.ago = 0;
  // The best match wins, not the latest: a riff also repeats inside its own chorus, and following that
  // would show one scene over and over. So nothing nearer than 10 s counts.
  for (let l = NEAREST; l + SPAN <= m.past.length; l++) { const v = alike(m, l); if (v > best + 0.002) { best = v; m.ago = l * EVERY; } }
  return m.ago;
}

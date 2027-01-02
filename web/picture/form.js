// The song picks the form (Blood), the beat cuts between layouts (here).
import { analyser, lyrics, songTime, mild, drive, parts, kinds } from '../sound.js';
import { BODIES, cast, note } from '../shapes.js';
import { put, ahead, CRASH, BASSED, DEEP, LOWS, STRUCK, STAYS, TENS, SLOTS } from '../parts.js';
import * as words from '../lyrics/words.js';
import { newBand, listen } from './band.js';
import { newStage, choose, returns } from './acts.js';
import { newMemory, remember, recall } from './memory.js';
import { songName } from '../sound.js';
import { called, where } from '../lyrics/lines.js';

const KICK = 0, SNARE = 1, HAT = 2, DROP = 5, BANDS = 1168, HITS = 1312, FULL = 36, BUSY = 37, BRIGHT = 38, BASS = 39, FORM = 44;
const NOTE = 48, PITCH = 49, CHORD = 50, BUILD = 51, GAP = 52, BPM = 53, BEAT = 54, HUSH = 56, POWER = 43, TIER = 13, LEVEL = 3, LEAD = 17, BENT = 18, HOLDS = 19, VOICE = 25, SHIFT = 26, STRAIN = 27, PHRASE = 10, MOVED = 11, STROKE = 12, WEIGHT = 32, SCENE = 34, BREAK = 33, RIFF = 21, PHASE = 55;
const STATE = 2402, BINS = 1024, ASKS = 85, FLOATS = 258048, VERTS = FLOATS / 4, MAX = 12;
// The bodies the steps below mention. All of them, and what each is for, are in shapes.js.
const FLOWER = 1, MACHINE = 2, BLADE = 3, CITY = 4, WAVE = 6, RIBBON = 7;
const $ = id => document.getElementById(id), canvas = $('c'), calm = $('calm');
calm.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)];

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = m => { $('note').textContent = m; throw new Error(m); };
if (!gl) fail('This browser cannot draw this (it needs WebGL 2).');

// Four flat colours per page: ground, main, second, spark.
const hex = s => s.split(' ').flatMap(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
// One set per step of intensity: black, pale, warm, plain, acid, poison, burning, gold.
const INKS = [
  ['000000 f4f4f4 ff2f8e 5a5a66', '000000 ffffff 3a6bff ff3050'],
  ['f2f0ee f08bdc 6fb8ff 7df0b4', 'f08bdc ffffff 5fb4ff 1a1020', '7f7bff 9dffc8 f4f4f4 ff7bd0'],
  ['ffd9a0 1b1464 ff5a3c 00a58e', '123c3a ffb86b f4efe0 ff5f7e', 'e4dcff 2b1055 ff8a00 00b3a4'],
  ['d8d6da 0a14ff ff3fd0 000000', 'f2f2f2 000000 ff0a1e 0000ff', '101418 7fe0ff f2f2f2 3a5bff', 'ffffff 6a00ff 00c98a 000000'],
  ['c8ff00 000000 0a14ff ffffff', 'ff5a00 000000 f4f4f4 00e5ff', '0a14ff d8ff3a f2f2f2 000000', '6a00ff f4f4f4 00ffb2 000000', '00d26a 000000 ffffff ff2fd0'],
  ['1a0033 ff2fd0 c8ff00 ffffff', 'ff2a00 ffe1d6 1200ff 000000', '00291f 00ff9d ff4d00 f4f4f4'],
  ['0000ff ffffff ff0a1e a8ff00', 'ff0f5f f4f4f4 000000 5dffb0', '050507 ff0a1e ffffff c8ff00', 'ff0a1e ffffff 000000 ffe600'],
  ['000000 ffd400 ffffff 6a2bff', 'ffc400 000000 5a00ff ffffff'],
].map(set => set.map(hex));
// One job each, always the same, so the eye can learn it.
// The singer decides when things change:
//   a new line: next layout and camera   up or down in their range: new colours   back after a rest: new form
//   the form also leans a little with height, slides, held notes and strain. With nobody singing, bars and chords take over.
// Drums and guitars are the force:
//   kick: squashes, punches at you       snare: whips sideways      each pitch range: its own strips jump
//   a big drum, or a stroke of heavy picking: slams the form flat and wide
//   the kick leaves: next page           it comes back or doubles up: new form    a fill lands: next page
//   near silence: the last form hangs in drifting pieces, and gathers as the sound comes back
//   build-up: it closes in               drop: loud music shatters                louder or quieter part: new form
// What lies on top of the form is there for the person watching (acts.js): one thing at a time, and most of the time nothing.
// Louder is closer and faster, with shorter rests in between. `prints`: how the form is drawn, in turn from form to form; one set per song and step.
// `mix`: the second body that grows into the first towards the top of the step, and how much of it.
const STEPS = [
  { name: 'STILL', prints: [[0, 0]], plans: ['full'], beats: 16, pages: 9 },
  { name: 'CALM', mix: { [FLOWER]: [RIBBON, 0.25], [RIBBON]: [FLOWER, 0.3] }, prints: [[2, 3], [8, 3]], beats: 16, pages: 4 },
  { name: 'SWING', mix: { [RIBBON]: [CITY, 0.35], [MACHINE]: [FLOWER, 0.45] }, prints: [[8, 5, 3], [4, 3, 5]], beats: 16, pages: 4 },
  { name: 'LIVE', mix: { [MACHINE]: [CITY, 0.25], [CITY]: [MACHINE, 0.25], [RIBBON]: [WAVE, 0.25] }, prints: [[0, 3, 5], [0, 5, 4]], beats: 16, pages: 4 },
  { name: 'HARD', mix: { [CITY]: [WAVE, 0.3], [WAVE]: [CITY, 0.3], [MACHINE]: [BLADE, 0.25] }, prints: [[0, 5, 4], [4, 0, 5], [0, 8, 1]], beats: 12, pages: 5 },
  { name: 'HEAVY', mix: { [CITY]: [BLADE, 0.4], [WAVE]: [BLADE, 0.4], [MACHINE]: [BLADE, 0.4] }, prints: [[0, 7, 3], [8, 0, 7], [0, 1, 9]], beats: 8, pages: 5 },
  { name: 'MAX', mix: { [BLADE]: [CITY, 0.2], [WAVE]: [BLADE, 0.25] }, prints: [[0, 5, 9, 4], [0, 9, 8, 1], [0, 4, 5, 9]], beats: 8, pages: 6 },
  { name: 'PEAK', mix: { [BLADE]: [MACHINE, 0.3] }, prints: [[0, 3, 1], [0, 9, 3]], beats: 16, pages: 9 },
];
// Mild songs have a look of their own: one soft body at a time on a quiet page, printed in lines that shake like strings when
// the guitar is struck. A new line of singing glides on to the next view, nothing glitches, and all eight steps fit into the first four.
const MILD = [
  STEPS[0],
  { name: 'CALM', prints: [[12, 12]], beats: 32, pages: 3 },
  { name: 'SWING', mix: { [FLOWER]: [RIBBON, 0.3], [WAVE]: [RIBBON, 0.25] }, prints: [[12, 8, 12]], beats: 32, pages: 3 },
  { name: 'LIVE', mix: { [WAVE]: [FLOWER, 0.3], [RIBBON]: [WAVE, 0.35], [FLOWER]: [RIBBON, 0.45] }, prints: [[12, 8, 3]], beats: 32, pages: 3 },
];
const DUSK = ['f3e9dc 2b3a55 d9785f 8fa89b', '1d2438 f1dfc3 d98a6a 7fa3b5', 'dfe5dd 37474f c2607a d9a441', '2a1f2d eec9b0 b5657b 8fb0a9'].map(hex);
const steps = () => mild ? MILD : STEPS;
// Where each step begins in Blood's exact intensity, the same as `edges` in vis.blood.
const EDGES = [0, 0.12, 0.26, 0.4, 0.54, 0.68, 0.8, 0.9, 1];
// The top step hits less per drum: it fills the screen, so a slam there moves all of it.
// What grows with the exact intensity, given for the middle of each step and sliding in between, so a step is a range and not one setting.
const DIALS = {
  far: [3.6, 3.7, 3.35, 3, 2.6, 2.25, 1.95, 1.5], punch: [0, 0.03, 0.07, 0.11, 0.13, 0.15, 0.15, 0.08], force: [0, 0, 0.25, 0.6, 0.85, 1.1, 1.4, 1], reach: [0.6, 0.5, 0.6, 0.7, 0.8, 0.8, 0.8, 0.4],
  spin: [0.2, 0.3, 0.3, 0.3, 0.4, 0.45, 0.5, 0.6], rest: [0.3, 0.35, 0.28, 0.27, 0.3, 0.33, 0.34, 0.4], rush: [0, 0.8, 1.5, 2.6, 3.3, 4.8, 6.5, 4],
  jolt: [0.3, 0.6, 0.9, 1.1, 1.05, 1, 0.8, 0.35], play: [0.6, 0.8, 1, 1.2, 1.1, 1, 0.9, 1], burst: [0, 0, 0.15, 0.45, 0.8, 1.2, 1.6, 1], loud: [0, 1, 1.5, 2.2, 2.8, 3.4, 4, 4.4],
};
// `heat` is the place on that line, `within` how far through its step the music is, 0 to 1, and `rule` this frame's settings.
// `rise` follows `within` smoothly and drives what can be seen building up inside a step: a second body, echoes
// behind the form, a fourth colour, coarser print, thicker frames, more tilt.
let heat = 0, within = 0, rise = 0, grain = 1, rule = { ...STEPS[0], loud: DIALS.loud[0] };
const LIVE = 3, HARD = 4, MOST = 6;

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) fail(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) fail(gl.getProgramInfoLog(p));
  const at = {};
  return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
}
// Draws the form as data, not colour: red light, green lines, blue gradient, alpha where it is.
const solid = program(`
  layout(location = 0) in vec4 pos; uniform mat4 cam; uniform float hits[10]; uniform vec4 voice; uniform vec2 drift; uniform int inside; flat out float hot;
  out vec3 at; out vec2 cell; flat out float tag;
  uniform float fill;
  void main() {
    // A scene fills up strip by strip, in no order the eye could guess. Each flies in from further out and stops dead.
    float due = fract(sin(floor(pos.w) * 91.7 + 3.1) * 437.58) * .88, near = clamp((fill - due) / .1, 0., 1.);
    if (near <= 0.) { gl_Position = vec4(2, 2, 2, 1); return; }
    // The singer bends whatever body is on show. x: high stretches it tall, low presses it flat. y: twist. z: open. w: jagged.
    vec3 p = pos.xyz * (inside == 1 ? 1. : 1. + (1. - near) * (1. - near) * .7);
    float a = voice.y * (inside == 1 ? p.z * .35 : p.y);
    mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
    if (inside == 1) p.xy = r * p.xy * (1. - .22 * voice.x + .15 * voice.z);
    else {
      p.xz = r * p.xz * (1. - .25 * voice.x);
      p.y *= 1. + .55 * voice.x;
      p *= 1. + .25 * voice.z + voice.w * (fract(pos.w) - .4) * .6;
    }
    // x: how far each loose piece wanders. y: the time.
    p += drift.x * sin(drift.y * .5 + fract(pos.w) * vec3(40, 60, 80));
    gl_Position = cam * vec4(p, 1);
    at = p; tag = pos.w; hot = hits[int(tag) * 10 / 56];
    int k = gl_VertexID % 6;
    cell = vec2(k == 2 || k == 3 || k == 5, k == 1 || k == 4 || k == 5);
  }`, `
  in vec3 at; in vec2 cell; flat in float tag, hot; out vec4 o; uniform vec3 eye; uniform vec2 drift;
  void main() {
    vec3 n = normalize(cross(dFdx(at), dFdy(at)));
    float l = abs(dot(n, normalize(vec3(.5, .8, .35)))) * .75 + pow(abs(dot(n, normalize(eye - at))), 4.) * .25;
    vec2 e = min(cell, 1. - cell) / fwidth(cell);
    // Strips that were just hit light up. Loose pieces lose their outline, which would cover all of a small one.
    o = vec4(max(l + (fract(tag) - .5) * .12, hot * .6), (1. - smoothstep(.6, 1.4, min(e.x, e.y))) * max(0., 1. - drift.x * 13.), fract(length(at) * .28 + tag * .013), 1);
  }`);
// The lyrics, one box a character. Red is 1 for the front, 0.5 for the shadow and 0.25 for what has the colour of the page: letters in boxes, and the inside of outlines.
const glyph = program(`
  layout(location = 0) in vec4 at; layout(location = 1) in vec4 cell; layout(location = 2) in vec2 lean; uniform float roll, wide; out vec2 uv; flat out float side;
  void main() {
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1), q = (k - .5) * at.zw;
    q.x += q.y * lean.y;
    vec2 p = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * (at.xy + mat2(cos(lean.x), sin(lean.x), -sin(lean.x), cos(lean.x)) * q);
    uv = vec2(mix(cell.x, cell.y, k.x), (1. - k.y + cell.w) / 3.);
    side = cell.z;
    gl_Position = vec4(p.x * 2. / wide, p.y * 2., 0, 1);
  }`, `in vec2 uv; flat in float side; uniform sampler2D sheet; out vec4 o; void main() { vec4 t = texture(sheet, uv); if (t.a < .5) discard; o = vec4(t.r > .5 ? .25 : side, 0, 0, 1); }`);
const FULLSCREEN = `out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0, 1); }`;
const page = program(FULLSCREEN, `
  in vec2 uv; out vec4 o;
  uniform sampler2D form, before; uniform vec2 res; uniform vec3 ink[4]; uniform vec4 box[${MAX}], look[${MAX}]; uniform float kind[${MAX}], shift[${MAX}];
  uniform int boxes; uniform float tick, seed, force; uniform vec2 glitch[2]; uniform sampler2D words; uniform float wordOn, grain, frame; uniform vec2 echo, pluck; uniform float wipe;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec4 get(vec2 q) { return textureLod(form, vec2(q.x * res.y / res.x, q.y) + .5, 0.); }
  // The ink for a job (0 ground, 1 main, 2 second, 3 spark) in a window. Windows 0 to 3 start at another ink each. 4 is the page with ground and main swapped.
  vec3 tone(int k, int n) { return ink[k < 4 ? (k + n) % 4 : n < 2 ? 1 - n : n]; }
  vec3 tones(vec4 f, int k) {
    // The fourth colour only where the light hits hardest: on the whole dark side it made one more big block.
    // The third only in a thin band of light: forms of big flat tiles turned whole walls of it into a third block.
    vec3 c = tone(k, f.r > .93 ? 3 : f.r > .74 || f.r < .62 ? 1 : 2);
    return mix(mix(tone(k, 0), c, f.a), tone(k, 0), f.g * f.a * .8);
  }
  vec3 paint(vec2 q, int m, int k) {
    if (m == 1) { // one-bit print
      vec4 f = get(q); vec2 d = floor(gl_FragCoord.xy / 2.);
      float bayer = (mod(d.x, 2.) * 2. + mod(d.y, 2.) * 3. - 4. * mod(d.x, 2.) * mod(d.y, 2.) + .5) / 4.;
      return f.a > .5 && f.r > .25 + bayer * .5 ? tone(k, 1) : tone(k, 0);
    }
    if (m == 2) { // foil
      vec4 f = get(q); vec3 c = .72 + .28 * cos(6.283 * (f.b * 1.6 + f.r * .7 + vec3(0, .33, .62)));
      c = mix(c, vec3(1), step(.86, f.r));
      return mix(tone(k, 0), c, f.a);
    }
    if (m == 3) { vec4 f = get(q); return mix(tone(k, 0), tone(k, 1), f.g * f.a); } // wires
    if (m == 4) { // halftone dots
      mat2 t = mat2(.8, .6, -.6, .8); float z = 46. * grain; vec2 d = t * q * z, n = floor(d) + .5; vec4 f = get(n / z * t);
      return length(d - n) < f.a * (.2 + f.r * .5) ? tone(k, 1) : tone(k, 0);
    }
    if (m == 7) { // made of little signs
      vec2 z = vec2(52, 34) * grain, d = q * z, n = floor(d), e = floor(fract(d) * vec2(5, 7)); vec4 f = get((n + .5) / z);
      bool on = e.x < 4. && e.y < 6. && hash(vec2(min(e.x, 3. - e.x), e.y) + floor(f.r * 9.) * 7.) < .55;
      return f.a > .5 && on ? tone(k, f.r > .7 ? 3 : 1) : tone(k, 0);
    }
    if (m == 8) { vec4 f = get(q); return f.a > .5 ? tone(k, fract(f.b * 12. * grain) < .5 ? 1 : 2) : tone(k, 0); } // contour bands
    if (m == 9) return tones(get((floor(q * 26. * grain) + .5) / 26. / grain), k); // big pixels
    if (m == 12) { // strings: thicker where the light falls, a few run on across the page
      float shake = pluck.x * .007 * sin(pluck.y + floor(q.y * 9.) * 2.) * sin(q.x * 7.);
      vec4 f = get(q + vec2(0, shake)); float y = (q.y + shake + f.b * f.a * .05) * 64., d = abs(fract(y) - .5) * 2., w = fwidth(q.y) * 128.;
      vec3 c = mix(tone(k, 0), f.r > .62 ? tone(k, 2) : tone(k, 1), f.a * smoothstep(-w, w, .22 + .7 * f.r - d));
      float s = abs(fract((q.y + shake * 2.) * 9.) - .5) / 9.;
      return mix(c, tone(k, 3), (1. - f.a) * (1. - smoothstep(.0008, .0008 + fwidth(q.y), s)));
    }
    if (m == 5) return get(q).a > .5 ? tone(k, 1) : tone(k, 0); // cut-out
    if (m == 6) { // light: glow on the ground colour
      vec4 f = get(q); vec3 c = tone(k, 0) + tone(k, 1) * f.a;
      float spin = hash(gl_FragCoord.xy + tick) * 6.283;
      for (int i = 1; i < 18; i++) { float w = float(i) / 18., r = w * w * .22 * (.5 + hash(gl_FragCoord.yx + float(i) + tick)); c += mix(tone(k, 1), tone(k, 2), w) * get(q + vec2(cos(spin + float(i) * 2.4), sin(spin + float(i) * 2.4)) * r).a * .11; }
      return c;
    }
    return tones(get(q), k);
  }
  // Every glitch moves whole pieces in one jump, and s picks which pieces.
  vec2 bend(vec2 q, int m, float s) {
    if (m == 2) { float n = floor(q.x * 9.); if (hash(vec2(n, s)) < .25 + .3 * force) q.y += (floor(hash(vec2(s, n)) * 4.) - 1.5) * .16 * force; } // columns up and down
    if (m == 9) { float n = floor(dot(q, vec2(.8, .6)) * 6.); if (hash(vec2(n, s)) < .5) q += vec2(-.6, .8) * (floor(hash(vec2(s, n)) * 3.) - 1.) * .24; } // diagonal cuts
    return q;
  }
  void main() {
    vec2 q = (gl_FragCoord.xy - .5 * res) / res.y, whole = q;
    // A new scene wipes the old one away in bars of uneven width. New words show through at once.
    float bar = floor(whole.x * 23. + 3. * sin(floor(whole.x * 9.) * 4.7));
    if (hash(vec2(bar, floor(seed) + 31.)) < wipe && !(wordOn > .5 && textureLod(words, vec2(whole.x * res.y / res.x, whole.y) + .5, 0.).a > .5)) { o = texelFetch(before, ivec2(gl_FragCoord.xy), 0); return; }
    vec2 torn = vec2(0);
    for (int i = 0; i < 2; i++) {
      int m = int(glitch[i].x); float s = glitch[i].y;
      vec2 was = q;
      q = bend(q, m, s);
      // Hard cuts go through the lyrics too, half as far, so they can still be read.
      torn += (q - was) * .5;
    }
    // Only the front window is painted, and textures are read without mip levels: both matter on built-in graphics chips.
    vec3 c = ink[0]; int top = -1; float rim = 0.;
    for (int i = 0; i < boxes; i++) {
      vec2 e = q - box[i].xy; int cut = int(look[i].w);
      if (cut == 2) e.x += e.y * .6;
      vec2 d = abs(e) - box[i].zw; float in_ = cut == 1 ? length(e) - box[i].z : cut == 3 ? abs(e.x) + abs(e.y) - box[i].z : max(d.x, d.y);
      if (in_ < 0.) { top = i; rim = in_; }
    }
    // The page is a window as well, with its edge out of sight while it is open. 4: a piece without an edge.
    if (top >= 0 && rim > -frame && int(look[top].w) != 4) c = tone(int(shift[top]), 1);
    else if (top >= 0) c = paint((q - box[top].xy) * look[top].x + look[top].yz, int(kind[top]), int(shift[top]));
    // Bigger flat copies of the form behind it, on the page itself only.
    if (top == 0 && echo.x > 0. && int(kind[0]) != 6) {
      vec2 p = (q - box[0].xy) * look[0].x + look[0].yz;
      if (get(p).a < .5) c = mix(c, ink[1], get(p * .78).a > .5 ? .32 * echo.x : get(p * .6).a > .5 ? .16 * echo.y : 0.);
    }
    // Lyrics are printed anew in each window: its ground colour around them, and on it the ink that stands out most. A thick edge keeps them readable on anything.
    // The form stands between them and their shadow, but the deep one of the chorus is always whole.
    if (wordOn > .5) {
      vec2 spot = whole + torn, at = vec2(spot.x * res.y / res.x, spot.y) + .5; vec4 w = textureLod(words, at, 0.); float edge = 0.;
      int k = top < 0 ? 0 : shift[top] > 3.5 ? 1 : int(shift[top]), far = k, mid = k; float most = -1., less = -1.;
      for (int i = 0; i < 4; i++) { float d = abs(dot(ink[i] - ink[k], vec3(.3, .6, .1))); if (i == k) continue; if (d > most) { less = most; mid = far; most = d; far = i; } else if (d > less && ink[i] != ink[far]) { less = d; mid = i; } }
      bool behind = wordOn < 1.5 && top >= 0 && get((q - box[top].xy) * look[top].x + look[top].yz).a > .5;
      for (int i = 0; i < 8; i++) { vec4 e = textureLod(words, at + vec2(cos(float(i) * .785) * res.y / res.x, sin(float(i) * .785)) * .011, 0.); edge = max(edge, behind ? step(.75, e.r) : e.a); }
      bool own = w.a > .5 && w.r < .4;
      if (w.r > .75) c = ink[far]; else if (w.a > .5 && !own && !behind) c = ink[mid]; else if (edge > .5 || own) c = ink[k];
    }
    o = vec4(c, 1);
  }`);
const show = program(FULLSCREEN, `
  in vec2 uv; out vec4 o; uniform sampler2D page, type, words; uniform float split, wordOn; uniform vec2 res;
  void main() {
    vec2 d = vec2(split, 0);
    vec3 c = vec3(texture(page, uv + d).r, texture(page, uv).g, texture(page, uv - d).b);
    vec4 n = texture(type, vec2(uv.x, 1. - uv.y)); float t = n.a;
    // It makes room for the lyrics.
    if (wordOn > .5 && t > 0.) for (int i = 0; i < 9; i++) if (textureLod(words, uv + (vec2(i % 3, i / 3) - 1.) * vec2(.008, .014), 0.).a > .5) t = 0.;
    // Lettering turns black or white, whichever can be read on what is behind it.
    // On busy prints that changes inside one letter, so what matters comes white on a black box: red in the lettering is the box, green the letters on it.
    c = mix(c, vec3(n.r > .5 ? n.g : dot(c, vec3(.3, .6, .1)) > .45 ? 0. : 1.), t);
    o = vec4(c, 1);
  }`);

const texture = (w, h, format = gl.RGBA8) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); return t; };
const target = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
const type = document.createElement('canvas'), g = type.getContext('2d');
let W, H, made = [], smooth, formTex, formTo, wordTex, wordTo, pages, pageTo, typeTex;
// How much of the full resolution is drawn. Late frames pile up, and then the picture runs behind the music.
let sharp = 1;
function resize() {
  const d = Math.min(1.5, devicePixelRatio) * sharp;
  W = canvas.width = type.width = Math.max(1, Math.round(innerWidth * d));
  H = canvas.height = type.height = Math.max(1, Math.round(innerHeight * d));
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  made.forEach(([kind, x]) => gl['delete' + kind](x));
  smooth = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
  const rb = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, a]) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 2, f, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; });
  formTex = texture(W, H);
  wordTex = texture(W, H);
  pages = [texture(W, H), texture(W, H)];
  typeTex = texture(W, H);
  formTo = target(formTex);
  wordTo = target(wordTex);
  pageTo = pages.map(target);
  made = [...[smooth, formTo, wordTo, ...pageTo].map(x => ['Framebuffer', x]), ...rb.map(x => ['Renderbuffer', x]), ...[formTex, wordTex, typeTex, ...pages].map(x => ['Texture', x])];
  letterAt = -1;
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
/** Camera at `eye` looking at the origin, rolled by `roll`. */
function camera(eye, roll, zoom) {
  const z = unit(eye), x0 = unit(cross([0, 1, 0], z)), y0 = cross(z, x0), c = Math.cos(roll), s = Math.sin(roll);
  const x = x0.map((v, i) => v * c + y0[i] * s), y = y0.map((v, i) => v * c - x0[i] * s);
  const f = zoom, a = f * H / W, n = 0.05, r = 60, p = (r + n) / (n - r), q = 2 * r * n / (n - r), t = [-dot(x, eye), -dot(y, eye), -dot(z, eye)];
  return [x[0] * a, y[0] * f, z[0] * p, -z[0], x[1] * a, y[1] * f, z[1] * p, -z[1], x[2] * a, y[2] * f, z[2] * p, -z[2], t[0] * a, t[1] * f, t[2] * p + q, -t[2]];
}

let blood, maker, state, spec, fine, side2, formAt, asksAt, buffer, typeBuffer, sheetTex, sheetAt = -1, phrases = [], songClock = songTime;
let nameOf = songName, tillChorus = Infinity;
let now = 0, cutAt = -9, inksAt = -9, dropAt = -9, tier = 0, inks = INKS[0][0], boxes = [], letterAt = -1;
let burst = 0, blast = 0, blastAt = -9, loose = 0.5, turnTo = 0, splitTill = -9, kickAt = -9, seed = 0, hushed = 0, cam, eye, yaw = 0.5, high = 0.4, dist = 4, roll = 0, variant = 1, beats = 0;
// `loose`: how far the form has come apart in near silence.
// The body on show, how much of each there is, and when it last changed.
let sets = 0, setAt = -9, print = [0, 0], struckAt = -9, shove = 0, swell = 0, sway = 0;
let bump = 0, whip = 0, thudAt = -9, slamAt = -9, sungAt = -99, drumAt = -9, sing = 0, held = 0, heavy = 0, chop = 0, twist = 0, shots = 0, tierAt = 0, snares = 0, shape = pick([FLOWER, MACHINE, CITY, RIBBON]), much = BODIES.map((_, i) => +(i === shape)), pageNo = 0, cutBeat = 0, hitAt = new Array(10).fill(-9), taps = [];
// Two glitches can be on at once.
let glitches = [{ mode: 0, till: -9, seed: 0 }, { mode: 0, till: -9, seed: 0 }];
// What each step looks like in this song. Kept, so a chorus comes back looking like the chorus.
let looks = [], silent = 0, played = 0;
// What kind of song it seems to be, for anything that is not a file and so cannot be judged beforehand: the same three as `kinds`, averaged. Nothing heard live tells dance music apart, so that stays in the middle.
let ears = { soft: 0.5, guitar: 0.5, dance: 0.5 };
// What `kinds` the looks above were picked for.
let judged = null;
/** Whether the page is inside the body on show. */
const inside = () => !!BODIES[shape].inside;
// Speed. A hit throws everything into motion in one frame, then it brakes hard and glides, never quite stopping.
// `flow` is the clock all movement runs on, `rush` how fast it still runs from the last hit, `way` which way the camera turns.
// `gentle`: the look on show is the quiet one of mild songs. `glide`: how far the camera still is from its next place. `pluck`: the strings shaking.
let gentle = false, glide = [0, 0, 0], pluck = 0;
// A scene starts almost empty and fills up: first the form, strip by strip, then the windows. Hits fill it, and time does the rest.
// `filled` is where it began, `scored` what the hits added, `fill` how full it is now. FILLS: about how many seconds each step takes, longer without hits.
const FILLS = [1, 3.4, 3.2, 3, 2.7, 2.2, 1.8, 1], WIPE = 0.1;
let fill = 1, filled = 1, scored = 0, filledAt = -9, emptyAt = -9, wipeAt = -9, fresh = false;
// Form and camera move in short bursts, on a hit or a new scene, and rest in between. `movedAt`: the last burst, `beatAt`: the last one from a drum. `levels`: the sound the form shows, and last the singer's pitch.
const BURST = 0.07;
let levels = new Float32Array(33), movedAt = -9, beatAt = -9;
let flow = 0, rush = 0, way = 1, turn = 0, snap = 0, snapZoom = 0, snapRoll = 0;
const struck = new Array(10).fill(0);
// When each thing last happened, for the row of lamps in the lettering.
const lamps = { KICK: -9, SNARE: -9, HAT: -9, RIFF: -9, NOTE: -9, CHORD: -9, BEAT: -9, BAR: -9, BUILD: -9, GAP: -9, DROP: -9 };

/** Who plays right now, and which window follows whom. */
export const band = newBand();

const tint = to => { inks = to; inksAt = now; tints.push({ at: now, tier, inks }); };
/** Swaps the colours, at most every two seconds: fast full-screen flashes can trigger seizures. */
function recolour() {
  if (now - inksAt < (mild ? 16 : calm.checked ? 4 : 2)) return;
  const { set } = looks[tier];
  tint(set[(set.indexOf(inks) + 1) % set.length]);
}

/** The page, drawn in one print. */
const box = (x, y, w, h, kind) => ({ at: [x, y, w, h], kind });
// Six small views around the form, for when it is too much at once: middle, size, and how far away each one stands.
const CROWD = [[-0.33, 0.24, 0.2, 0.15, 1.3], [0.3, -0.22, 0.24, 0.17, 1.7], [0.34, 0.27, 0.15, 0.12, 1.5], [-0.28, -0.25, 0.17, 0.13, 2.2], [0.02, 0.36, 0.13, 0.09, 1.6], [0.02, -0.38, 0.15, 0.08, 2]];
// When each form and set of prints was last on. What is not a passage heard before gets the one that was away longest.
let seenAt = new Map();
const freshest = (list, name = x => x) => list.reduce((a, b) => (seenAt.get(name(b)) ?? -1) < (seenAt.get(name(a)) ?? -1) ? b : a);
const onward = look => look.order[look.next = look.order.indexOf(freshest(look.order, k => 'form' + k))];
// Every scene shown so far, so a passage that comes back gets the scene it had. `left`: when each step was last on.
export let scenes = [];
let memory = newMemory(), left = [], tints = [], ago = 0;
// Singers never sing a chorus twice the same, so its words say when it is back. `sungLines`: when each of its lines was sung.
// The lyrics lead the picture where there are some, as the sound alone only guesses where a line starts. `said`: the phrase on show. `opened`: a new line starts in this frame, and
// `turned`: with it another part of the song. `spoken`: any new phrase. `saidAt`: when words were last up. `soonest`: seconds until the next line. `worded`: whether lyrics lead at all right now.
let said, part, opened = false, turned = false, spoken = false, worded = false, saidAt = -9, soonest = Infinity, keyed = 0;
// Where the form stands, out of the way of the words, and the push it gets from words that fly in, in page heights. `spoke` is the jump it makes for them.
let aside = [0, 0], lunge = [0, 0], spoke = 0;
function follow(t) {
  const p = t === null ? undefined : phrases.findLast(p => p.at - 0.03 <= t && t < p.out), same = p && said && p.text === said.text && Math.abs(p.at - said.at) <= 0.6, next = t === null ? undefined : phrases.find(q => q.at > t && !q.nth);
  spoken = !!p && !same;
  opened = spoken && !p.nth;
  turned = opened && !!p.part && p.part.seed !== part;
  if (opened && p.part) part = p.part.seed;
  if (!same) keyed = 0;
  said = p;
  soonest = next ? next.at - t : Infinity;
  worded = t !== null && phrases.length > 0 && (!!p || now - saidAt < 8 || soonest < 4);
}
// What the page does to the watcher right now. `gate`: the page as a window: middle, half size, the place of the picture in its middle, and how far away. `lens`: where the picture is magnified.
// `chorusAt`: when a chorus line was last up. `chorusScene`: what the chorus looks like in this song, for a peek at it. `roseAt`: when it last got louder.
export let stage = newStage();
let gate = [0, 0, 9, 9, 0, 0, 1], lens = [0, 0], spotAt = 0, chorusAt = -99, chorusScene = null, peeked = false, keyHit = false, quick = false, songAt = null, pressed = 0, roseAt = -99;
/** The spot of the form that sounds right now: where the pitch range that was struck last comes closest to the camera. */
function detail() {
  const f = new Float32Array(maker.memory.buffer, formAt, FLOATS), k = hitAt.indexOf(Math.max(...hitAt));
  let best = 0, near = Infinity;
  for (let i = 0; i < FLOATS; i += 124) { if (Math.floor(Math.floor(f[i + 3]) * 10 / 56) !== k) continue; const d = Math.hypot(f[i] - eye[0], f[i + 1] - eye[1], f[i + 2] - eye[2]); if (d < near) { near = d; best = i; } }
  return best;
}
const onPage = i => { const [x, y, z] = new Float32Array(maker.memory.buffer, formAt + i * 4, 3), at = r => cam[r] * x + cam[r + 4] * y + cam[r + 8] * z + cam[r + 12], w = Math.max(0.1, at(3)), a = W / H; return [Math.max(-0.42 * a, Math.min(0.42 * a, at(0) / w * a / 2)), Math.max(-0.38, Math.min(0.38, at(1) / w / 2))]; };
/** The windows of this frame, the page itself first. Closing the page takes away, so most acts need nothing on top. */
function arrange(word, dt, still) {
  const a = W / H, { name } = stage, age = now - stage.at, [page] = boxes, open = [0, 0, a * 0.62, 0.62, 0, 0, 1], near = (v, to, rate) => v + (to - v) * (1 - Math.exp(-dt * rate));
  const [x, y] = inside() ? [0, 0] : [0, 1].map(d => aside[d] + lunge[d] * (still ? 0.2 : 1)), away = word.on && Math.abs(word.at[0]) > 0.05 ? -Math.sign(word.at[0]) : way, win = (at, look, kind = page.kind, shift = 0) => ({ at, look, kind, shift }), part = Math.min(1, pressed);
  if (age === 0) {
    stage.spot = name === 'look' && said?.key && word.on && word.key ? [...word.key] : null;
    if (name === 'closer') { spotAt = detail(); lens = onPage(spotAt); }
  }
  // Looking at a word: it is all there is. Waiting: one of the ways to hold back. Those that shut the page leave a bit of it, and for the last moment nothing but the words.
  const left = stage.due - now, more = Math.max(0, Math.min(1, (left - 0.45) / Math.max(0.5, stage.long - 0.45))), shut = (all, rest = 0.03) => left < 0.1 ? 0 : rest + (all - rest) * more, iris = name === 'wait' && stage.way === 'iris', corner = Math.hypot(a / 2, 0.5) + 0.05;
  const waits = {
    lid: () => [0, y, a * 0.62, shut(0.5), 0, y, 1], doors: () => [x, 0, shut(a * 0.55), 0.62, x, 0, 1], iris: () => { const r = shut(corner, 0.06); return [x, y, r, r, x, y, 1]; },
    drain: () => { const w = shut(a * 0.62, 0.04), at = away * (a * 0.62 - w); return [at, 0, w, 0.62, at, 0, 1]; }, count: () => [0, 0, 0, 0, 0, 0, 1],
    far: () => [0, 0, a * 0.62, 0.62, 0, 0, 5 - 4 * more], near: () => [0, 0, a * 0.62, 0.62, x, y, 0.3 + 0.7 * more],
  };
  if (iris && age === 0) gate = [x, y, corner, corner, x, y, 1];
  const to = name === 'wait' ? waits[stage.way]() : name === 'squeeze' ? [x, 0, Math.max(0.3, a / 2 * (1 - part * 0.66)), 0.62, x, 0, 1]
    : name === 'look' ? stage.spot ? [...stage.spot, 0, 0, ...stage.spot, 1] : [x, y, 0.36, 0.34, x, y, 1] : name === 'alone' ? [word.around ? 0 : away * a * 0.3, !word.on ? gate[1] : word.around ? 0 : word.at[1] > 0 ? -0.27 : 0.27, a / 6, 1 / 6, 0, 0, 3] : open;
  // It opens in three frames when there was something to wait for, and softly when an act is only over.
  const rate = name === 'give' || name === 'fooled' ? 45 : name === 'wait' ? 14 : name === 'squeeze' ? 8 : to === open ? 5 : name === 'alone' && age > 0.3 ? 3 : 28;
  if (gate[2] > a * 0.62 && !iris) gate = open;
  gate = gate.map((v, i) => near(v, to[i], still || mild ? Math.min(rate, 6) : rate));
  // Past its own edge the picture is only smeared, so a page that is far away is small as well.
  const out = [win([gate[0], gate[1], ...[a / 2, 0.5].map((v, d) => gate[6] > 1.01 ? Math.min(gate[d + 2], v / gate[6]) : gate[d + 2])], [gate[6], gate[4], gate[5], iris ? 1 : 0])];
  if (name === 'wait' && stage.way === 'count') for (let i = 0; i < 3; i++) if (left > 0.1 + (stage.long - 0.1) * i / 4) { const at = (i - 1) * away * a / 3; out.push(win([at, 0, a / 6, 0.62], [1, at, 0, 0])); }
  if (name === 'hurt') { const gap = (sets % 2 ? 1 : -1) * 0.15 * Math.max(0, 1 - age / 4) ** 1.5; const up = y + (sets % 3 - 1) * 0.14; out.push(win([0, up, a * 0.7, 0.1], [1, gap, up, 0])); }
  if (name === 'crowd') CROWD.forEach(([cx, cy, w, h, far], i) => { if (age >= i * 0.07) out.push(win([cx * a * way, cy, w, h], [far, x, y, 0])); });
  if (name === 'closer') { lens = onPage(spotAt).map((v, i) => near(lens[i], v, 5)); const r = 0.21 * (1 - Math.exp(-age * 14)); out.push(win([...lens, r, r], [Math.max(0.28, 0.5 - age * 0.05), ...lens, 1])); }
  if (name === 'off') { const at = [x + 0.11 * (sets % 2 ? 1 : -1), y + (sets % 3 - 1) * 0.08]; out.push(win([...at, 0.075, 0.075], [1, at[0] + 0.045, at[1] + 0.02, 4])); }
  return out;
}
let sungLines = new Map(), chorusLag = 0, chorusTill = -9, lineAt = -9, lastLine;
/** How long ago this chorus line was sung before, 0 when it was not. */
function refrain(t) {
  const line = phrases.find(p => p.chorus && !p.nth && t >= p.at - 0.03 && t < p.at + 0.5);
  if (line && line !== lastLine) {
    const key = (line.run ?? [line.text]).join(''), lags = (sungLines.get(key) ?? []).map(x => now - x).filter(l => l > 20);
    // The same lag as the line before, if there is one. Else the latest time, but not a line that comes twice in one chorus.
    chorusLag = lags.find(l => now < chorusTill && Math.abs(l - chorusLag) < 1.5) ? chorusLag : lags.at(-1) ?? 0;
    sungLines.set(key, [...sungLines.get(key) ?? [], now]);
    chorusTill = now + 8;
    lineAt = now;
  }
  lastLine = line;
  // Only when it had a scene on this step, or nothing would change for long.
  return now < chorusTill && chorusLag && scenes.some(x => x.tier === tier && Math.abs(x.at - now + chorusLag) < 6) ? chorusLag : 0;
}
/** A hard cut. Inside a scene only the camera moves on and the form reshapes a bit: same form, same side. A new scene brings all of it at once, and they come at least 7 s apart unless the music itself changes. A passage heard before gets what it had then. */
function cut(big, then = ago && scenes.filter(x => x.tier === tier && Math.abs(x.at - now + ago) < 1).sort((a, b) => Math.abs(a.at - now + ago) - Math.abs(b.at - now + ago))[0]) {
  const shown = shape;
  cutAt = now;
  cutBeat = beats;
  snares = 0;
  shots++;
  if (then) {
    ({ shots, shape, yaw, variant, sets } = then);
    // The two seconds between colour changes hold here too.
    if (inks !== then.inks && (inksAt === now || now - inksAt >= (calm.checked ? 4 : 2))) tint(then.inks);
  } else if (!mild && tier && pageNo > 1 && now - setAt > (worded ? 16 : 7)) {
    // The loud steps stay for many pages, so every few of them bring the next form.
    shape = onward(looks[tier]);
    fresh = true;
  }
  // A new form starts from next to nothing. The next page of the same one only loses part of it.
  const anew = fresh || shape !== shown || !scenes.length;
  if (anew) { setAt = now; if (!then) sets++; if (tier) note(BODIES[shape].name); }
  scenes.push({ at: now, tier, shots, shape, yaw, variant, sets, inks, again: then ? then.again + 1 : 0 });
  fresh = false;
  // When forms follow each other fast, the page only empties halfway, or it would never be full.
  filled = fill = !anew ? (mild ? fill : 0.45) : now - emptyAt > 2.5 ? 0.05 : 0.3;
  if (fill < 0.1) emptyAt = now;
  scored = 0;
  filledAt = now;
  wipeAt = anew && tier > 1 && !mild && !calm.checked ? now : -9;
  seed++; // other bars each time
  const a = W / H, { high: [low, top], dist: away } = BODIES[shape], lean = sets % 2 ? 1 : -1;
  yaw += anew ? 1.3 : 0.45 * lean;
  way = lean;
  high = low + (top - low) * ([0.55, 0.9, 0.2, 0.7][sets % 4] * 0.8 + [0.1, 0.2, 0][shots % 3]);
  roll = lean * 0.05 * rule.loud * (0.4 + rise * 1.2);
  // Dots, pixels and signs get coarser. Only on a cut, since sliding them would shimmer.
  grain = [1.3, 1.05, 0.82, 0.62][Math.min(3, Math.floor(rise * 4))];
  dist = inside() ? 3 : (big ? 0.9 : 1) * (shape === MACHINE && tier >= HARD ? 1.25 : away);
  const sheets = steps()[tier].prints;
  print = then?.print ?? (anew ? freshest(sheets, k => 'print' + k) : print);
  seenAt.set('form' + shape, now); seenAt.set('print' + print, now);
  Object.assign(scenes.at(-1), { print });
  // The prints of a set take turns from form to form, but not the big blocks (9): over the whole page they hide the form and flicker.
  const whole = print.filter(k => k !== 9);
  boxes = [box(0, 0, a / 2 + 0.01, 0.51, whole[sets % whole.length] ?? print[0])];
  snap = 1;
  snapZoom = rule.loud * 0.07;
  snapRoll = lean * 0.1 * rule.loud;
  letterAt = -1;
}
/** The first time a step is reached, the song gets its bodies and two palettes for it. */
function meet() {
  if (looks[tier]) return;
  // HARD comes in with the body LIVE has on, if it can, and its own come next: everything new at once is too big a step.
  const from = !mild && tier === HARD && looks[LIVE], order = tier ? cast({ step: tier, like: kinds ?? ears, parts, theme: $('theme').value, mild, keep: from ? from.order[from.next % from.order.length] : -1 }) : [];
  looks[tier] = { order, visit: 0, set: mild && looks.find(Boolean)?.set || [...(mild ? DUSK : INKS[tier])].sort(() => rnd() - 0.5).slice(0, 2), next: 0 };
}
/** Takes this step's body, or moves on to its `next` one. Coming back to a step brings back its form. */
function reshape(next) {
  meet();
  const look = looks[tier];
  if (next && look.order.length) onward(look);
  // Back after a while: this step starts from its first scene again, so a chorus opens the way the last one did.
  else if (now - (left[tier] ?? -99) > 4) {
    // Coming back with something new opens on another form. HARD keeps the one LIVE leads into, and the top steps and passages heard before keep theirs.
    if (tier < MOST && tier !== HARD && !ago) look.visit++;
    look.next = look.visit; shots = -1; inks = look.set[0];
  }
  // Near silence has no form of its own: it keeps the last one, in pieces.
  if (tier) shape = look.order[look.next % look.order.length];
  pageNo = 0;
  variant++;
  fresh = true;
}
/** The sound the form is made of, one frame on. While it `moves` it takes the new sound in a few frames, and then nearly rests until the next hit: a form that follows every frame never stops moving, and then no hit stands out. */
export const settle = (had, live, moves, dt) => had.map((v, i) => v + (live[i] - v) * (1 - Math.exp(-dt * (moves ? 45 : 0.8))));
/** How full a scene is that began at `from`, `age` of its usual time later. Half comes by itself, the hits bring the rest, and after twice the time it is full without any. */
export const filling = (from, age, hits) => from + (1 - from) * Math.min(1, age / 2 + hits * Math.min(1, age * 4));
/** Switches a glitch on for `long` seconds. */
const glitch = (slot, mode, long, seed = 0) => { glitches[slot] = { mode, till: now + long, seed }; };

/** Tiny technical lettering. The numbers are real: what Blood hears, and which form that makes. */
function lettering(s) {
  // After a while of silence there is no beat to show.
  const bpm = silent > 2.5 ? 0 : s[BPM];
  const u = H / 720, line = (x, y, w, h) => g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  g.clearRect(0, 0, W, H);
  // Where everything else has to go away, so do the small numbers. Only the count stays on while a chorus is held back.
  if (['look', 'alone', 'fooled'].includes(stage.name)) return;
  const t = songClock(), name = t === null ? '' : called(nameOf()), face = '"Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif', down = name ? 62 : 0;
  g.textBaseline = 'top';
  const boxed = (text, size, y) => {
    g.font = `900 ${Math.round(size * u)}px ${face}`;
    const wide = Math.min(W * 0.4, g.measureText(text).width);
    g.fillStyle = '#f00';
    line(22 * u, y * u, wide + 12 * u, size * 1.3 * u);
    g.fillStyle = '#ff0';
    g.fillText(text, 28 * u, (y + size * 0.15) * u, wide);
    g.fillStyle = '#000';
  };
  g.fillStyle = '#000';
  // The chorus is coming: small from far off, big for the last seconds.
  if (tillChorus < 20) {
    boxed('CHORUS IN', 11, 132 + down);
    boxed(String(Math.ceil(tillChorus)), tillChorus < 5 && !mild ? 84 : 30, 146 + down);
  }
  if (stage.name === 'wait') return;
  if (name) {
    boxed(name, 24, 16);
    const at = where(phrases, t);
    if (at) boxed(at, 13, 47);
  }
  g.font = `600 ${Math.round(11 * u)}px ui-monospace, Consolas, monospace`;
  const rows = [['NOISE', s[FULL]], ['HITS', s[BUSY]], ['TREBLE', s[BRIGHT]], ['BASS', s[BASS]], ['VOICE', s[VOICE]]];
  rows.forEach(([n, v], i) => {
    const x = 22 * u, y = (44 + down + i * 15) * u;
    g.fillText(`${n.padEnd(8)}${v.toFixed(2)}`, x, y);
    line(x + 88 * u, y + 5 * u, v * 60 * u, 3 * u);
  });
  // Eight blocks: how intense Blood says it is, the last one lit filling up inside its step.
  g.fillText(STEPS[tier].name, 22 * u, (22 + down) * u);
  for (let i = 0; i < 8; i++) { const h = i < tier ? 13 : i === tier ? 4 + within * 9 : 3; line((66 + i * 11) * u, (33 + down - h) * u, 8 * u, h * u); }
  Object.entries(lamps).forEach(([n, at], i) => {
    const x = (22 + i * 52) * u, y = H - 34 * u;
    if (now - at < 0.18) line(x, y - 8 * u, 40 * u, 5 * u);
    g.fillText(n, x, y);
  });
  // Ten bars, low to high: the pitch ranges, lit as each is hit.
  hitAt.forEach((at, i) => { const h = now - at < 0.12 ? 26 : 4; line((22 + i * 11) * u, H - (52 + h) * u, 7 * u, h * u); });
  if (bpm) g.fillText(`${bpm.toFixed(0)} BPM`, W - 168 * u, 22 * u);
  // A ring that fills once a bar, large when there is little else to watch.
  if (bpm) {
    const size = (tier < 2 ? 58 : 24) * u, x = W - 40 * u - size, y = H - 40 * u - size;
    g.strokeStyle = '#000';
    for (const [wide, far] of [[1, 1], [tier < 2 ? 14 : 7, ((beats + 3) % 4 + s[PHASE]) / 4]]) { g.lineWidth = wide * u; g.beginPath(); g.arc(x, y, size, -Math.PI / 2, -Math.PI / 2 + far * Math.PI * 2); g.stroke(); }
  }
  // A pointer that sits at the melody's pitch.
  line(W - 34 * u, H * (0.85 - 0.7 * s[PITCH]), 34 * u, 3 * u);
  if (t !== null) g.fillText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, W - 90 * u, 22 * u);
  // Sixteen marks, one filled per beat: a full row means a big cut.
  if (bpm) for (let i = 0; i < 16; i++) { const x = W - (16 - i) * 11 * u - 22 * u; if (i < beats % 16 || (beats && beats % 16 === 0)) line(x, 42 * u, 7 * u, 12 * u); else line(x, 52 * u, 7 * u, 2 * u); }
}

let last = 0, side = 0, pace = 16, slowFor = 0, drawing = null, drawnAt = 0;
/** Whether the graphics chip is done with the last frame. A fast screen asks for frames quicker than a slow chip draws them, and every one waiting in line makes the picture later. */
export function ready() {
  // Never wait for ever: a chip that was reset does not answer.
  if (drawing && gl.getSyncParameter(drawing, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - drawnAt < 250) return false;
  gl.deleteSync(drawing);
  drawing = null;
  return true;
}
function frame(t) {
  requestAnimationFrame(frame);
  if (!stepped && !ready()) return;
  // Gaps over 0.2 s are a hidden tab, not a slow one.
  const gap = t - last;
  if (!stepped && gap < 200) {
    pace += (gap - pace) * 0.05;
    slowFor = pace > 20 ? slowFor + gap : 0;
    // shortcut: a screen that only runs at 30 Hz also ends up at 0.7. Compare against the screen's own rate if anyone has one.
    if (slowFor > 1500 && sharp > 0.75) { sharp *= 0.84; slowFor = 0; pace = 16; resize(); }
  }
  const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
  last = t;
  if (!stepped) step(dt, analyser);
}

let stepped = false;
/** Lets check.js drive the page frame by frame instead of the clock. */
export const takeOver = on => { stepped = on; };
export const clock = () => now;
/** For check.js: shows these phrases by this clock. */
export const singAlong = (p, at, name) => { phrases = p; songClock = at ?? songTime; nameOf = name ? () => name : songName; };
/** Listens to `ear` and draws the next frame, `dt` seconds on. */
export function step(dt, ear) {
  const still = calm.checked;
  now += dt;
  ear?.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, BINS));
  blood.vis_hear(state, STATE, spec, BINS, dt);
  ear?.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, BINS));
  ear?.side.getByteFrequencyData(new Uint8Array(blood.memory.buffer, side2, BINS));
  blood.vis_lead(state, STATE, fine, BINS, side2, BINS, dt);
  const s = new Float32Array(SLOTS), own = parts;
  s.set(new Float32Array(blood.memory.buffer, state, 64));
  // A song that was taken apart: every sound has a job of its own and nobody else's. Kick: squash and camera. Snare: whip. Hat: the small
  // windows. Crash: the next page. Bass: tilts the picture by its note and swells the form. Guitars and keys: turn the form and strike it
  // where their pitch is, and what they hold keeps the camera circling. The singer leads as always.
  if (own) {
    put(s, own, songClock() ?? 0);
    if (s[STRUCK]) struckAt = now;
    s[RIFF] = s[STRUCK] > 0.45 ? 1 : 0;
    s[NOTE] = s[STRUCK] && !s[RIFF] ? 1 : 0;
    // The whole song only says what kind of stroke it was, and only when there was one.
    if (now - struckAt > 0.1) s[CHORD] = s[STROKE] = 0;
  }
  // The two loudest looks flash too much for this switch, whatever is taken out of them.
  if (still) s[TIER] = Math.min(s[TIER], LIVE);
  // Another file gets shapes of its own, however short the pause before it was.
  if (mild !== gentle || (kinds && kinds !== judged)) { gentle = mild; judged = kinds; stage = newStage(); chorusScene = null; tier = Math.min(tier, steps().length - 1); looks = []; scenes = []; sungLines.clear(); tints = []; left = []; ago = 0; cutAt = -9; }
  // How hard the whole song drives says how high it can go, on the line from 1, the start of CALM, to 8, the end of PEAK. The exact intensity goes with it.
  // Songs that only get to LIVE are there where others are HARD, mild ones only at their very top.
  const roof = mild ? 4 : 4 + 4 * Math.min(1, Math.max(0, (drive - 0.46) / 0.17));
  if (roof < 8 && s[TIER]) {
    const down = step => Math.min(roof - 0.01, 1 + (step - 1) * Math.min(1, (roof - 1) / 7 * (mild ? 1 : 1.5)));
    const at = EDGES.findLastIndex(e => e <= s[POWER]), to = at < 1 ? 0 : down(Math.min(7, at) + Math.min(1, (s[POWER] - EDGES[at]) / ((EDGES[at + 1] ?? 2) - EDGES[at])));
    s[TIER] = Math.floor(down(s[TIER]));
    if (to) s[POWER] = EDGES[Math.floor(to)] + (EDGES[Math.floor(to) + 1] - EDGES[Math.floor(to)]) * (to % 1);
  }
  const ease = (v, to, rate) => v + (to - v) * Math.min(1, dt * rate);

  silent = s[LEVEL] < 0.01 ? silent + dt : 0;
  // A song that just started always seems to climb, so build-ups only count after a few seconds.
  played = silent > 2.5 ? 0 : played + dt;
  remember(memory, new Float32Array(blood.memory.buffer, state + 64 * 4, 12), new Float32Array(blood.memory.buffer, state + BANDS * 4, 32), dt);
  // Its first 20 s count evenly, then old sound fades.
  if (s[LEVEL] > 0.05) { const by = dt / Math.min(20, played + 1), to = { soft: 1.05 - s[POWER], guitar: (s[FULL] - 0.45) * 2.2 }; for (const k in to) ears[k] += (Math.max(0, Math.min(1, to[k])) - ears[k]) * Math.min(1, by); }
  // A passage heard before is replayed: its scenes and colours come back at the moments they came then.
  ago = recall(memory, dt);
  // Loops would show the same few scenes all song, so after two replays the scenes are new again.
  if (ago && scenes.findLast(x => x.at <= now - ago)?.again > 1) ago = 0;
  ago = refrain(songClock()) || ago; // but a chorus always looks like itself
  const build = s[BUILD] * Math.max(0, Math.min(1, (played - 6) / 3));
  // A long silence means a new song, which gets a new set of looks.
  if (silent > 2.5 && silent - dt <= 2.5) { ears = { soft: 0.5, guitar: 0.5, dance: 0.5 }; looks = tier ? [] : [looks[0]]; seenAt = new Map(); sungLines.clear(); scenes = []; tints = []; left = []; ago = 0; stage = newStage(); chorusScene = null; chorusAt = -99; memory = newMemory(); if (!looks[tier]) reshape(); }
  // Songs wobble between two steps, so a step down waits a second. A step up shows at once, or it would come after the music.
  if (s[TIER] === tier) tierAt = now;
  const changed = s[TIER] !== tier && (s[DROP] || now - tierAt > (s[TIER] > tier ? 0.1 : 1));
  left[tier] = changed ? now - dt : left[tier];
  // From LIVE up to HARD the colours stay for the first scene.
  const came = tier, climbs = changed && tier === LIVE && s[TIER] === HARD, kept = inks;
  if (changed) tier = s[TIER];
  within = Math.max(0, Math.min(1, (s[POWER] - EDGES[tier]) / (EDGES[tier + 1] - EDGES[tier])));
  // From the intensity alone, not the step, so a step that holds on through a dip still calms down with the music.
  const spot = Math.max(0, EDGES.findLastIndex(e => e <= s[POWER])), place = Math.min(7, spot) + (s[POWER] - EDGES[Math.min(7, spot)]) / (EDGES[Math.min(7, spot) + 1] - EDGES[Math.min(7, spot)]) - 0.5;
  heat = ease(heat, Math.max(0, Math.min(still ? LIVE : tier === 7 ? 7 : MOST + 0.4, tier + 0.6, Math.max(tier - 1, place))), 6);
  rise = changed ? within : ease(rise, within * (still ? 0.5 : 1), 3);
  rule = { ...steps()[tier] };
  for (const [k, v] of Object.entries(DIALS)) { const i = Math.floor(heat); rule[k] = v[i] + ((v[i + 1] ?? v[i]) - v[i]) * (heat - i); }
  if (mild) for (const k of ['rush', 'jolt', 'punch', 'loud']) rule[k] *= 0.6;
  const soft = mild || tier < 2;
  if (!looks[tier] && !changed) { reshape(); if (!scenes.length) cut(false); }
  const hits = own ? s.slice(TENS, TENS + 10) : new Float32Array(blood.memory.buffer, state + HITS * 4, 10);
  if (s[BASSED]) hits[Math.min(2, Math.floor(s[DEEP] * 3))] = 1;
  // Heavy low parts swing back slowly, light high ones flick.
  // In the singer's own range a syllable strikes like a drum does, so while they sing only a drum or heavy picking counts there.
  if (s[KICK] || s[SNARE]) drumAt = now;
  if (!own && s[VOICE] > 0.5 && now - drumAt > 0.05 && s[BREAK] < 0.5) hits.fill(0, 3, 8);
  hits.forEach((h, i) => { if (h) hitAt[i] = now; struck[i] = h ? rule.reach * (still ? 0.3 : 1) : struck[i] * Math.exp(-dt * (7 + i * 1.5) * (mild ? 1 : 1.7)); });
  // The singer leads. While they sing, the small drums step back a little. A held note winds the form up, and the next one lets it go.
  follow(songClock());
  if (worded) s[PHRASE] = opened ? 1 : 0;
  const rested = opened ? now - saidAt : now - sungAt;
  if (said) saidAt = now;
  if (s[VOICE] > 0.3) sungAt = now;
  sing = ease(sing, s[VOICE], s[VOICE] > sing ? 10 : 2.5);
  const duck = 1 - sing * 0.3;
  // Big drums never step back, and big ones let go slower. In heavy picking every guitar stroke lands like one.
  heavy = Math.max(heavy * Math.exp(-dt * (4 + 6 * (1 - heavy))), s[WEIGHT] > 0.6 && now - slamAt < 0.55 ? 0.5 : s[WEIGHT]);
  // Two full slams a second at most: more is a flicker, which can trigger seizures.
  if (s[WEIGHT] > 0.6 && now - slamAt > 0.63) slamAt = now;
  // Every kick squashes the form, after a stretch if it was expected, and every snare whips it to one side and back. Movement, not light.
  // Fast kicks push the camera less each, or it would only shake.
  const unkicked = now - thudAt;
  if (own && s[KICK]) { shove = 0.6 * Math.min(1, (now - thudAt) * 4) * Math.min(1, s[WEIGHT] * 4); kickAt = now; }
  if (s[KICK]) thudAt = now;
  bump = Math.max(bump * Math.exp(-dt * 15), now - thudAt < 0.1 ? Math.min(1, s[WEIGHT] * 4) : 0);
  whip *= Math.exp(-dt * 16);
  if (s[SNARE]) whip = (snares % 2 ? 1 : -1) * (own ? 0.8 + s[SNARE] * 0.7 : 1);
  swell = Math.max(swell * Math.exp(-dt * 5), s[BASSED]);
  sway = ease(sway, own ? (s[DEEP] - 0.5) * 2 * Math.min(1, s[LOWS] * 1.5) : 0, 3.5);
  chop = Math.max(chop * Math.exp(-dt * 9), s[STROKE] && !inside() ? s[BREAK] : 0); // in the tunnel the whole page would pulse, so picking only drives the speed
  held = s[VOICE] > 0.3 && s[HOLDS] > 0.35 ? Math.min(1, held + dt * 0.6) : ease(held, 0, 9);
  twist = ease(twist, Math.max(-1, Math.min(1, s[BENT] * 3)) * sing, 9);
  const push = power => { rush = Math.max(rush, power * rule.rush * duck * (still ? 0.3 : 1)); };
  // A pick only counts as guitar while no drum could have been mistaken for it.
  listen(band, { voice: s[VOICE], kick: s[KICK] ? Math.max(0.3, Math.min(1, s[WEIGHT] * 4)) : 0, snare: s[SNARE] ? 1 : 0, guitar: own ? s[STRUCK] && 0.3 + s[STRUCK] * 0.7 : s[STROKE] ? Math.max(0.6, s[BREAK]) : s[RIFF] && now - drumAt > 0.05 ? 0.6 : 0 }, s[BPM] ? s[PHASE] : null, dt);
  // No need to guess the next hit when it is known.
  if (own) band.windup = ahead(own);
  // What the watcher is made to feel now. Winding the song back or on starts over.
  const t = songClock(), first = opened && !!said.chorus && now - chorusAt > 6, chorus = t === null || said?.chorus || now - chorusAt < 6 ? undefined : phrases.find(q => q.at > t && q.chorus && !q.nth);
  tillChorus = chorus ? chorus.at - t : Infinity;
  if (t !== null && songAt !== null && Math.abs(t - songAt) > 1) { Object.assign(stage, { name: 'breathe', at: now }); peeked = false; }
  songAt = t;
  if (changed && tier > came) roseAt = now;
  // It seems to build up for a while after it got louder too, and walls that close in after the release would be the wrong way round.
  const press = Math.max(now - roseAt > 5 ? build : 0, !soft && s[VOICE] > 0.3 && s[STRAIN] > 0.85 && held > 0.7 ? 0.75 : 0), verse = opened && !said.chorus && now - chorusAt < 6 && tier < HARD, lone = now - drumAt > 1.5 && s[VOICE] < 0.3 && band.lead === 'guitar';
  pressed = ease(pressed, press, 6);
  // A known chorus decides what is waited for. Otherwise it is the drums coming in.
  const near = chorus && chorus.at - t < 3.2;
  choose(stage, {
    tier, mild, calm: still, first, opened, turned, press, drop: s[DROP] && !soft, gap: s[GAP] || s[HUSH], drum: s[KICK] || s[SNARE], fill: quick, key: keyHit && !said?.chorus && !!said?.big && said.out - t > 0.8, gone: !said,
    due: near ? chorus.at - t : own && !mild && tier ? returns(own, 5) : Infinity, kick: !near, back: (s[SCENE] === 2 || (s[KICK] && unkicked > 2.5 && ['wait', 'alone'].includes(stage.name))) && !near, left: s[SCENE] === 3 || verse, hit: slamAt === now || s[CRASH], enters: s[PHRASE] && rested > 6,
    holds: held > 0.35 && now - drumAt > 1, solo: lone, quiet: !mild && !said && now - movedAt > 1 && now - cutAt > 3, wounded: stage.log.some(x => x.name === 'hurt' && x.at > setAt),
    known: !!ago, again: ago && stage.log.find(x => x.tier === tier && x.at + ago > now - dt && x.at + ago <= now && !['wait', 'give', 'fooled', 'after'].includes(x.name))?.name,
  }, now);
  quick = false;
  if (stage.name === 'give' && stage.at === now) roseAt = now;
  if (said?.chorus) chorusAt = now;
  const acted = stage.at === now ? stage.name : '';
  if (acted === 'wait') peeked = false;
  // The slit shows what is really coming: the chorus as it was the last time. The colours are kept for when it opens.
  if (stage.name === 'wait' && chorus && chorusScene && !peeked && chorus.at - t < 0.5) {
    const kept = [cutAt, setAt];
    cut(false, { ...chorusScene, inks });
    scenes.pop();
    [cutAt, setAt] = kept;
    peeked = true;
  }
  const back = hushed && !s[HUSH] && !mild, was = [yaw, high, roll], cutWas = cutAt;
  hushed = s[HUSH];
  if (s[DROP] && !soft) {
    // Only music above HARD shatters. A milder one opens up and changes scene.
    // The top step fills the screen, so there the drop is size and movement only.
    const hard = tier >= HARD, breaks = tier > HARD && tier < 7;
    dropAt = now; burst = rule.burst; seed++;
    if (breaks && !still) splitTill = now + 0.13;
    inksAt = -9;
    if (now - setAt > 4 || tier !== came) reshape(!climbs); else meet();
    if (climbs) tint(kept); else recolour();
    cut(hard);
    push(hard ? 2 : 1);
  } else if (changed && !mild && tier && came && ((Math.abs(tier - came) < 2 && now - setAt < 7) || ['wait', 'give', 'after'].includes(stage.name))) {
    // One step louder or softer soon after a new scene is still the same scene: it only gets more or less intense.
    meet();
  } else if (changed && !(mild && tier && now - cutAt < 6)) {
    inksAt = -9;
    reshape();
    if (climbs) tint(kept); else recolour();
    const view = [yaw, high, roll];
    cut(false, tier ? undefined : null);
    // Falling apart is seen from where the camera already was.
    if (!tier) { [yaw, high, roll] = view; snap = 0; }
  } else if (!mild && s[SCENE] === 2 && now - setAt > 3) {
    // The kick is back, or has doubled up: a new form, slammed in.
    reshape(true);
    recolour();
    cut(tier >= HARD);
    push(1.5);
    if (tier >= HARD && !still) burst = 0.35;
    cutBeat = beats;
  } else if (back) {
    cut(false);
  } else if (s[GAP]) {
    // The music stopped dead: so does the page, down to one bare outline until it comes back.
    boxes = [box(0, 0, W / H / 2 + 0.01, 0.51, tier ? 5 : 0)];
  } else if (!s[HUSH]) {
    // As hard as it really landed, so something soft mistaken for a drum hardly shows.
    if (s[WEIGHT]) push(Math.min(1, s[WEIGHT] * 4));
    if (s[SNARE]) { snares++; if (!own) push(0.8); }
    if (s[STROKE]) push(s[BREAK]);
    const shade = ago && tints.findLast(x => x.at <= now - ago);
    if (stage.name === 'wait') ; else if (!ago) { if (s[MOVED] || (s[CHORD] && rested > 8)) recolour(); }
    else if (shade && shade.tier === tier && shade.inks !== inks && now - inksAt >= (still ? 4 : 2)) tint(shade.inks);
    if (s[KICK] || s[SNARE]) { taps = [...taps.filter(t => now - t < 0.6), now]; quick = taps.length >= (own ? 8 : 5); }
    // Without guitars the beat turns the form.
    if (s[STRUCK]) turnTo += s[STRUCK] * (0.16 + rule.loud * 0.07) * (mild ? 2 : 1);
    if (s[BEAT]) { beats++; if (now - struckAt > 2) turnTo += 0.15 + rule.loud * 0.1; if (beats % 4 === 0) lamps.BAR = now; }
    // The singer turns the pages: each new line is the next one, and coming back after a long rest is a new form.
    // In louder music the drums turn them as well: a big hit a bar or more after the last page, or enough bars.
    // Quiet music leaves it to the singer, until nobody has sung for 8 s. Without a beat, half a second counts as one.
    const slow = still ? 2 : 1, since = now - cutAt, led = rested < 8, wait = mild ? 14 : led ? (tier > HARD ? 6 : tier === HARD ? 8 : 10) : rule.beats * 0.5 * slow + 1.5, late = since > wait + 2 || (since > wait && s[WEIGHT] > 0.2);
    // The drums change scenes too: a fill lands on the next page, and so does the kick when it leaves.
    const bars = s[BEAT] && beats - cutBeat >= rule.beats * slow, big = (s[WEIGHT] > 0.6 || s[CRASH]) && beats - cutBeat >= 4 * slow;
    // In a passage heard before, the pages turn where they did then, on the nearest hit.
    // At the first words of a chorus that is back, the scene they were sung in counts too, even if it had begun before them.
    const due = peeked && opened && said.chorus ? chorusScene : ago && (scenes.find(x => x.tier === tier && x.at + ago > cutAt + 0.5 && x.at + ago <= now + 0.07) ?? (ago === chorusLag && now - lineAt < 2 && !scenes.at(-1).again ? scenes.findLast(x => x.tier === tier && x.at + ago <= now && x.at + ago > now - 8) : undefined)), landed = due && (s[KICK] || s[SNARE] || s[BEAT] || now - ago - due.at > 0.1);
    // Nothing turns behind a closed page: what comes is what was waited for.
    const turns = stage.name === 'wait' ? false : worded && !opened && !landed && !s[SCENE] && soonest < 2.5 ? false : ago ? landed || opened || s[SCENE] || late : s[PHRASE] || s[SCENE] || (!soft && since > 3 && (bars || big)) || (!led && (bars || (soft && s[CHORD] && since > 5))) || late;
    if (since > (mild ? (opened ? 3 : 6) : opened ? 1.4 : worded ? 3 : 1.5) * slow && turns) {
      cutBeat = beats;
      pageNo++;
      if (!due && ((turned && now - setAt > 4) || (pageNo >= rule.pages && now - setAt > (worded ? 16 : 7)) || (s[PHRASE] && rested > 6))) { reshape(true); if (turned) recolour(); }
      // Seen through the slit already, but this is where it comes in, with the same turn of the camera as the last time.
      if (peeked && opened && said.chorus) fresh = true;
      cut(false, due || undefined);
    }
  }
  // A drop, or the way up into the hard steps, is what the music was building to, so it is there in full. Silence has nothing to fill, and out of it the form gathers instead.
  if (cutAt === now && ((s[DROP] && !soft) || !tier || !came || tier === 7 || (changed && tier > came && tier >= HARD))) { filled = fill = 1; wipeAt = -9; }
  // What was held back is there whole, and hits.
  if (stage.name === 'give') {
    if (acted && stage.held && now - cutAt > 0.5) { reshape(true); recolour(); cut(false); }
    filled = fill = 1;
    wipeAt = -9;
    // The form lands whole, blows apart, hangs there, and snaps together again. A chorus gets that with or without a wait.
    if (acted && (stage.held || first)) { push(2); if (!soft && !still) { blast = 0.35 + rule.burst * 0.3; burst = 0; blastAt = now; } }
    if (said?.chorus && cutAt > stage.at - 0.1) chorusScene ??= scenes.at(-1);
    if (acted) peeked = false;
  }
  if (acted === 'hurt') { glitch(0, 9, 0.1, beats % 7); if (tier >= HARD) glitch(1, 2, 0.1, beats % 5); }
  const takes = FILLS[tier] * (mild ? 2.6 : 1);
  scored += 2.6 / takes * (s[KICK] || s[SNARE] ? 0.06 : s[CHORD] || s[PHRASE] || s[STROKE] ? 0.05 : s[BEAT] || s[NOTE] ? 0.03 : 0);
  fill = Math.max(fill, filling(filled, (now - filledAt) / takes, scored));
  // A mild song's camera glides to its next place instead of jumping there.
  if (mild && cutAt !== cutWas) { glide = glide.map((g, i) => g + was[i] - [yaw, high, roll][i]); snap = 0; }
  glide = glide.map(g => mild ? g * Math.exp(-dt * 1.4) : 0);
  pluck = Math.max(pluck * Math.exp(-dt * 3.5), s[STROKE] || s[RIFF] ? 1 : s[NOTE] ? 0.45 : 0);
  const word = words.show(phrases, songClock(), dt, { hit: s[KICK] || s[SNARE] ? Math.min(1, s[WEIGHT] * 2) : 0, held, sung: s[VOICE] > 0.3, power: Math.min(1, rule.loud / 4), force: s[VOICE] > 0.3 ? s[STRAIN] : 0.6, split: parts, opens: now - blastAt < 0.4 }, W / H, still);
  // The form makes room for the words and goes the way they come in. The big word of a line lands on it.
  const keys = said?.key ? said.times.filter((x, i) => said.key[i] && x <= songClock()).length : 0, lands = keys && !keyed, { move: enters = 0, dir = 1 } = said?.part ?? {};
  keyed = keys;
  keyHit = !!lands;
  if (spoken) { spoke = Math.max(spoke, 0.5); lunge = enters === 1 ? [dir * 0.07, 0] : enters === 2 ? [0, dir * 0.06] : enters === 7 ? [0, -0.06] : lunge; }
  if (lands) { spoke = 1; if (!soft && !still && now - dropAt > 0.5) burst = Math.max(burst, 0.2); }
  const room = inside() ? 0 : BODIES[shape].heavy ? 0.4 : 1, clear = word.on ? [[0, 0.5, 0.26 * W / H], [1, 0.5, 0.13]].map(([i, much, most]) => Math.max(-most, Math.min(most, -word.at[i] * much)) * room) : now - saidAt > 1.5 ? [0, 0] : aside;
  aside = aside.map((v, i) => cutAt === now && !mild && tier ? clear[i] : ease(v, clear[i], mild ? 2 : 6));
  lunge = lunge.map(v => v * Math.exp(-dt * 7));
  spoke *= Math.exp(-dt * 8);
  for (const [n, slot] of [['KICK', KICK], ['SNARE', SNARE], ['HAT', HAT], ['RIFF', RIFF], ['NOTE', NOTE], ['CHORD', CHORD], ['BEAT', BEAT], ['GAP', GAP], ['DROP', DROP]]) if (s[slot]) lamps[n] = now;
  if (build > 0.6) lamps.BUILD = now;
  // Where no drums play, the strokes push the camera too.
  if (s[RIFF] && (!own || now - drumAt > 2)) push(0.5);
  // Comes apart slowly, snaps together at once.
  const apart = tier ? 0 : 0.5 * (1 - within);
  loose = ease(loose, apart, tier ? 14 : apart < loose ? 4 : 0.9);
  burst = ease(burst, 0, now - dropAt < 0.12 ? 0 : stage.name === 'after' ? 1 : 4);
  const flies = now - blastAt;
  if (flies < 1.3) burst = blast * Math.max(0, 1 - Math.exp(-(flies - 0.1) * 9)) * Math.min(1, (1.3 - flies) * 4);
  const since = now - kickAt, punch = (still ? 0.3 : shape === CITY || shape === MACHINE ? 0.6 : 1) * rule.punch * (duck * 0.6 * Math.max(Math.exp(-since * 9) * shove, own ? 0 : Math.min(1, heavy * 4)) + heavy * 0.8 + chop * 0.4);
  // The last part of the beat before a page turn winds up: the camera draws back and speeds up into the cut.
  const next = rested > 8 && s[BPM] && beats - cutBeat + 1 >= rule.beats * (still ? 2 : 1) ? Math.max(0, (s[PHASE] - 0.55) / 0.45) ** 2 : 0;
  // The clock itself: at rest, plus the last hit dying away, plus the wind-up and any build-up. In a gap it stops dead, until the form falls apart.
  const speed = tier && (s[HUSH] || s[GAP]) ? 0 : (still ? 0.4 : 1) * (rule.rest + rush) + (next * 0.4 + build * 0.6) * rule.rush * (still ? 0.3 : 1);
  rush *= Math.exp(-dt * (rush > rule.rush * 0.4 ? 14 : 5));
  // Drums burst at most five times a second, or fast ones would be one long one, and all the rest only when nothing else just did. A singer going up or down counts, a sudden stop, and notes when there are no drums. Mild songs glide, as before.
  const drum = (s[KICK] || s[SNARE]) && now - beatAt > (s[WEIGHT] > 0.6 ? BURST : 0.2);
  if (drum) beatAt = now;
  if (drum || (now - movedAt > 0.2 && (s[CHORD] || s[STROKE] || s[STRUCK] > 0.65 || s[GAP] || cutAt === now || (s[VOICE] > 0.3 && Math.abs(s[SHIFT] - levels[32]) > 0.25) || (s[NOTE] && now - drumAt > 0.5)))) movedAt = now;
  const moves = now - movedAt < BURST;
  flow += dt * (inside() ? speed * 0.5 : speed);
  yaw += dt * rule.spin * (speed - rush * 0.7) * (own ? 0.5 + s[STAYS] : 1) * way * (mild ? 1 : moves ? 3 : 0.25);
  turn += (turnTo - turn) * (1 - Math.exp(-dt * 10));
  snap *= Math.exp(-dt * (snap > 0.4 ? 16 : 5));
  // Hard bodies snap into each other in a few frames, soft ones grow.
  const goal = soft ? 2.5 : 22, [other, most] = rule.mix?.[shape] ?? [-1, 0], share = most * (0.2 + rise * 1.1);
  much = much.map((m, i) => { const to = i === shape ? 1 - share : i === other ? share : 0; return Math.abs(m - to) < 0.02 ? to : ease(m, to, goal); });
  const asks = new Float32Array(maker.memory.buffer, asksAt, ASKS);
  asks.set([...much.slice(0, 4), flow, Math.max(burst, loose) < 0.02 ? 0 : Math.max(burst, loose), own ? s[LOWS] * 0.6 + swell * (mild ? 0.5 : 0.25) : s[BASS], s[BRIGHT], variant % 64, turn]);
  const live = [...new Float32Array(blood.memory.buffer, state + BANDS * 4, 32).map(v => v * (0.35 + s[POWER] * 0.9)), s[SHIFT]];
  levels = mild ? live : settle(levels, live, moves, dt);
  asks.set(levels.slice(0, 32), 10);
  // Then what only the newer bodies take: how much is sung, the last kick dying away, and how much of each of them there is.
  asks.set([...struck, ...much.slice(4, 8), Math.min(1, sing * 0.7 + held * 0.5), (still ? 0.3 : 1) * Math.exp(-since * 9) * Math.min(1, shove), ...much.slice(8)], 42);
  maker.vis_shapes(formAt, FLOATS, asksAt, ASKS);

  // A build-up closes in.
  const far = dist * (inside() ? 1 : Math.max(rule.far, BODIES[shape].near)) * (1.08 - s[POWER] * 0.16) * (1 - punch) * (1 - build * 0.35) * (1 + next * 0.12 + snap * snapZoom) * Math.max(1, H / W * 1.1);
  // Inside the tunnel the camera only sways.
  const facing = inside() ? Math.PI / 2 + Math.sin(yaw) * 0.12 : BODIES[shape].front ? Math.PI / 2 + Math.sin(yaw) * 0.45 + glide[0] : yaw + glide[0], up = high + glide[1];
  eye = [Math.cos(facing) * Math.cos(up) * far, Math.sin(up) * far, Math.sin(facing) * Math.cos(up) * far];
  const bend = still ? 0.3 : 0.6, jolt = (still ? 0.3 : 1) * rule.jolt * (inside() ? 0.15 : shape === CITY || (shape === MACHINE && tier >= HARD) ? 0.4 : 1); // these fill the screen, so a twist turns all of it
  const lean = snap * snapRoll + whip * 0.03 * jolt + sway * (mild ? 0.1 : 0.05) * bend;
  cam = camera(eye, roll + glide[2] + lean, 1.7 * (1 + spoke * (still ? 0.01 : mild ? 0.03 : 0.06)));
  for (let c = 0; c < 4; c++) { cam[c * 4] += (aside[0] + lunge[0] * (still ? 0.2 : 1)) * 2 * H / W * cam[c * 4 + 3]; cam[c * 4 + 1] += (aside[1] + lunge[1] * (still ? 0.2 : 1)) * 2 * cam[c * 4 + 3]; }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(maker.memory.buffer, formAt, FLOATS));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
  gl.viewport(0, 0, W, H);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(solid.p);
  gl.uniformMatrix4fv(solid.u('cam'), false, cam);
  gl.uniform3fv(solid.u('eye'), eye);
  // In the tunnel one pitch range is a whole slice of the screen, so it must not flash.
  gl.uniform1fv(solid.u('hits'), struck.map(h => h * duck * (1 + s[BREAK] * 0.4) * (inside() ? 0.45 : 1)));
  gl.uniform4f(solid.u('voice'), (levels[32] - Math.max(heavy * heavy, chop * 0.5) * (0.3 + rule.loud * 0.15)) * bend - (bump * 0.3 - band.windup[0] * 0.12) * jolt, (twist + held * 1.3 * way) * bend + whip * 0.35 * jolt, sing * 0.6 + held * 0.8, Math.max(0, s[STRAIN] - 0.55) * 2 * sing * bend);
  gl.uniform2f(solid.u('drift'), loose * 0.16, now);
  gl.uniform1f(solid.u('fill'), stage.name === 'fooled' ? 0 : fill);
  gl.uniform1i(solid.u('inside'), inside() ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, VERTS);
  gl.disable(gl.DEPTH_TEST);
  gl.disableVertexAttribArray(0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, formTo);
  gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);

  if (word.on) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, wordTo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(glyph.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sheetTex);
    if (sheetAt !== words.version) { sheetAt = words.version; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, words.sheet); }
    gl.uniform1i(glyph.u('sheet'), 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, typeBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, words.data);
    gl.bufferSubData(gl.ARRAY_BUFFER, words.data.byteLength, words.lean);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, words.data.byteLength); gl.vertexAttribDivisor(2, 1);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.uniform1f(glyph.u('roll'), lean * 0.5); // the page tilts as one
    gl.uniform1f(glyph.u('wide'), W / H);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, words.COUNT);
    for (const i of [0, 1, 2]) { gl.vertexAttribDivisor(i, 0); gl.disableVertexAttribArray(i); }
  }
  canvas.dataset.word = word.word;

  const bind = (unit, tex, prog, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u(name), unit); };
  side ^= 1;
  gl.bindFramebuffer(gl.FRAMEBUFFER, pageTo[side]);
  gl.useProgram(page.p);
  bind(0, formTex, page, 'form');
  bind(1, pages[side ^ 1], page, 'before');
  bind(2, wordTex, page, 'words');
  // 2: the chorus.
  gl.uniform1f(page.u('wordOn'), word.on ? word.chorus ? 2 : 1 : 0);
  gl.uniform2f(page.u('res'), W, H);
  // Three colours at first, the fourth from the middle of the step.
  gl.uniform3fv(page.u('ink'), mild || rise > 0.45 || tier < 1 ? inks : [...inks.slice(0, 9), ...inks.slice(3, 6)]);
  gl.uniform1f(page.u('grain'), grain);
  gl.uniform2f(page.u('pluck'), pluck * (still ? 0.4 : 1), now * 38 % 6.2832);
  gl.uniform1f(page.u('frame'), 0.004 + rise * 0.005);
  const linger = stage.name === 'after' ? 1 - (now - stage.at) / 3.5 : 0;
  gl.uniform2f(page.u('echo'), tier > 1 && !inside() ? Math.max(linger, Math.min(1, (rise - 0.3) * 4)) : 0, tier > 1 && !inside() ? Math.max(linger, Math.min(1, (rise - 0.65) * 4)) : 0);
  const seen = arrange(word, dt, still);
  gl.uniform4fv(page.u('box'), seen.flatMap(b => b.at));
  gl.uniform4fv(page.u('look'), seen.flatMap(b => b.look));
  gl.uniform1fv(page.u('kind'), seen.map(b => b.kind));
  gl.uniform1fv(page.u('shift'), seen.map(b => b.shift));
  gl.uniform1i(page.u('boxes'), seen.length);
  gl.uniform1f(page.u('tick'), Math.floor(now * 14) % 997);
  gl.uniform1f(page.u('seed'), seed % 97);
  gl.uniform1f(page.u('force'), rule.force * duck * (0.6 + heavy * 0.8));
  gl.uniform2fv(page.u('glitch'), glitches.flatMap(x => [now < x.till ? x.mode : 0, x.seed]));
  gl.uniform1f(page.u('wipe'), Math.max(0, 1 - (now - wipeAt) / WIPE) ** 0.7);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(show.p);
  bind(0, pages[side], show, 'page');
  bind(1, typeTex, show, 'type');
  bind(2, wordTex, show, 'words');
  gl.uniform1f(show.u('wordOn'), word.on ? 1 : 0);
  if (now - letterAt > 0.07 || letterAt < 0) { letterAt = now; lettering(s); gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, type); }
  gl.uniform1f(show.u('split'), !still && now < splitTill ? 0.012 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  drawing = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  drawnAt = performance.now();
  gl.flush();
  canvas.dataset.form = BODIES[shape].name;
  canvas.dataset.step = tier;
  canvas.dataset.fill = fill.toFixed(2);
  canvas.dataset.act = stage.name;
}

let idle;
const wake = (e, stay = 2500) => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  // Nothing playing yet: look again later, since a source can take a while to start.
  idle = setTimeout(() => $('stop').hidden ? wake() : document.body.classList.add('idle'), stay);
};
['pointermove', 'pointerdown', 'keydown'].forEach(e => addEventListener(e, wake));

try {
  blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm'))).instance.exports;
  blood.__wasm_call_ctors?.();
  maker = (await WebAssembly.instantiateStreaming(fetch('shapes.wasm'))).instance.exports;
  maker.__wasm_call_ctors?.();
  const alloc = (n, of = blood) => { const p = of.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('out of memory'); new Uint8Array(of.memory.buffer, p, n).fill(0); return p; };
  state = alloc(STATE * 4);
  spec = alloc(BINS); fine = alloc(BINS); side2 = alloc(BINS);
  asksAt = alloc(ASKS * 4, maker);
  formAt = alloc(FLOATS * 4, maker);
  buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, FLOATS * 4, gl.STREAM_DRAW);
  sheetTex = texture(words.sheet.width, words.sheet.height);
  typeBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, typeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, words.data.byteLength + words.lean.byteLength, gl.STREAM_DRAW);
  // Another kind of shapes: they come in at once, and what passages had before no longer counts.
  $('theme').value = localStorage.getItem('theme') ?? '';
  if (!$('theme').value) $('theme').value = '';
  $('theme').onchange = e => { localStorage.setItem('theme', e.target.value); looks = []; scenes = []; chorusScene = null; if (now > 0) { reshape(); cut(false); } };
  $('words').onchange = e => {
    words.reset();
    const say = (m, failed) => {
      // The bar hides while a song plays, so it comes back for bad news.
      if (m.startsWith('No') && m.slice(0, 25) !== $('note').textContent.slice(0, 25)) wake(null, 8000);
      $('note').textContent = m; if (failed) e.target.checked = false; };
    lyrics(e.target.checked, got => { phrases = got; }, say);
  };
  new Float32Array(blood.memory.buffer, state, STATE)[FORM] = 1;
  resize();
  cut(false);
  addEventListener('resize', () => { resize(); cut(false); });
  requestAnimationFrame(frame);
  wake();
} catch (e) {
  $('note').textContent = `Could not start: ${e.message}. Run build.ps1 first?`;
  throw e;
}

// Two galaxies. Blood moves the stars; this file steers the galaxies with the music and draws.
import { analyser } from './sound.js';

const KICK = 0, SNARE = 1, LEVEL = 3, SECTION = 4, DROP = 5, STATE = 2352, BINS = 1024, CORE = 13;
const STARS = 1_000_000, NEEDLES = 40; // one star in 40 can also be drawn as a needle
const $ = id => document.getElementById(id), canvas = $('c'), calm = $('calm');
calm.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = m => { $('note').textContent = m; throw new Error(m); };
if (!gl?.getExtension('EXT_color_buffer_float')) fail('This browser or graphics card cannot draw this (needs WebGL 2 with float targets).');

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) fail(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'pos');
  gl.bindAttribLocation(p, 1, 'vel');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) fail(gl.getProgramInfoLog(p));
  const at = {};
  return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
}
// Red counts galaxy 0's stars on a pixel, green galaxy 1's, blue the light of shocks.
const dots = program(`
  in vec4 pos; uniform mat4 cam; uniform float px;
  out vec3 c;
  void main() {
    gl_Position = cam * vec4(pos.xyz, 1);
    float s = px / gl_Position.w;
    gl_PointSize = clamp(s, 1., 5.);
    float a = min(1., s * s) * (1. + pos.w * 2.);
    c = vec3(gl_VertexID % 2 == 0 ? vec2(a, 0) : vec2(0, a), pos.w * a);
  }`, `in vec3 c; out vec4 o; void main() { o = vec4(c, 1); }`);
const needles = program(`
  in vec4 pos; in vec4 vel; uniform mat4 cam; uniform float len, wide, aspect;
  out vec3 c;
  void main() {
    vec4 a = cam * vec4(pos.xyz, 1), b = cam * vec4(pos.xyz - vel.xyz * len * (.3 + pos.w), 1);
    vec2 d = (a.xy / a.w - b.xy / b.w) * vec2(aspect, 1);
    d = length(d) > 0. ? normalize(d) : vec2(1, 0);
    gl_Position = gl_VertexID == 2 ? b : a + vec4(vec2(-d.y / aspect, d.x) * (gl_VertexID == 0 ? wide : -wide), 0, 0);
    if (a.w < .1 || b.w < .1) gl_Position = vec4(9, 9, 9, 1);
    float v = 5. * (.4 + pos.w);
    c = vec3(gl_InstanceID % 2 == 0 ? vec2(v, 0) : vec2(0, v), pos.w * v);
  }`, `in vec3 c; out vec4 o; void main() { o = vec4(c, 1); }`);
// Turns star counts into a few flat inks with hard edges.
const ink = program(`void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`, `
  uniform sampler2D stars; uniform float gain, flip; uniform vec3 one, two, hot;
  out vec4 o;
  void main() {
    vec3 s = texelFetch(stars, ivec2(gl_FragCoord.xy), 0).rgb * gain;
    float n = s.r + s.g, v = log2(1. + n);
    vec3 own = s.r > s.g ? one : two;
    // Where both galaxies are dense they burn together.
    float mix2 = min(s.r, s.g) * 2.5;
    vec3 c = vec3(.02, .02, .035);
    c = mix(c, own * .3, smoothstep(.12, .3, v));
    c = mix(c, own, smoothstep(.95, 1.15, v));
    c = mix(c, hot, smoothstep(1., 1.3, log2(1. + mix2)));
    c = mix(c, vec3(1), smoothstep(3.1, 3.4, v));
    c = mix(c, vec3(1), smoothstep(.8, 1.2, s.b));
    o = vec4(mix(c, vec3(1) - step(.4, max(c.r, max(c.g, c.b))), flip), 1);
  }`);

let W, H, target, tex;
function resize() {
  const d = Math.min(1.5, devicePixelRatio);
  W = canvas.width = Math.max(1, Math.round(innerWidth * d));
  H = canvas.height = Math.max(1, Math.round(innerHeight * d));
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  gl.deleteTexture(tex);
  gl.deleteFramebuffer(target);
  gl.bindTexture(gl.TEXTURE_2D, tex = gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target = gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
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

let blood, state, spec, posAt, velAt, coreAt, posBuf, sharpBuf, count = STARS;
const sharp = new Float32Array(Math.ceil(STARS / (NEEDLES + 1)) * 8);
let now = 0, tick = 0, gap = 3.2, gapV = 0, side = 1, spin = 0, look = 0.6, punch = 0, shake = 0, kicks = 0, energy = 0, near = 4;
let dropAt = -99, shockAt = -99;
const old = [[0, 0, 0], [0, 0, 0]];

/** Steers both galaxies: they circle each other, and swapping `side` throws them through one another. */
function steer(section, dt) {
  const want = side * [3.0, 2.3, 1.7][section];
  gapV += ((want - gap) * 5 - gapV * 1.1) * dt;
  gap += gapV * dt;
  spin += dt * [0.12, 0.2, 0.35][section];
  const c = new Float32Array(blood.memory.buffer, coreAt, CORE * 2);
  for (const k of [0, 1]) {
    const s = k ? -0.5 : 0.5;
    const p = [Math.cos(spin) * gap * s - Math.sin(spin) * 0.3 * s, 0.25 * s, Math.sin(spin) * gap * s + Math.cos(spin) * 0.3 * s];
    // Each disc is tilted its own way, so they meet like crossed blades.
    const t = k ? 1.15 : -0.35, u = unit([1, 0, k ? 0.5 : -0.3]), v = unit(cross(unit([Math.sin(t) * 0.3, Math.cos(t), Math.sin(t)]), u)), u2 = cross(v, unit(cross(u, v)));
    c.set([...p, ...p.map((q, i) => (tick > 1 ? (q - old[k][i]) / dt : 0)), ...u2, ...v, now * 0.9], k * CORE);
    old[k] = p;
  }
}

let last = 0, busy = 8;
function frame(t) {
  requestAnimationFrame(frame);
  const real = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
  // A computer that cannot keep up gets fewer stars.
  busy += (Math.min(100, t - last) - busy) * 0.02;
  last = t;
  if (busy > 22 && count > 150000) { count = Math.floor(count * 0.8 / 2) * 2; busy = 14; }
  const bytes = new Uint8Array(blood.memory.buffer, spec, BINS);
  analyser?.getByteFrequencyData(bytes);
  blood.vis_hear(state, STATE, spec, BINS, real);
  const s = new Float32Array(blood.memory.buffer, state, 32), section = s[SECTION];
  energy += ((section === 2 ? 1 : section === 1 ? 0.45 : 0.1) - energy) * Math.min(1, real * 3);
  let kick = 0;
  if (s[DROP]) {
    dropAt = now;
    shockAt = now + 0.35;
    side = -side;
    gapV = side * 9;
    kicks = 0;
  } else if (s[KICK] && section) {
    kick = section === 2 ? 0.34 : 0.2;
    punch = 1;
    // In a loud part they tear through each other again every 16 kicks.
    if (section === 2 && ++kicks % 16 === 0) { side = -side; gapV = side * 7; shockAt = now + 0.3; }
  }
  if (s[SNARE] && section) shake = section === 2 ? 1 : 0.5;
  // Everything hangs for a moment on the drop, then runs.
  const sinceDrop = now - dropAt, speed = sinceDrop < 0.12 ? 0.05 : 0.45 + energy * 0.75;
  now += real;
  const dt = real * speed;
  punch *= Math.exp(-real * 7);
  shake *= Math.exp(-real * 9);
  tick++;
  canvas.dataset.stars = count;
  steer(section, dt);
  const wave = now - shockAt, shock = wave > 0 && wave < 1.2 ? 26 * (1 - wave / 1.2) : 0;
  blood.vis_stars(posAt, count * 4, velAt, count * 4, coreAt, CORE * 2, tick, dt, 7, kick, wave * 4, shock);

  look += real * (0.08 + energy * 0.22);
  const still = calm.checked ? 0 : 1;
  near += (([3.7, 3.2, 2.7][section] - 0.9 * Math.max(0, 1 - sinceDrop)) - near) * Math.min(1, real * 2.5);
  const high = 0.45 + 0.35 * Math.sin(now * 0.13), far = near - punch * 0.22 * still;
  const eye = [Math.cos(look) * Math.cos(high) * far, Math.sin(high) * far, Math.sin(look) * Math.cos(high) * far];
  // Tall screens step back so both galaxies fit.
  const cam = camera(eye, 0.25 * Math.sin(now * 0.17) + shake * still * 0.035 * Math.sin(now * 70), 1.5 * Math.min(1, W / H));

  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.enableVertexAttribArray(0);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(blood.memory.buffer, posAt, count * 4));
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 0);
  gl.disableVertexAttribArray(1);
  gl.useProgram(dots.p);
  gl.uniformMatrix4fv(dots.u('cam'), false, cam);
  gl.uniform1f(dots.u('px'), H * 0.006);
  gl.drawArrays(gl.POINTS, 0, count);

  // An odd step keeps both galaxies among the needles.
  const some = Math.floor(count / (NEEDLES + 1)), from = new Float32Array(blood.memory.buffer, posAt, count * 4), going = new Float32Array(blood.memory.buffer, velAt, count * 4);
  for (let i = 0; i < some; i++) for (let k = 0, a = i * (NEEDLES + 1) * 4; k < 4; k++) {
    sharp[i * 8 + k] = from[a + k];
    sharp[i * 8 + 4 + k] = going[a + k];
  }
  gl.enableVertexAttribArray(1);
  gl.bindBuffer(gl.ARRAY_BUFFER, sharpBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, sharp);
  for (const k of [0, 1]) { gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); gl.vertexAttribDivisor(k, 1); }
  gl.useProgram(needles.p);
  gl.uniformMatrix4fv(needles.u('cam'), false, cam);
  gl.uniform1f(needles.u('len'), 0.02 + energy * 0.1 + punch * 0.06);
  gl.uniform1f(needles.u('wide'), 0.006 + energy * 0.006);
  gl.uniform1f(needles.u('aspect'), W / H);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, some);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.BLEND);
  gl.disableVertexAttribArray(0);
  gl.disableVertexAttribArray(1);
  gl.useProgram(ink.p);
  gl.uniform1f(ink.u('gain'), 0.5 * (H / 1080) ** 2 * (STARS / count) * (1 + s[LEVEL] * 0.8 + punch * 0.8));
  gl.uniform1f(ink.u('flip'), sinceDrop < 0.12 && still ? 1 : 0);
  gl.uniform3f(ink.u('one'), 1, 0.05, 0.16);
  gl.uniform3f(ink.u('two'), 0.16, 0.3, 1);
  gl.uniform3f(ink.u('hot'), 1, 0.84, 0.1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

let idle;
const wake = () => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  // Nothing playing yet: look again later, since a source can take a while to start.
  idle = setTimeout(() => $('stop').hidden ? wake() : document.body.classList.add('idle'), 2500);
};
['pointermove', 'pointerdown', 'keydown'].forEach(e => addEventListener(e, wake));

try {
  blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm'))).instance.exports;
  blood.__wasm_call_ctors?.();
  const alloc = n => { const p = blood.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('out of memory'); new Uint8Array(blood.memory.buffer, p, n).fill(0); return p; };
  state = alloc(STATE * 4);
  spec = alloc(BINS);
  coreAt = alloc(CORE * 8);
  posAt = alloc(STARS * 16);
  velAt = alloc(STARS * 16);
  posBuf = gl.createBuffer();
  sharpBuf = gl.createBuffer();
  for (const [b, size] of [[posBuf, STARS * 16], [sharpBuf, sharp.byteLength]]) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, size, gl.STREAM_DRAW); }
  // Age 1 means every star is born on the first step; then ages are spread so they do not all die together.
  const vel = new Float32Array(blood.memory.buffer, velAt, STARS * 4);
  for (let i = 3; i < vel.length; i += 4) vel[i] = 1;
  steer(0, 0.016);
  blood.vis_stars(posAt, STARS * 4, velAt, STARS * 4, coreAt, CORE * 2, 0, 0.016, 7, 0, 0, 0);
  for (let i = 3; i < vel.length; i += 4) vel[i] = Math.random();
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
  wake();
} catch (e) {
  $('note').textContent = `Could not start: ${e.message}. Run build.ps1 first?`;
  throw e;
}

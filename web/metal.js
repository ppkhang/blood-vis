// Liquid chrome: the same scenes as the strips in form.js, poured in metal. Every body has a metal one, drawn ray by ray from distances
// instead of triangles, so that parts can melt together. It gives form.js the same picture as data: red how bright, green the rim, blue a
// gradient, alpha where it is. The bands of flat tones are cut from red at full size, so it can be drawn smaller and still have sharp edges.
export const SCALE = 0.5;

/** Colours for each step: page, light, metal, accent. The metal runs from nearly black over its colour to white. */
export const SHEEN = [
  ['0a1033 e8efff 4a68f0 8fa4ff'],
  ['cfdcff 101a4a 4a63e6 ff8fb0', '2b1a5e fff0fb c46bff ffb3e6', 'f6dfe6 4a1030 e0558c 5a7bff', '0b4a4a eafff6 2fd0aa ffe08a'],
  ['8fd8ff 06184a 2452ff ff5fa8', 'ffb3c8 3a0630 e0308a 2f5bff', 'e6e9f5 0a0d24 4a5cff ff8fc0', '1c2fb0 ffffff 6fc0ff ffd84a'],
  ['dfe6ff 05082a 1c3bff ff3fd0', '0a0a0c f4f4f4 ff5a1f ffd0a0', '001a33 eafcff 00a8ff c8ff00'],
  ['0a14ff ffffff c8ff00 05051a', 'ff4a00 fff3e8 2a1a40 ffd400', '120018 ffffff ff2fa0 7a2bff'],
  ['100004 ffffff ff1530 ff8a5c', 'c8ff00 05051a 1020ff ffffff', '1a0033 ffffff c8ff00 ff2fd0'],
  ['ff0f3a ffffff 20202c ffe600', '000000 ffffff ff0a1e 3a5bff', '0000ff ffffff ff2050 a8ff00'],
  ['000000 ffffff ffd400 ff3a00', 'f4f4f4 0a0a0a ff0a1e 0a0a0a'],
];

const DROPS = 6;
let splash = { at: -9, power: 0, seed: 0 };
/** A drum throws drops out of the metal. Not before the last ones are on their way, and softer than `least` only ripples. */
export function strike(now, power, least = 0.25) {
  if (power < least || now - splash.at < 0.3) return;
  splash = { at: now, power: Math.min(1, power), seed: (splash.seed + 1) % 50 };
}
/** What the shader wants to know about it: seconds since, how hard, which. */
export const splashing = now => [Math.min(9, now - splash.at), splash.power, splash.seed];

/** The metal bodies each form of form.js can take, by its number there. They share its camera, and take turns. */
export const CASTS = [[1], [1, 8, 9], [2, 10, 11], [3, 8, 12, 13], [4, 14], [5, 15], [6, 16], [7, 17, 18]];

/** The shader for one body. One each, because a shader with all of them takes seconds to prepare. */
export const fragment = body => `
  #define BODY ${body}
  out vec4 o; uniform vec2 res; uniform mat4 cam; uniform vec3 eye, splash; uniform vec4 voice; uniform float hits[10], flow, fill, apart, bass, turn; uniform int zero;
  const bool TUNNEL = BODY == 5 || BODY == 15;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
  // Evenly spread directions.
  vec3 spread(float i, float n) { float y = 1. - 2. * (i + .5) / n, a = i * 2.39996; return vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y)); }
  // How far part i of n has come while the scene fills up: the first is there at once.
  float grown(float i, float n) { return smoothstep(0., 1., fill * 1.12 * n - i); }
  float stick(vec3 p, vec3 d, float l, float a, float b) { float h = clamp(dot(p, d), 0., l); return length(p - d * h) - mix(a, b, h / l); }
  float shape(vec3 p) {
    float d = 9., t = flow, soft = mix(.7, .2, apart), far = 1. + apart * .7, thin = 1. - apart * .5;
    #if BODY == 2
    { // rings inside each other, with drops in the middle
      for (float i = 0.; i < 4.; i++) {
        float g = grown(i + 2., 6.) * (1. - apart); if (g <= 0.) continue;
        vec3 q = p; q.xy *= rot(i * 1.05 + t * .25 + turn * .3); q.yz *= rot(.9 + i * .8 + t * .17);
        d = melt(d, length(vec2(length(q.xz) - (.75 + i * .27) * (.5 + .5 * g), q.y)) - (.035 + .035 * g + .09 * hits[int(i) * 2 + 1]), .22);
      }
      for (float i = 0.; i < 3.; i++) d = melt(d, length(p - vec3(sin(i * 2.1 + t * .6), cos(i * 1.7 + t * .5), sin(i * 3.3 + t * .7)) * .38 * far) - (.27 + .12 * hits[int(i) * 3]) * max(.01, grown(i, 6.)) * thin, soft);
      return d;
    }
    #elif BODY == 3
    { // spikes
      d = length(p) - .42 * thin - .15 * bass;
      for (float i = 0.; i < 11.; i++) { float g = grown(i + 1., 12.) * thin; if (g > 0.) d = melt(d, stick(p, spread(i, 11.), (.95 + .55 * sin(i * 5.) * .5 + .7 * hits[int(i) % 10]) * g, .2, .012), .3); }
      return d;
    }
    #elif BODY == 4
    { // pillars, each one note range
      vec2 c = clamp(floor(p.xz / .56 + .5), -2., 2.); float id = mod(c.x * 3. + c.y * 7. + 20., 10.), g = grown(mod(c.x * 7. + c.y * 11. + 50., 25.), 25.);
      float h = (.25 + .35 * fract(sin(dot(c, vec2(12.9, 78.2))) * 437.5) + .8 * hits[int(id)]) * g;
      vec3 q = vec3(p.x - c.x * .56, p.y - clamp(p.y, -h, h), p.z - c.y * .56);
      return g < .02 ? length(p.xz - c * .56) + .3 : length(q) - (.235 - .09 * apart) * g;
    }
    #elif BODY == 5
    { // a tube you are inside of
      float ring = abs(mod(p.z + t * 1.6, .9) - .45), a = atan(p.y, p.x), r = length(p.xy);
      int k = int(mod(floor((p.z + t * 1.6) / .9), 10.));
      return melt(length(vec2(r - 1.25 + .1 * sin(a * 3. + t), ring)) - .1 - .22 * hits[k] * .6, 1.75 - r + .1 * sin(a * 5. + p.z * 2. + t), .5);
    }
    #elif BODY == 6
    { // a sheet of liquid, drops over it
      float r = length(p.xz), y = .16 * sin(p.x * 2.1 + t * 1.3) + .13 * sin(p.z * 2.7 - t) + .1 * sin((p.x + p.z) * 3.3 + t * 1.7);
      for (float i = 0.; i < 4.; i++) y += hits[int(i) * 2] * .5 * exp(-5. * dot(p.xz - 1.1 * vec2(cos(i * 1.7), sin(i * 1.7)), p.xz - 1.1 * vec2(cos(i * 1.7), sin(i * 1.7))));
      vec2 w = vec2((abs(p.y - y + .25) - .04) * .6, r - 2.1 * smoothstep(0., .7, fill));
      d = min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .07;
      for (float i = 0.; i < 4.; i++) { float g = grown(i + 2., 6.); d = melt(d, length(p - vec3(1.1 * cos(i * 1.7), .25 + .25 * sin(t + i * 2.) + .6 * hits[int(i) * 2], 1.1 * sin(i * 1.7)) * far) - .2 * max(g, .01), .35); }
      return d;
    }
    #elif BODY == 7
    { // strands around each other
      for (float i = 0.; i < 4.; i++) { float g = grown(i, 4.), a = p.y * (1.5 - apart) + t * .7 + i * 1.571;
        if (g > 0.) d = melt(d, max(length(p.xz - vec2(sin(a), cos(a)) * (.45 + .12 * sin(p.y * 2. + t + i)) * far) - (.15 + .05 * sin(p.y * 4. - t * 2. + i * 2.) + .14 * hits[int(i) * 2 + 1]) * thin * g, abs(p.y) - 1.45 * g) * .8, .28); }
      return d;
    }
    #elif BODY == 8
    { // a knot
      vec3 q = p; q.yz *= rot(1.1 + .3 * sin(t * .4)); q.xy *= rot(t * .3 + turn * .3);
      float a = atan(q.y, q.x), k = a * 1.5, g = smoothstep(0., 1., fill * 1.1);
      vec2 c = vec2(length(q.xy) - .95, q.z) * rot(k + t * .5); c.x = abs(c.x) - .36 * far;
      float n = (a / 6.2832 + .5) * 5.; int i = int(n) % 5, j = (i + 1) % 5;
      return (length(c) - (.06 + .13 * g) * thin - .13 * mix(hits[i * 2], hits[j * 2], smoothstep(0., 1., fract(n)))) * .7 + max(0., abs(a) / 3.1416 - g * 1.05) * .8;
    }
    #elif BODY == 9
    { // a flower, its petals open with the notes
      d = length(p) - .3 * thin - .1 * bass;
      for (float l = 0.; l < 2.; l++) {
        vec3 q = p; q.xy *= rot(l * .45 + t * (.2 - l * .35)); float n = 7. - l * 2., s = 6.2832 / n, a = atan(q.y, q.x), i = floor(a / s + .5), g = grown(mod(i + n, n) + l * 7. + 1., 13.) * thin;
        if (g <= 0.) { d = min(d, max(.1, length(p) * .3)); continue; }
        q.xy *= rot(-i * s); q.xz *= rot(-.25 - l * .5 + .2 * sin(t + l));
        q.x -= (.75 - l * .2) * far; vec3 w = vec3(.55 - l * .12 + .4 * hits[int(mod(i + n, n))], .27, .09) * g;
        float m = length(q / w); d = melt(d, m * (m - 1.) / max(length(q / (w * w)), .01) * .8, .2);
      }
      return d;
    }
    #elif BODY == 10
    { // two wheels with teeth, one through the other
      for (float l = 0.; l < 2.; l++) {
        vec3 q = p; q.x += (l - .5) * .9 * (1. + apart); if (l > .5) q.yz = q.zy; q.xy *= rot((l < .5 ? 1. : -1.) * (t * .5 + turn * .5));
        float g = .35 + .65 * grown(l * 2., 4.), a = atan(q.y, q.x), i = floor(a / .6283 + .5), r = length(q.xy); vec3 k = q; k.xy *= rot(-i * .6283);
        float ring = length(vec2(r - .72 * g, q.z)) - .13 * thin, tooth = length(k - vec3(clamp(k.x, .72 * g, (.9 + .35 * hits[int(mod(i + 10., 10.))]) * g), 0, 0)) - .1 * thin;
        d = melt(d, melt(ring, tooth, .12), .18);
      }
      return melt(d, length(p) - .2 * thin - .15 * bass, .3);
    }
    #elif BODY == 11
    { // a cube of cubes that breathes apart
      vec3 q = p; q.xz *= rot(t * .3 + turn * .3); q.xy *= rot(.5 + .2 * sin(t * .3));
      float gap = .56 * (1. + .25 * bass + apart * .5); vec3 c = clamp(floor(q / gap + .5), -1., 1.); float id = c.x * 9. + c.y * 3. + c.z + 13., g = grown(mod(id * 11., 27.), 27.);
      vec3 e = abs(q - c * gap) - (.1 + .11 * hits[int(mod(id, 10.))]) * g;
      return g < .02 ? max(length(e) * .5, .12) : (length(max(e, 0.)) + min(max(e.x, max(e.y, e.z)), 0.) - .11 * g) * .85;
    }
    #elif BODY == 12
    { // a sparkle, with little ones around it
      for (float i = 0.; i < 4.; i++) {
        float g = grown(i * 1.2, 4.6); if (g <= 0.) continue;
        vec3 q = p; float size = 1.; if (i > 0.) { float a = i * 2.1 + t * .5; q -= vec3(cos(a), sin(a * 1.3) * .8, sin(a)) * 1.15 * far; size = .32 + .25 * hits[int(i) * 2]; }
        q.xy *= rot(t * .3 + i); q.xz *= rot(t * .4 + i * 2.); q /= size;
        vec3 b = abs(q); float l = (1.25 + .5 * hits[int(i) * 3]) * g * thin;
        b = b.y > b.x ? b.yxz : b; b = b.z > b.x ? b.zyx : b;
        d = melt(d, (stick(b, vec3(1, 0, 0), l, .17 * g, .008) - .16 * g * exp(-b.x * 4.)) * size * .7, i > 0. ? .12 : .01);
      }
      return d;
    }
    #elif BODY == 13
    { // a fan of swords
      vec3 q = p; q.xz *= rot(.35 * sin(t * .5)); q.xy *= rot(t * .25 + turn * .3);
      float a = atan(q.y, q.x), i = floor(a / .6283 + .5), j = mod(i + 10., 10.), g = grown(mod(j * 3., 10.) + 1., 11.) * thin; q.xy *= rot(-i * .6283);
      d = length(p) - .28 * thin - .12 * bass;
      float l = (1. + .25 * mod(j, 2.) + .6 * hits[int(j)]) * max(g, .01), x = clamp(q.x / l, 0., 1.), w = .17 * g * (1. - x * x);
      return melt(d, (abs(q.y) + abs(q.z) * 2.4 + max(0., q.x - l) - w) * .36, .1);
    }
    #elif BODY == 14
    { // a totem: a stack of discs, low notes at the bottom
      float i = clamp(floor(p.y / .25 + .5), -4., 4.), h = 9.;
      for (float k = -1.; k < 2.; k++) {
        float n = clamp(i + k, -4., 4.), g = grown(n + 4., 9.); if (g <= 0.) continue;
        vec2 c = p.xz - .12 * (1. + apart * 3.) * vec2(sin(t + n * .9), cos(t * .8 + n * .9));
        vec2 e = vec2(length(c) - (.42 + .17 * sin(n * 2.2) + .75 * hits[int(n) + 4]) * g, abs(p.y - n * .25 * (1. + apart * .4)) - .01);
        h = melt(h, length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .095 * g, .1);
      }
      return min(h, max(.15, length(p) - 1.6)) * .8;
    }
    #elif BODY == 15
    { // a screw you fly down
      float a = atan(p.y, p.x), r = length(p.xy), z = p.z + t * 1.6 + a * 2. * .9 / 6.2832, ring = abs(mod(z, .9) - .45);
      int k = int(mod(floor((p.z + t * 1.6) / .9), 10.));
      return melt(length(vec2(r - 1.3, ring)) - .17 - .1 * hits[k], 1.7 - r + .16 * sin(a * 6. - p.z * 1.5), .4) * .75;
    }
    #elif BODY == 16
    { // a crown of splashed liquid
      float a = atan(p.z, p.x) + t * .2, n = a / .6283, i = floor(n + .5), j = mod(i + 10., 10.), u = n - i, r = length(p.xz), g = smoothstep(0., .8, fill);
      float c = cos(u * 3.1416), h = (.25 + .25 * c * c + (.7 * hits[int(j)] + .12 * sin(t * 2. + j * 2.)) * c * c) * g, wall = .95 * g + .22 * max(0., p.y + .4);
      vec2 e = vec2(r - wall, p.y + .4 - clamp(p.y + .4, 0., h));
      d = length(e) - .085; d = melt(d, length(vec2(max(0., r - 1.5 * g), p.y + .48)) - .07, .25);
      vec2 w = vec2(r - 1.05 * g - .15 * h, u * .6283 * r); d = melt(d, length(vec3(w, p.y + .4 - h - .2 - .5 * hits[int(j)] - apart * .3)) - .1 * g, .2);
      return melt(d, length(p - vec3(0, .1 + .7 * bass + .1 * sin(t * 2.), 0)) - .2 * g, .3) * .6;
    }
    #elif BODY == 17
    { // a spring
      float a = atan(p.z, p.x), pitch = .46 * (1. + .3 * voice.x + apart * .4), y = p.y / pitch - a / 6.2832 - t * .25, i = floor(y + .5), tall = 1.35 * smoothstep(0., 1., fill * 1.1);
      float r = .62 + .12 * sin(p.y * 2.5 + t) + .35 * hits[int(mod(i + 50., 10.))] * exp(-4. * (y - i) * (y - i));
      d = length(vec2(length(p.xz) - r, (y - i) * pitch)) - .13 * thin;
      return max(d, abs(p.y) - tall) * .72;
    }
    #elif BODY == 18
    { // a band with a twist in it
      vec3 q = p; q.yz *= rot(1.2 + .25 * sin(t * .4)); q.xy *= rot(t * .25);
      float a = atan(q.y, q.x), g = smoothstep(0., 1., fill * 1.1), n = (a / 6.2832 + .5) * 10.; vec2 c = vec2(length(q.xy) - .98, q.z) * rot(a * 1.5 + t * .4);
      float w = (.26 + .2 * mix(hits[int(n) % 10], hits[(int(n) + 1) % 10], fract(n))) * g * thin;
      vec2 e = abs(c) - vec2(w, .015); return (length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .055) * .6 + max(0., abs(a) / 3.1416 - g * 1.05) * .8;
    }
    #else
    // drops around a big one: the calm body
    d = length(p) - .5 * thin - .12 * bass;
    for (float i = 0.; i < 8.; i++) { float g = grown(i + 1., 9.); if (g > 0.) d = melt(d, length(p - spread(i, 8.) * (.72 + .12 * sin(t * .8 + i * 2.) + .25 * hits[int(i) + 1]) * far * (.4 + .6 * g)) - (.24 + .07 * sin(i * 4.)) * thin * g, soft * .75); }
    return d;
    #endif
  }
  float map(vec3 p) {
    // The singer bends whatever is on show, the same as with the strips. x: tall or flat. y: twist. z: open. w: how hard, which makes it ripple.
    float v = clamp(voice.x, -1., 1.2); vec3 q = p;
    if (TUNNEL) { q.xy *= rot(voice.y * p.z * .35); q.xy /= 1. - .22 * v + .15 * voice.z; }
    else { q.y /= 1. + .55 * v; q.xz /= 1. - .25 * v; q.xz *= rot(voice.y * q.y); q /= 1. + .25 * voice.z; }
    // Some bodies are slim by nature, and would be lost on the page.
    float size = BODY == 7 ? 1.4 : BODY < 2 || BODY == 12 || BODY == 18 ? 1.25 : BODY == 3 || BODY == 8 || BODY == 9 || BODY == 10 || BODY == 13 || BODY == 17 ? 1.2 : 1., d = shape(q / size) * size;
    float age = splash.x;
    if (age < .7) {
      d += splash.y * .07 * sin(length(p) * 11. - age * 34.) * exp(-age * 6.);
      if (!TUNNEL) { // the drops all fly equally far out, so away from that shell there is nothing to work out
        float away = .55 + age * (3.6 - 2. * age) * (.5 + .5 * splash.y), big = .2 * splash.y * (1. - age / .7), gap = abs(length(p) - away) - big;
        if (gap > .35) d = min(d, gap);
        else for (float i = 0.; i < ${DROPS}.; i++) d = melt(d, length(p - spread(mod(i + splash.z, ${DROPS}.), ${DROPS}.).yxz * away) - big, .3);
      }
    }
    return d + voice.w * .05 * sin(p.x * 9. + flow * 6.) * sin(p.y * 8.) * sin(p.z * 9.);
  }
  void main() {
    vec2 q = (gl_FragCoord.xy - .5 * res) / res.y;
    // The camera, back out of the matrix the strips are drawn with.
    vec3 x = normalize(vec3(cam[0][0], cam[1][0], cam[2][0])), y = normalize(vec3(cam[0][1], cam[1][1], cam[2][1])), z = -vec3(cam[0][3], cam[1][3], cam[2][3]);
    vec3 rd = normalize((x * q.x + y * q.y) * 2. / 1.7 - z), p = eye;
    // Nothing is further out than this, so most of the empty page costs nothing.
    float b = dot(eye, rd), reach = 2.8, hit = b * b - dot(eye, eye) + reach * reach, far = 0., end = 12.;
    if (!TUNNEL && hit < 0.) { o = vec4(0); return; }
    if (!TUNNEL) { far = max(0., -b - sqrt(hit)); end = -b + sqrt(hit); }
    bool on = false;
    for (int i = 0; i < 64; i++) { p = eye + rd * far; float d = map(p); if (d < .003) { on = true; break; } far += d * .75; if (far > end) break; }
    if (!on) { o = vec4(0); return; }
    // In a loop with an end the compiler can't know, or Windows copies all the shapes four times and the page hangs while it does.
    vec3 n = vec3(0);
    for (int i = min(0, zero); i < 4; i++) { vec3 e = vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) * 2. - 1.; n += e * map(p + e * .003); }
    n = normalize(n);
    vec3 r = reflect(rd, n);
    // A made-up room of soft stripes, mirrored.
    float m = .5 + .5 * sin((r.y + .35 * sin(r.x * 3. + flow * .6)) * 6. + r.z * 2.2), rim = pow(1. - max(0., dot(-rd, n)), 3.);
    m = mix(m, smoothstep(-.25, .2, r.y), .35);
    m = mix(m, 1., rim * .6) * smoothstep(-1.4, .1, n.y + .6 * n.x + .5);
    if (TUNNEL) m *= 1. - smoothstep(3., 11., far);
    o = vec4(m, rim, fract(n.y * .5 + .5), 1);
  }`;

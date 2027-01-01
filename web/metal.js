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

export const FRAGMENT = `
  out vec4 o; uniform vec2 res; uniform mat4 cam; uniform vec3 eye, splash; uniform vec4 voice; uniform float hits[10], flow, fill, apart, bass, turn; uniform int body;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
  // Evenly spread directions.
  vec3 spread(float i, float n) { float y = 1. - 2. * (i + .5) / n, a = i * 2.39996; return vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y)); }
  // How far part i of n has come while the scene fills up: the first is there at once.
  float grown(float i, float n) { return smoothstep(0., 1., fill * 1.12 * n - i); }
  float stick(vec3 p, vec3 d, float l, float a, float b) { float h = clamp(dot(p, d), 0., l); return length(p - d * h) - mix(a, b, h / l); }
  float shape(vec3 p) {
    float d = 9., t = flow, soft = mix(.7, .2, apart), far = 1. + apart * .7, thin = 1. - apart * .5;
    if (body == 2) { // rings inside each other, with drops in the middle
      for (float i = 0.; i < 4.; i++) {
        float g = grown(i + 2., 6.) * (1. - apart); if (g <= 0.) continue;
        vec3 q = p; q.xy *= rot(i * 1.05 + t * .25 + turn * .3); q.yz *= rot(.9 + i * .8 + t * .17);
        d = melt(d, length(vec2(length(q.xz) - (.75 + i * .27) * (.5 + .5 * g), q.y)) - (.035 + .035 * g + .09 * hits[int(i) * 2 + 1]), .22);
      }
      for (float i = 0.; i < 3.; i++) d = melt(d, length(p - vec3(sin(i * 2.1 + t * .6), cos(i * 1.7 + t * .5), sin(i * 3.3 + t * .7)) * .38 * far) - (.27 + .12 * hits[int(i) * 3]) * max(.01, grown(i, 6.)) * thin, soft);
      return d;
    }
    if (body == 3) { // spikes
      d = length(p) - .42 * thin - .15 * bass;
      for (float i = 0.; i < 11.; i++) { float g = grown(i + 1., 12.) * thin; if (g > 0.) d = melt(d, stick(p, spread(i, 11.), (.95 + .55 * sin(i * 5.) * .5 + .7 * hits[int(i) % 10]) * g, .2, .012), .3); }
      return d;
    }
    if (body == 4) { // pillars, each one note range
      vec2 c = clamp(floor(p.xz / .56 + .5), -2., 2.); float id = mod(c.x * 3. + c.y * 7. + 20., 10.), g = grown(mod(c.x * 7. + c.y * 11. + 50., 25.), 25.);
      float h = (.25 + .35 * fract(sin(dot(c, vec2(12.9, 78.2))) * 437.5) + .8 * hits[int(id)]) * g;
      vec3 q = vec3(p.x - c.x * .56, p.y - clamp(p.y, -h, h), p.z - c.y * .56);
      return g < .02 ? length(p.xz - c * .56) + .3 : length(q) - (.235 - .09 * apart) * g;
    }
    if (body == 5) { // a tube you are inside of
      float ring = abs(mod(p.z + t * 1.6, .9) - .45), a = atan(p.y, p.x), r = length(p.xy);
      int k = int(mod(floor((p.z + t * 1.6) / .9), 10.));
      return melt(length(vec2(r - 1.25 + .1 * sin(a * 3. + t), ring)) - .1 - .22 * hits[k] * .6, 1.75 - r + .1 * sin(a * 5. + p.z * 2. + t), .5);
    }
    if (body == 6) { // a sheet of liquid, drops over it
      float r = length(p.xz), y = .16 * sin(p.x * 2.1 + t * 1.3) + .13 * sin(p.z * 2.7 - t) + .1 * sin((p.x + p.z) * 3.3 + t * 1.7);
      for (float i = 0.; i < 4.; i++) y += hits[int(i) * 2] * .5 * exp(-5. * dot(p.xz - 1.1 * vec2(cos(i * 1.7), sin(i * 1.7)), p.xz - 1.1 * vec2(cos(i * 1.7), sin(i * 1.7))));
      vec2 w = vec2((abs(p.y - y + .25) - .04) * .6, r - 2.1 * smoothstep(0., .7, fill));
      d = min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .07;
      for (float i = 0.; i < 4.; i++) { float g = grown(i + 2., 6.); d = melt(d, length(p - vec3(1.1 * cos(i * 1.7), .25 + .25 * sin(t + i * 2.) + .6 * hits[int(i) * 2], 1.1 * sin(i * 1.7)) * far) - .2 * max(g, .01), .35); }
      return d;
    }
    if (body == 7) { // strands around each other
      for (float i = 0.; i < 4.; i++) { float g = grown(i, 4.), a = p.y * (1.5 - apart) + t * .7 + i * 1.571;
        if (g > 0.) d = melt(d, max(length(p.xz - vec2(sin(a), cos(a)) * (.45 + .12 * sin(p.y * 2. + t + i)) * far) - (.15 + .05 * sin(p.y * 4. - t * 2. + i * 2.) + .14 * hits[int(i) * 2 + 1]) * thin * g, abs(p.y) - 1.45 * g) * .8, .28); }
      return d;
    }
    // drops around a big one: the calm body
    d = length(p) - .5 * thin - .12 * bass;
    for (float i = 0.; i < 8.; i++) { float g = grown(i + 1., 9.); if (g > 0.) d = melt(d, length(p - spread(i, 8.) * (.72 + .12 * sin(t * .8 + i * 2.) + .25 * hits[int(i) + 1]) * far * (.4 + .6 * g)) - (.24 + .07 * sin(i * 4.)) * thin * g, soft * .75); }
    return d;
  }
  float map(vec3 p) {
    // The singer bends whatever is on show, the same as with the strips. x: tall or flat. y: twist. z: open. w: how hard, which makes it ripple.
    float v = clamp(voice.x, -1., 1.2); vec3 q = p;
    if (body == 5) { q.xy *= rot(voice.y * p.z * .35); q.xy /= 1. - .22 * v + .15 * voice.z; }
    else { q.y /= 1. + .55 * v; q.xz /= 1. - .25 * v; q.xz *= rot(voice.y * q.y); q /= 1. + .25 * voice.z; }
    // Some bodies are slim by nature, and would be lost on the page.
    float size = body == 7 ? 1.4 : body == 3 ? 1.2 : body < 2 ? 1.25 : 1., d = shape(q / size) * size;
    float age = splash.x;
    if (age < .7) {
      d += splash.y * .07 * sin(length(p) * 11. - age * 34.) * exp(-age * 6.);
      if (body != 5) { // the drops all fly equally far out, so away from that shell there is nothing to work out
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
    if (body != 5 && hit < 0.) { o = vec4(0); return; }
    if (body != 5) { far = max(0., -b - sqrt(hit)); end = -b + sqrt(hit); }
    bool on = false;
    for (int i = 0; i < 64; i++) { p = eye + rd * far; float d = map(p); if (d < .003) { on = true; break; } far += d * .75; if (far > end) break; }
    if (!on) { o = vec4(0); return; }
    // In a loop with an end the compiler can't know, or Windows copies all the shapes four times and the page hangs while it does.
    vec3 n = vec3(0);
    for (int i = min(0, body); i < 4; i++) { vec3 e = vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) * 2. - 1.; n += e * map(p + e * .003); }
    n = normalize(n);
    vec3 r = reflect(rd, n);
    // A made-up room of soft stripes, mirrored.
    float m = .5 + .5 * sin((r.y + .35 * sin(r.x * 3. + flow * .6)) * 6. + r.z * 2.2), rim = pow(1. - max(0., dot(-rd, n)), 3.);
    m = mix(m, smoothstep(-.25, .2, r.y), .35);
    m = mix(m, 1., rim * .6) * smoothstep(-1.4, .1, n.y + .6 * n.x + .5);
    if (body == 5) m *= 1. - smoothstep(3., 11., far);
    o = vec4(m, rim, fract(n.y * .5 + .5), 1);
  }`;

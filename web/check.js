// Plays the demo song through Blood faster than real time and compares what it heard with the drums
// that are really there. In the page's console: (await import('./check.js')).check()
import { demoSong, denseSong, sungSong, newAnalyser, tracks, TRACKS } from './sound.js';

export async function check() {
  const song = await demoSong(), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm'))).instance.exports;
  const state = blood.blood_alloc(2402 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
  new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
  const off = new OfflineAudioContext(song.numberOfChannels, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off);
  src.buffer = song;
  src.connect(an).connect(off.destination);
  src.start();
  const got = { kick: [], snare: [] }, sections = [], drops = [], dt = 1 / 60;
  let old = -1;
  const step = i => {
    const t = i * dt;
    if (t > song.duration - 0.05) return;
    off.suspend(t).then(() => {
      an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
      blood.vis_hear(state, 2402, spec, 1024, dt);
      const s = new Float32Array(blood.memory.buffer, state, 16);
      // Drums in a quiet part are ignored by the page, so they are ignored here.
      if (s[0] && s[4]) got.kick.push(t);
      if (s[1] && s[4]) got.snare.push(t);
      if (s[5]) drops.push(+t.toFixed(1));
      if (s[4] !== old) sections.push([+t.toFixed(1), old = s[4]]);
      step(i + 1);
      off.resume();
    });
  };
  step(1);
  await off.startRendering();
  // The drums as written in demoSong.
  const want = { kick: [], snare: [] };
  for (let i = 16; i < 84; i++) {
    const loud = i >= 48;
    if (i >= 40 && !loud) continue;
    if (loud || i % 2 === 0) want.kick.push(i * 0.4);
    if (i % 2) want.snare.push(i * 0.4);
  }
  const near = (g, w) => g - w > -0.02 && g - w < 0.09;
  const score = k => ({ real: want[k].length, found: want[k].filter(w => got[k].some(g => near(g, w))).length, false: got[k].filter(g => !want[k].some(w => near(g, w))).map(g => +g.toFixed(2)) });
  return { kick: score('kick'), snare: score('snare'), sections, drops };
}

/** Plays each test track through Blood and returns how the form ends up, plus what Blood measured. */
export async function forms() {
  return Object.fromEntries(await Promise.all(TRACKS.map(async name => {
    const song = await tracks([name], 14), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm'))).instance.exports;
    const state = blood.blood_alloc(2402 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
    new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
    const off = new OfflineAudioContext(song.numberOfChannels, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off), dt = 1 / 60;
    src.buffer = song;
    src.connect(an).connect(off.destination);
    src.start();
    const sum = new Float32Array(12), count = { NOTE: 0, CHORD: 0, GAP: 0, BEAT: 0, HAT: 0 };
    const fine = blood.blood_alloc(1024, 16) >>> 0, side = blood.blood_alloc(1024, 16) >>> 0;
    let bpm = 0, tierSeen = 0, powerSeen = 0, leadSeen = 0;
    let n = 0;
    const step = i => {
      if (i * dt > 12) return;
      off.suspend(i * dt).then(() => {
        an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
        blood.vis_hear(state, 2402, spec, 1024, dt);
        an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
        an.side.getByteFrequencyData(new Uint8Array(blood.memory.buffer, side, 1024));
        blood.vis_lead(state, 2402, fine, 1024, side, 1024, dt);
        if (i * dt > 5) { new Float32Array(blood.memory.buffer, state + 36 * 4, 12).forEach((v, k) => sum[k] += v); n++; }
        const all = new Float32Array(blood.memory.buffer, state, 64);
        for (const [k, slot] of [['NOTE', 48], ['CHORD', 50], ['GAP', 52], ['BEAT', 54], ['HAT', 2]]) count[k] += all[slot];
        bpm = Math.round(all[53]);
        tierSeen = all[13]; powerSeen = all[43]; leadSeen = all[17];
        step(i + 1);
        off.resume();
      });
    };
    step(1);
    await off.startRendering();
    const at = k => +(sum[k] / n).toFixed(2);
    return [name, { light: at(8), flower: at(9), machine: at(10), blade: at(11), full: at(0), busy: at(1), bright: at(2), bass: at(3), bpm, tier: tierSeen, power: +powerSeen.toFixed(2), lead: +leadSeen.toFixed(2), ...count }];
  })));
}

/** Plays test tracks through the real page at an exact 60 frames a second and lays 16 moments out over it. */
/** `sung`: phrases to show, as [{ text, at, times, out }]. */
export async function film(names, each = 14, from = 4, sung = []) {
  // 'dense': the squashed rock mix.
  // No names: the song with a build-up and a drop.
  const { step, takeOver, singAlong } = await import('./picture/form.js'), canvas = document.getElementById('c'), song = names === 'chorus' ? await chorusSong(7) : names === 'groove' ? (await grooveSong()).song : names === 'force' ? await forceSong() : names === 'dense' ? (await denseSong(1, each)).song : names === 'sung' ? (await sungSong()).song : names ? await tracks(names, each) : await demoSong();
  const off = new OfflineAudioContext(song.numberOfChannels, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off), dt = 1 / 60;
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d'), end = song.duration - 0.1, gl = canvas.getContext('webgl2'), ms = [], seen = [], change = [], turns = [], fills = [], edge = new Float32Array(576).fill(-1), way = new Int8Array(576), small = new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true }), half = new OffscreenCanvas(256, 144).getContext('2d'), forms = [];
  // Averaged down in two steps, or fine lines count as change.
  half.imageSmoothingQuality = small.imageSmoothingQuality = 'high';
  let old;
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  src.buffer = song;
  src.connect(an).connect(off.destination);
  src.start();
  takeOver(true);
  let shot = 0, spot = 0;
  if (sung.length) singAlong(sung, () => spot);
  const next = i => {
    if (i * dt > end) return;
    off.suspend(i * dt).then(() => {
      const t = performance.now();
      spot = i * dt;
      step(dt, an);
      // Reading a pixel back waits for the graphics card, so the time covers all the work.
      if (i % 20 === 0) { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
      ms.push(performance.now() - t);
      fills.push(+canvas.dataset.fill);
      if (canvas.dataset.form !== forms.at(-1)) forms.push(canvas.dataset.form);
      // How much of the picture gets clearly lighter or darker every 1/30 s, in percent.
      if (i % 2 === 0 && i * dt > from) {
        half.drawImage(canvas, 0, 0, 256, 144);
        small.drawImage(half.canvas, 0, 0, 32, 18);
        const d = small.getImageData(0, 0, 32, 18).data, light = Array.from({ length: 576 }, (_, k) => (d[k * 4] * 0.3 + d[k * 4 + 1] * 0.6 + d[k * 4 + 2] * 0.1) / 255);
        if (old) change.push(Math.round(light.filter((v, k) => Math.abs(v - old[k]) > 0.1).length / 5.76));
        // A spot turns when it goes at least a tenth lighter or darker, back from where it last turned.
        const now = [0, 0];
        light.forEach((v, k) => {
          if (edge[k] < 0 || way[k] * (v - edge[k]) > 0) edge[k] = v;
          else if (Math.abs(v - edge[k]) >= 0.1) { way[k] = Math.sign(v - edge[k]); edge[k] = v; now[way[k] > 0 ? 1 : 0]++; }
        });
        turns.push([i * dt, ...now]);
        old = light;
      }
      if (shot < 16 && i * dt >= from + (end - from) * shot / 16) {
        g.drawImage(canvas, (shot % 4) * sheet.width / 4, Math.floor(shot / 4) * sheet.height / 4, sheet.width / 4, sheet.height / 4);
        seen.push(canvas.dataset.form[0] + canvas.dataset.step);
        shot++;
      }
      next(i + 1);
      off.resume();
    });
  };
  const began = performance.now();
  next(1);
  await off.startRendering();
  const total = performance.now() - began;
  // Seizure guideline (WCAG 2.3.1): no more than 3 flashes in any second, one being a quarter of the picture going lighter
  // and back, or darker and back, together: within two samples. Spots a pattern passes over one by one are not a flash.
  let blink = [0, 0], last = -1;
  const flips = [];
  turns.forEach(([t, down, up], n) => {
    const [, d, u] = turns[n - 1] ?? [0, 0, 0], big = up + u >= 144 && up + u > down + d ? 1 : down + d >= 144 ? 0 : -1;
    if (big >= 0 && big !== last) { flips.push(t); last = big; }
  });
  for (const t of flips) { const n = flips.filter(x => x >= t && x < t + 1).length / 2; if (n > blink[0]) blink = [n, +t.toFixed(1)]; }
  // Each time a scene starts over: how empty, and how many seconds until it was full. 0 if the next one came first.
  const starts = fills.map((f, i) => i && f < fills[i - 1] ? i : 0).filter(Boolean);
  const builds = starts.map((i, n) => { const end = starts[n + 1] ?? fills.length, full = fills.slice(i, end).findIndex(f => f > 0.99); return `${(i / 60).toFixed(1)}: ${fills[i]} ${full < 0 ? 0 : (full / 60).toFixed(1)}`; });
  takeOver(false);
  document.getElementById('sheet')?.remove();
  sheet.id = 'sheet';
  sheet.style.cssText = 'position:fixed;inset:0;width:100%;z-index:9';
  document.body.append(sheet);
  return { blink, builds, moves: change, frames: ms.length, msPerFrame: +(total / ms.length).toFixed(1), seen: seen.join(' '), forms: forms.join(' '), change: Math.round(change.reduce((a, b) => a + b, 0) / change.length), flashes: +(change.filter(c => c > 50).length / (change.length / 30)).toFixed(1) };
}

/** What was heard of a split song must reach the picture once, on any screen, and a track with only leftovers must stay silent. */
export async function split() {
  const { put, finish, nameOf, kept, keep, WIDE, STEP } = await import('./parts.js'), n = 600, wide = WIDE.length, at = slot => WIDE.findIndex(w => w[0] === slot), KICK = 0, LEVEL = 3, VOICE = 25, PHRASE = 10;
  const made = level => { const heard = new Float32Array(n * wide); for (let i = 30; i < n; i += 30) heard[i * wide + at(KICK)] = 1; return { heard: finish(heard, level, -10), last: -1 }; };
  const sings = made(Float32Array.from({ length: n }, (_, i) => i % 300 < 60 ? -70 : -14)), play = (song, fps, loud = 1, from = 0) => { let kicks = 0, lines = 0, voice = 0; for (let t = from; t < n * STEP; t += 1 / fps) { const s = new Float32Array(64); s[LEVEL] = loud; put(s, song, t); kicks += s[KICK]; lines += s[PHRASE]; voice = Math.max(voice, s[VOICE]); } return [kicks, lines, voice > 0.3]; };
  const want = '19,2,true', fast = play(sings, 144), slow = play(sings, 30), none = play(made(new Float32Array(n).fill(-62)), 60), off = play(sings, 60, 0);
  put(new Float32Array(64).fill(1), sings, 1);
  const s = new Float32Array(64).fill(1); put(s, sings, 9);
  // A kept split comes back as it was, under a name of its own, and can be thrown away again.
  const [name, other] = await Promise.all([[1, 2, 3], [1, 2, 4]].map(b => nameOf(new Uint8Array(b).buffer)));
  await keep(name, { heard: sings.heard, holds: [[1, 2.5, 3.25]] }, 1e9);
  const same = await kept(name), remembers = name !== other && await kept(other) === null && String(same?.holds) === '1,2.5,3.25' && same.heard.length === sings.heard.length && same.heard.every((v, i) => v === sings.heard[i]);
  await (await caches.open('splits')).delete(name);
  return { remembers, fast: String(fast) === want, slow: String(slow) === want, leftovers: !none[1] && !none[2], silence: !off[0] && !off[1] && !off[2], jump: s[KICK] === 0, got: [fast, slow, none, off] };
}

/** The ears for the single tracks, on tracks made here, so every right answer is known. `found` and `right` are shares, `late` is in steps. */
export async function ears() {
  const { stretched, SHAPE: shape } = await import('./hear.js');
  // One sound held for 1.5 s, a rest, and another voice. Then one that runs on into the next sound, which says nothing.
  const sung = shape.map((_, b) => Float32Array.from({ length: 480 }, (_, i) => i < 30 || (i >= 120 && i < 165) || i >= 420 ? -80 : i < 120 ? -30 - b : i < 200 ? -45 + b : i < 320 ? -30 - b : i % 8 < 4 ? -45 + b : -30 - b)), held = stretched(sung, -10);
  const stretches = held.length === 1 && Math.abs(held[0][0] - 0.5) < 0.1 && Math.abs(held[0][1] - 2) < 0.1 && Math.abs(held[0][2] - 2.75) < 0.05;
  const { ranges, drums, bass, bassline, rest, KIT, TEN, LOW, PLUCK } = await import('./hear.js'), R = 44100, sec = 24, n = R * sec;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, kit = new Float32Array(n), low = new Float32Array(n), other = new Float32Array(n), want = { kick: [], snare: [], hat: [], crash: [], bass: [], struck: [] };
  const maybe = []; // hats under a crash: nobody could tell
  const add = (x, t, long, f) => { for (let i = 0, at = Math.round(t * R); i < long * R && at + i < n; i++) x[at + i] += f(i / R); };
  const kick = (t, v = 1) => { want.kick.push(t); let p = 0; add(kit, t, 0.25, s => { p += 2 * Math.PI * (50 + 110 * Math.exp(-s * 40)) / R; return v * 0.5 * (Math.sin(p) * Math.exp(-s * 16) + (rnd() - 0.5) * Math.exp(-s * 400)); }); };
  const snare = (t, v = 1) => { want.snare.push(t); add(kit, t, 0.3, s => v * (0.3 * Math.sin(1200 * s) * Math.exp(-s * 25) + 0.35 * (rnd() - 0.5) * Math.exp(-s * 14))); };
  const bright = (t, v, fade, long) => { let a = 0, b = 0; add(kit, t, long, s => { const x = rnd() - 0.5, y = x - a; a = x; const z = y - b; b = y; return v * z * Math.exp(-s * fade); }); };
  for (let bar = 0; bar < 10; bar++) { const t = 0.5 + bar * 2; // 120 a minute
    if (bar < 6) { [0, 0.75, 1, 1.25].forEach(b => kick(t + b)); [0.5, 1.5].forEach(b => snare(t + b)); for (let i = 0; i < 8; i++) { if (i % 4 !== 2) (bar % 4 ? want.hat : maybe).push(t + i / 4); bright(t + i / 4, 0.12, 30, 0.15); } }
    else for (let i = 0; i < 20; i++) kick(t + i / 10, 0.7 + 0.3 * rnd()); // ten a second, more than vis.wasm can follow
    if (bar % 4 === 0) { want.crash.push(t); bright(t, 0.3, 2.5, 1.8); } }
  // Long deep kicks: their ring is not a second hit.
  for (const t of [21, 21.8, 22.6]) { want.kick.push(t); add(kit, t, 0.7, s => 0.5 * (Math.sin(2 * Math.PI * 45 * s) * Math.exp(-s * 6) + (rnd() - 0.5) * Math.exp(-s * 400))); }
  // A bass that is struck twice, then slides. Chords of four strings, every other one exactly on a kick.
  const notes = []; for (let i = 0; i < 20; i++) { const t = 0.5 + i, f = [41.2, 55, 73.4, 49][i % 4]; notes.push([t, f], [t + 0.5, f * 1.5]); let p = 0; add(low, t, 0.97, s => { const g = s < 0.5 ? f : f * 1.5; p += 2 * Math.PI * g / R; const a = Math.min(1, s * 200, (0.97 - s) * 60); return 0.3 * a * (Math.sin(p) + 0.5 * Math.sin(2 * p) + 0.3 * Math.sin(3 * p)); }); }
  want.bass = notes.map(x => x[0]);
  for (let i = 0; i < 40; i++) { const t = 0.5 + i * 0.5 + (i % 2) * 0.125; want.struck.push(t); [196, 247, 330, 494].forEach((f, k) => { for (let h = 1; h < 8; h++) { const a = rnd() * 6; add(other, t + k * 0.006, 0.45, s => 0.07 / h * Math.sin(2 * Math.PI * f * h * s + a) * Math.min(1, s * 400) * Math.exp(-s * 5)); } }); }
  const loud = -12, [k] = ranges(kit, null, 1024, KIT, []), [[l]] = ranges(low, null, 4096, LOW, []), [[pl]] = ranges(low, null, 2048, PLUCK, []), [ten] = ranges(other, null, 2048, TEN, []), hz = bassline(low), b = bass(l, pl, hz, loud), got = { ...drums(k, loud), bass: b, struck: rest(ten, loud).struck }, out = {};
  for (const [name, right] of Object.entries(want)) {
    const g = got[name].map(x => x[0] / 60), off = right.flatMap(t => { const m = g.filter(x => Math.abs(x - t) < 0.06); return m.length ? [(m[0] - t) * 60] : []; }).sort((x, y) => x - y);
    out[name] = { found: +(off.length / right.length).toFixed(2), right: +(g.filter(x => (name === 'hat' ? [...right, ...maybe] : right).some(t => Math.abs(x - t) < 0.06)).length / (g.length || 1)).toFixed(2), late: +(off[off.length >> 1] ?? 99).toFixed(1) };
  }
  out.pitch = +(notes.filter(([t, f]) => b.some(x => Math.abs(x[0] / 60 - t) < 0.06 && Math.abs(Math.log2(x[2] / f)) < 0.05)).length / notes.length).toFixed(2);
  // The same sounds 50 dB down are what a split leaves of parts that are not there.
  const faint = [kit, other].map(x => x.map(v => v / 316)), [f] = ranges(faint[0], null, 1024, KIT, []), [q] = ranges(faint[1], null, 2048, TEN, []);
  out.leftovers = Object.values(drums(f, loud)).flat().length + rest(q, loud).struck.length;
  out.stretches = stretches;
  out.ok = stretches && !out.leftovers && out.pitch > 0.9 && Object.keys(want).every(x => out[x].found >= 0.9 && out[x].right >= 0.9 && out[x].late < 3);
  return out;
}

/** The dense mix, loud and quiet: how many of each thing Blood finds, and how many it makes up. */
export async function dense(volumes = [1, 0.25, 0.05]) {
  return Object.fromEntries(await Promise.all(volumes.map(async volume => {
    const { song, want } = await denseSong(volume), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm', { cache: 'no-store' }))).instance.exports;
    const state = blood.blood_alloc(2402 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0, dt = 1 / 60;
    new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
    const off = new OfflineAudioContext(song.numberOfChannels, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off);
    src.buffer = song;
    src.connect(an).connect(off.destination);
    src.start();
    const got = { kick: [], snare: [], hat: [], bass: [], strum: [], any: [], note: [], chord: [], riff: [] }, slots = { kick: 0, snare: 1, hat: 2, note: 48, chord: 50, riff: 21 };
    want.riff = [...want.strum, ...want.chord].sort((a, b) => a - b);
    let bpm, form, on = 0, astray = 0, strong = 0;
    const fine = blood.blood_alloc(1024, 16) >>> 0, side = blood.blood_alloc(1024, 16) >>> 0;
    const step = i => {
      if (i * dt > song.duration - 0.1) return;
      off.suspend(i * dt).then(() => {
        an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
        blood.vis_hear(state, 2402, spec, 1024, dt);
        an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
        an.side.getByteFrequencyData(new Uint8Array(blood.memory.buffer, side, 1024));
        blood.vis_lead(state, 2402, fine, 1024, side, 1024, dt);
        const s = new Float32Array(blood.memory.buffer, state, 64);
        // Is the lead where it should be? The fine ear hears about a tenth of a second late.
        const [, f] = want.line.findLast(([t]) => t <= i * dt - 0.12) ?? [];
        if (f && i * dt > 2) { strong += s[17]; Math.abs(Math.log2(30 * 44100 / 8192 * 2 ** (s[49] * 3.5) / f)) < 1 / 12 ? on++ : astray++; }
        for (const k in slots) if (s[slots[k]]) got[k].push(i * dt);
        // Instruments count when their own pitch ranges are hit.
        const hits = new Float32Array(blood.memory.buffer, state + 1312 * 4, 10);
        if (hits[0] || hits[1] || hits[2]) got.bass.push(i * dt);
        if (hits[3] || hits[4] || hits[5] || hits[6]) got.strum.push(i * dt);
        if (hits.some(h => h)) got.any.push(i * dt);
        bpm = Math.round(s[53]);
        form = [...s.slice(44, 48)].map(v => +v.toFixed(2));
        step(i + 1);
        off.resume();
      });
    };
    step(1);
    await off.startRendering();
    // The first two seconds are for settling in.
    const { line, ...events } = want;
    want.any = Object.values(events).flat();
    const score = k => {
      const real = want[k].filter(t => t > 2), late = k === 'chord' ? 1.2 : k === 'note' ? 0.25 : 0.09, near = (g, w) => g - w > -0.02 && g - w < late;
      return `${real.filter(w => got[k].some(g => near(g, w))).length}/${real.length} +${got[k].filter(g => g > 2 && !want[k].some(w => near(g, w))).length}`;
    };
    return [volume, { ...Object.fromEntries(Object.keys(got).map(k => [k, score(k)])), bpm, form, leadRight: +(on / (on + astray)).toFixed(2), lead: +(strong / (on + astray)).toFixed(2) }];
  })));
}

/** Which words may be shown, what the song may be called, and whether lyrics land where they were heard. The lines are made up. */
export async function lyrics() {
  const { wordsIn, repeatIn, short, show, data, reset, sounds, pieces } = await import('./lyrics/words.js'), { titles, tags, patient, sameSong, askAll, linesOf, align, slide, keep, swap, sharpen, again: like, led, agreed, retrace, doubt, letGo, plan, keyWord } = await import('./lyrics/lines.js'), { videoIn } = await import('./tube.js'), as = (t, sure = 0.9, at = 1, gap = 0.2) => [...t].map((c, i) => [c, at + i * gap, sure]);
  const found = (heard, from = 0, to = 9) => wordsIn(heard, from, to).map(w => w.word).join(' ');
  const tests = { whole: found(as('少女が笑う')).startsWith('少女'), unsure: found(as('少女', 0.3)) === '', small: found(as('ずっと')) === '', single: found(as('陸')) === '', cutAtEnd: found(as('少女'), 0, 1.3) === '', cutAtStart: found(as('少女'), 0.9) === '', empty: found([]) === '' };
  const again = t => repeatIn(as(t, 0.5))?.word;
  Object.assign(tests, { repeat: again('アイアイアイ') === 'アイ', turned: again('ょいちょいちょいちょい') === 'チョイ', kanji: again('痛い痛い痛い') === '痛い', twice: !again('アイアイ'), held: !again('あああ'), plain: !again('少女が笑う'), tooUnsure: !repeatIn(as('アイアイアイ', 0.1)) });
  tests.title = titles('【歌手】青い時計 歌いました - 歌手.mp3', { artist: '歌手' })[0] === '青い時計' && titles('A『青い時計』Music Video - A.mp3')[0] === '青い時計';
  const id3 = new Uint8Array([73, 68, 51, 3, 0, 0, 0, 0, 0, 14, 84, 73, 84, 50, 0, 0, 0, 4, 0, 0, 0, 65, 66, 67]);
  tests.tags = tags(id3).title === 'ABC';
  // The recording starts 7 s later than the lyrics say, one letter was misheard, and the model missed the third line.
  const sheet = linesOf({ syncedLyrics: '[00:01.00]作詞：誰か\n[00:10.00]青い時計が止まる\n[00:14.00]静かな駅で待つ\n[00:18.00]窓の外は雨\n[00:22.00]朝が来るまで歩く' });
  const heard = [...as('青い時形が止まる', 0.9, 17), ...as('静かな駅で待つ', 0.9, 21), ...as('朝が来るまで歩く', 0.9, 29)], got = align(sheet, heard, false), other = align(linesOf({ plainLyrics: '白い猫は屋根の上\n遠くの海を見ている\n風がやんだら帰ろう' }), heard, true);
  tests.credits = sheet.length === 4;
  tests.matched = got.score > 0.8 && got.lines.length === 4 && got.lines[0].chars[3][0] === '計';
  tests.moved = Math.abs(got.lines[0].chars[0][1] - 17) < 0.01 && Math.abs(got.lines[2].chars[0][1] - 25) < 0.5;
  // Half in English: the model hears nonsense there, so those lines go by the times of the lines around them.
  const mixed = linesOf({ syncedLyrics: '[00:10.00]青い時計が止まる\n[00:14.00]I don\'t remember yesterday\n[00:18.00]静かな駅で待つ now\n[00:22.00]朝が来るまで歩く' });
  const part = align(mixed, [...as('青い時計が止まる', 0.9, 10.3), ...as('あどんりめば', 0.5, 14.5), ...as('静かな駅で待つ', 0.9, 18.3), ...as('朝が来るまで歩く', 0.9, 22.3)], false), both = plan([], [], part.lines);
  tests.english = both.some(p => p.text.startsWith("I don't")) && Math.abs(both.find(p => p.text.startsWith('I')).at - 14.3) < 0.3 && !both.some(p => /^t|\s$|don$/.test(p.text));
  const asks = (title, artist) => titles('x.mp3', { title, artist });
  tests.original = asks('青い時計 / 時計屋 cover 歌手', '歌手')[0] === '青い時計 時計屋' && asks('歌手『青い時計』/ 時計屋【FULL】Cover', '歌手 / うたて')[0] === '青い時計 時計屋' && asks('青い時計 - 時計屋 / Covered by 歌手', '歌手')[0] === '青い時計 時計屋';
  tests.noSinger = !asks('青い時計 / 時計屋 -Cover- 歌手', '歌手社').some(t => t.includes('歌手')) && asks('【歌手】 青い時計(Blue Clock) 歌いました【Cover】', '歌手').join() === '青い時計,Blue Clock';
  // No times in the lyrics, and only the front heard: the first of two choruses, and an unheard line gets a place in between.
  const twice = linesOf({ plainLyrics: '青い時計が止まる\n静かな駅で待つ\n朝が来るまで歩く\n窓の外は雨\n青い時計が止まる\n静かな駅で待つ' }), start = align(twice, [...as('青い時計が止まる', 0.9, 5), ...as('朝が来るまで歩く', 0.9, 8.6)], false, true);
  tests.noTimes = start.lines.length === 3 && Math.abs(start.lines[0].chars[0][1] - 5) < 0.01 && start.lines[1].chars[0][1] > 6.4 && start.lines[1].chars.at(-1)[1] < 8.6;
  // The song opens with its chorus, which comes back a minute later: the first one was meant.
  const chorus = '青い時計が止まる静かな駅で待つ', back = linesOf({ syncedLyrics: `[00:01.00]${chorus}\n[00:30.00]朝が来るまで歩く\n[01:10.00]${chorus}` });
  tests.firstChorus = Math.abs(align(back, as(chorus, 0.9, 1.4), false).shift) < 3;
  // Asked again for exactly these words: the sure ones say when, the rest go in between, and two letters are not enough.
  const exact = sharpen(got.lines, new Map([[0, [16.5, undefined, 17.5, undefined, 18.5, 19, 19.5, 20]], [1, [22, 22.2]]]));
  tests.asked = Math.abs(exact[0].chars[1][1] - 17) < 0.01 && Math.abs(exact[0].chars[3][1] - 18) < 0.01 && !exact[0].guess && exact[1] === got.lines[1];
  // Found in a later look: what was heard is marked anew, or a held note before it is never the big word.
  const later = sharpen(sharpen([{ line: 0, guess: false, chars: as('ねこがなく', 1, 1).map(c => [...c, 0, 1]) }], new Map([[0, [1, 1.2, 1.4]]])), new Map([[0, [1, 1.2, 1.4, 4, 4.2]]]))[0].chars;
  tests.askedTwice = later.every(c => c.length === 6 && c[5]) && Math.abs(later[3][1] - 4) < 0.01;
  // After a held sound the next one starts where the voice comes back: unheard ones go there together, a heard one only moves a little, and one far off or a guess not at all.
  const after = (times, sure, holds = [[1, 2, 3]], guess = false) => letGo([{ line: 0, guess, chars: times.map((t, i) => ['ねこがなく'[i], t, 1, 0, 1, sure[i]]) }], holds)[0].chars.map(c => +c[1].toFixed(2)).join();
  tests.letGo = after([1, 1.3, 1.5, 4], [1, 0, 0, 1]) === '1,3,3.2,4' && after([1, 1.3, 1.5], [1, 0, 0]) === '1,3,3.2' && after([1, 1.3, 1.5, 3.2], [1, 0, 0, 1]) === '1,3,3.1,3.2' && after([1, 3.4, 3.6, 4], [1, 1, 0, 1]) === '1,3,3.6,4' && after([1, 1.5, 3.6], [1, 1, 1]) === '1,1.5,3.6'
    && after([1, 3.8, 4], [1, 1, 1]) === '1,3.8,4' && after([1, 1.3], [1, 0], [[1, 2, 3]], true) === '1,1.3' && after([0, 1.3], [1, 0]) === '0,1.3' && after([0.9, 1.1, 1.3, 4], [1, 0, 0, 1]) === '0.9,3,3.2,4' && after([0.8, 1, 1.3, 4], [1, 0, 0, 1]) === '0.8,1,3,4';
  // Nothing moved passes what stays: unheard ones further on, or a line that is a guess.
  const two = (b, guess) => letGo([{ line: 0, chars: [1, 1.3, 1.6].map((t, i) => ['ね', t, 1, 0, 1, !i]) }, { line: 1, guess, chars: b.map(t => ['こ', t, 1, 0, 1]) }], [[1, 2, 3]]).flatMap(l => l.chars.map(c => c[1]));
  // A held sound outranks the reader: words "heard" inside it, or a whole word in no time at its start, are asked for again from where the voice comes back.
  const unsure = (times, sure, holds = [[1, 2, 3]]) => { const c = doubt([{ line: 0, guess: false, chars: times.map((t, i) => ['ねこがなく'[i], t, 1, 0, 1, !!sure[i]]) }], holds), out = c[0].chars; return out.map(x => (x[5] ? 1 : 0) + (x[6] ? '>' + x[6] : '')).join() + ' ' + letGo(c, holds)[0].chars.map(x => +x[1].toFixed(2)).join(); };
  tests.doubt = unsure([1, 1.5, 1.7, 4], [1, 1, 1, 1]) === '1,0>3,0,1 1,3,3.2,4' && unsure([0.85, 0.87, 0.89, 0.93, 4], [1, 0, 0, 1, 1]) === '1,0>3,0,0,1 0.85,3,3.02,3.06,4'
    && unsure([1, 1.5, 2.95, 4], [1, 0, 1, 1]) === '1,0>3,0,1 1,3,3.5,4' && unsure([1, 2.5, 3.2], [1, 1, 1]).startsWith('1,1,1 ') && unsure([1, 1.5, 4], [1, 1, 1], []) === '1,1,1 1,1.5,4';
  // Asked again and not found, it may be anywhere, and still goes to where the voice comes back. One that is found before the hold is over and its follower stay in order.
  const row = (times, sure) => [{ line: 0, guess: false, chars: times.map((t, i) => ['ねこがなく'[i], t, 1, 0, 1, !!sure[i]]) }], spread = letGo(sharpen(doubt(row([10, 10.5, 14, 14.2, 14.4], [1, 1, 1, 1, 1]), [[10, 11, 11.3]]), new Map([[0, [10, , 14, 14.2, 14.4]]])), [[10, 11, 11.3]])[0].chars;
  tests.doubtSpread = spread.map(c => +c[1].toFixed(2)).join() === '10,11.3,14,14.2,14.4';
  const late = doubt(row([0.6, 1, 1.5, 4, 4.2], [1, 0, 1, 1, 1]), [[1, 2, 3]]); late[0].chars[1][1] = 3.1; late[0].chars[2][1] = 3.3; late[0].chars[1][5] = late[0].chars[2][5] = true;
  tests.letGoBehind = letGo(late, [[1, 2, 3]])[0].chars.map(c => +c[1].toFixed(2)).join() === '0.6,3.1,3.3,4,4.2';
  {
    // A chorus that comes back: its first two lines were not heard the second time, the other two were, 60 s later. What was not heard before it makes room.
    const verse = (n, t, guess) => ({ line: n, guess, chars: ['ねこが', 'なくよ', 'そらの', 'うたを', 'あめの'][n % 5].split('').map((c, i) => [c, t + i * 0.2, 1, 0, 1, !guess]) });
    const again2 = at4 => retrace([verse(0, 10), verse(1, 12), verse(2, 14), verse(3, 16), verse(4, at4, true), verse(5, 72, true), verse(6, 73, true), verse(7, 74.1), verse(8, 76)]).map(l => l.chars[0][1].toFixed(1)).join();
    tests.retrace = again2(60) === '10.0,12.0,14.0,16.0,60.0,70.1,72.1,74.1,76.0' && again2(71) === '10.0,12.0,14.0,16.0,69.3,70.1,72.1,74.1,76.0';
    // A break inside the chorus and wide guesses: nothing may end up out of order. And two lines found by asking, with no room for the one between them.
    const sorted = ls => ls.every((l, i) => !i || l.chars[0][1] > ls[i - 1].chars.at(-1)[1]);
    tests.retraceOrder = sorted(retrace([verse(0, 10), verse(1, 13), verse(2, 19.6), verse(3, 22), verse(4, 60), verse(5, 70), verse(6, 73), verse(7, 76.8, true), verse(9, 79.3, true), verse(13, 85.5)])) && sorted(retrace([verse(0, 10), verse(1, 26), verse(2, 29), verse(3, 60), verse(4, 62.5, true), verse(5, 79, true), verse(6, 85.6), verse(7, 88.6)]));
    const asked = (l, weak) => ({ ...l, weak }), five = [0, 1, 2, 3, 4].map(n => verse(n, 0, true)), narrow = [verse(0, 10), asked(verse(1, 11), true), asked(verse(3, 11.7), true), verse(4, 14)];
    tests.retraceWeak = retrace(narrow, five).map(l => l.line + (l.guess ? 'g' : '')).join() === '0,1g,2g,3g,4' && sorted(retrace(narrow, five)) && retrace(narrow.map(l => asked(l, false)), five).length === 4;
    // Only one line to go by, or lines that do not agree: as it was.
    const alone = [verse(0, 10), verse(1, 12), verse(5, 72, true), verse(6, 73)];
    tests.retraceAlone = JSON.stringify(retrace(alone)) === JSON.stringify(alone);
    // Found by asking, all but the end, which was only found 2 s later: the end comes along, and the lines after it no longer wait for it. Not in a line that was heard.
    const sung = (n, ts, weak, sure = ts.map(() => true)) => ({ line: n, guess: false, weak, chars: ts.map((t, i) => ['ねこがなくよ'[i], t, 1, 0, 1, sure[i]]) }), at = ls => ls.map(l => l.chars[0][1]), ends = [12, 12.2, 12.4, 12.6, 12.8, 14.6];
    const tail = weak => retrace([verse(0, 10), sung(1, ends, weak), verse(2, 14.7, true), asked(verse(3, 15.15), true), verse(4, 15.7)]), cut = tail(true);
    tests.retraceTail = Math.abs(cut[1].chars[5][1] - 13) < 0.01 && at(cut)[2] < 13.5 && at(cut)[3] < 14.6 && sorted(cut) && tail(false)[1].chars[5][1] === 14.6 && at(tail(false))[2] === 14.7;
    // Two sounds found behind the gap are no accident.
    tests.retraceHeld = retrace([verse(0, 10), sung(1, [12, 12.2, 12.4, 12.6, 15, 15.2], true), verse(2, 18)])[1].chars[4][1] === 15;
    // Nor is one the singer holds the sound before.
    tests.retraceHold = retrace([verse(0, 10), sung(1, ends, true), verse(2, 14.7, true), verse(4, 15.7)], undefined, [[12.8, 14.3, 14.6]])[1].chars[5][1] === 14.6;
    // Short but all found: it stays. And with seconds to spare nothing is packed against the next line.
    const stay = (line, ...rest) => at(retrace([verse(0, 10), sung(1, ends, true), line, ...rest]))[2];
    tests.retraceStay = stay(sung(2, [14.9, 15.1, 15.3, 15.5], true), verse(3, 17)) === 14.9 && stay(verse(2, 14.7, true), asked(verse(3, 20), true), verse(4, 46)) < 20;
    // A line left out the second time comes back where the first time says, one that is in neither does not.
    const whole = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => verse(n, 0, true)), back = retrace([verse(0, 10), verse(1, 12), verse(2, 14), verse(3, 16), verse(5, 70), verse(7, 74), verse(8, 76)], whole);
    tests.retraceMissing = back.map(l => l.line).join() === '0,1,2,3,5,6,7,8' && Math.abs(at(back)[5] - 72) < 0.01 && back.every(l => !('gone' in l)) && sorted(back);
    // Not before the song starts, and a verse cut from this recording takes no room.
    const early = retrace([verse(1, 0.5), verse(2, 3), verse(3, 5), verse(5, 60), verse(6, 62), verse(7, 64), verse(8, 66)], whole), many = Array.from({ length: 20 }, (_, n) => n > 15 ? { ...verse(n - 16, 0, true), line: n } : n > 4 ? { ...verse(n, 0, true), chars: [...'よるのそらをみる' + 'あいうえおかきくけこさし'[n - 5]].map(c => [c, 0, 1, 0, 1, false]) } : verse(n, 0, true));
    const short = retrace([verse(0, 10), verse(1, 12), verse(2, 14), verse(3, 16), { ...verse(0, 18, true), line: 16 }, { ...verse(1, 22), line: 17 }, { ...verse(2, 24), line: 18 }, { ...verse(3, 26), line: 19 }], many);
    tests.retraceCut = early[0].line === 1 && Math.abs(at(short)[4] - 20) < 0.01;
  }
  tests.letGoOrder = [two(Array.from({ length: 14 }, (_, i) => 3 + i * 0.3)), two([2.5, 2.8], true), two([3.5, 3.8], true)].every(ts => ts.every((t, i) => !i || t >= ts[i - 1] - 1e-9));
  // Not heard yet, but sung before: the same rhythm, squeezed if the next line starts sooner.
  const beat = (at, times, guess, word = 'ねこがなく') => ({ guess, chars: [...word].map((c, i) => [c, at + times[i], 1, 0, 1]) }), swing = [0, 0.1, 1, 1.1, 2], flatOne = [0, 0.2, 0.4, 0.6, 0.8], near2 = (l, want) => l.chars.every((c, i) => Math.abs(c[1] - want[i]) < 0.01);
  const sungAgain = like([beat(1, swing, false), beat(10, flatOne, true), beat(11, flatOne, true), beat(20, flatOne, false), beat(30, flatOne, true, 'ほかのうた')]);
  tests.again = near2(sungAgain[1], swing.map(t => 10 + t * 0.475)) && near2(sungAgain[2], swing.map(t => 11 + t)) && near2(sungAgain[3], flatOne.map(t => 20 + t)) && near2(sungAgain[4], flatOne.map(t => 30 + t));
  // A song that is hard to hear. Its own times lead: a small nudge counts, one read alone moves nothing far, two that agree do, and lines stay in order.
  const four = linesOf({ syncedLyrics: '[00:10.00]ねこがなく\n[00:14.00]いぬがなく\n[00:18.00]あめがふる\n[00:22.00]ほしがでる' }), readAt = (...at) => at.flatMap((t, line) => t === null ? [] : [{ line, guess: false, chars: as(four[line].text, 1, t).map(c => [...c, 0, 1]) }]), begin = ls => ls.map(l => l.chars[0][1].toFixed(1)).join();
  const far = readAt(10, 14, 18, 25);
  tests.led = begin(led(four, readAt(10.4, 14.4, 18.4, 22.9), [])) === '10.4,14.4,18.4,22.9' && begin(led(four, far, [far, readAt(10, 14, 18, 27)])) === '10.0,14.0,18.0,22.0' && begin(led(four, far, [far, readAt(10, 14, 18, 25.2)])) === '10.0,14.0,18.0,25.1'
    && begin(led(four, readAt(10, 14, 18.5), [readAt(null, null, null, 18.1), readAt(null, null, null, 18.1)])) === '10.0,14.0,18.0,22.0' && !led(four, [], []).length
    // Nearly on top of the next line is no place for a line either.
    && begin(led(four, readAt(10, 14, 18), [readAt(null, null, 21.95), readAt(null, null, 21.95)])) === '10.0,14.0,18.0,22.0';
  // No times: where reads agree, and a line none of them heard goes in between, never into the next one.
  const joint = agreed(four, [readAt(5, 9, null, 17), readAt(5.2, 9.1, null, 17.3), readAt(5.1, 30, null, 17.1)]), tight = agreed(four, [readAt(5, 5.5, null, 6.5)]);
  tests.agreed = begin(joint) === '5.1,9.1,13.1,17.1' && joint.map(l => +l.guess).join('') === '0010' && !agreed(four, [[], []]).length && tight.length === 4 && tight.slice(1).every((l, k) => tight[k].chars.at(-1)[1] < l.chars[0][1]);
  // Lines this recording leaves out stay out, over a short break and a long one, and never push away what every read heard.
  tests.leftOut = [6, 60].every(t => begin(agreed(four, [readAt(5, null, null, t), readAt(5, null, null, t)])) === `5.0,${t.toFixed(1)}`);
  // A translation under each line, a moment later.
  tests.translated = linesOf({ syncedLyrics: '[00:01.00]青い時計が止まる\n[00:01.10]蓝色时钟停止\n[00:05.00]静かな駅で待つ\n[00:05.10]在安静车站' }).map(l => l.at).join() === '1,5';
  tests.stamps = linesOf({ syncedLyrics: '[01:02:50] 青い\n[01:05.25]時計\n[01:09] 朝' }).map(l => l.at).join() === '62.5,65.25,69';
  tests.links = ['https://www.youtube.com/watch?v=abcdefghijk&list=x', 'https://youtu.be/abcdefghijk?t=3', 'https://m.youtube.com/watch?app=desktop&v=abcdefghijk', 'https://www.youtube.com/shorts/abcdefghijk'].every(u => videoIn(u) === 'abcdefghijk') && videoIn('some song name') === null;
  // Quick to sing, however long to write: one or two syllables. Three and up, and all Japanese, come character by character.
  const quick = w => short(w).length === 1;
  tests.short = ['straight', 'light', 'go', "don't", 'strange', 'watched', 'baby', 'little', 'wanted'].every(quick) && !['yesterday', 'beautiful', 'tomorrow', '時計', 'ダダダ', 'きれい'].some(quick);
  // What is on screen at second `t`. 30 is where the shadows end.
  const seen = (text, t) => { reset(); const times = [...text].map((_, i) => 1 + i * 0.1); show([{ text, at: 1, times, out: 9 }], t, 0.016, {}, 1.78, true); return [...text].filter((_, i) => data[(30 + i) * 8 + 2] > 0).length; };
  tests.onScreen = seen('light', 1) === 5 && seen('yesterday', 1) === 1 && seen('時計', 1) === 1 && seen('ダダダ', 1.11) === 2 && seen('light 時計', 1) === 5;
  // One sound, one piece: しょ and ティ. っ is a beat of its own.
  tests.joined = seen('しょうじょ', 1) === 2 && seen('しょうじょ', 1.21) === 3 && seen('しょうじょ', 1.31) === 5 && seen('ティー', 1) === 2 && seen('きって', 1) === 1
    && plan([], [], [{ guess: false, chars: as('ァィゥァィゥキョキョ', 1, 10).map((c, i) => [...c, i ? 0 : 1, 1]) }]).every((p, i) => !i || !/^[ァィゥョ]/.test(p.text));
  // Lines that come again next to each other are the chorus. One that comes again alone is not.
  const lay2 = words => plan([], [], words.map((w, k) => ({ guess: false, chars: as(w, 1, 1 + k * 4) }))), chorusOf = words => lay2(words).filter(p => p.chorus).map(p => p.text).join('');
  tests.chorus = chorusOf(['まどのそと', 'ねこがなく', 'いぬがなく', 'あめがふる', 'ねこがなく', 'いぬがなく']) === 'ねこがなくいぬがなくねこがなくいぬがなく' && chorusOf(['ねこがなく', 'まどのそと', 'ねこがなく']) === '';
  // Cut where a reader would: never inside a verb, before a particle or after あの, and at the lyrics' own spaces, but not between a quote and its と.
  const cuts = (text, gap = 0.2) => plan([], [], [{ guess: false, chars: [...text].reduce((a, c, i, all) => c === ' ' ? a : [...a, [c, 1 + i * gap, 1, all[i - 1] === ' ' ? 1 : 0, 1]], []) }]).map(p => p.text).join('|');
  tests.cuts = cuts('ねこは屋根の上でねむっていた').split('|').every(p => !/^[はのでっいた]/.test(p)) && cuts('あの子の歌がまだ聞こえている').startsWith('あの子') && cuts('窓の外は雨 青い傘をひらいた').split('|').includes('窓の外は雨') && cuts('帰ろう と言った猫') .startsWith('帰ろうと') && cuts('そらをみていただけなのに').split('|').every(p => [...p].length > 2);
  // One character held much longer than the rest: its word is bigger from the start. Not when it is only a guess, and not before a space.
  const stay = (times, heardAll = true, space = 0) => plan([], [], [{ guess: false, chars: [...'ねこは夜空を見た'].map((c, i) => [c, 1 + times[i], 1, i === 4 ? space : 0, 1, heardAll]) }]), slowOne = [0, 0.2, 0.4, 0.6, 1.6, 1.8, 2, 2.2], bigOf = ps => ps.map(p => [...p.text].filter((_, i) => p.big?.[i]).join('')).join('');
  const heldOne = { text: 'ねこ夜空', at: 1, times: [1, 1, 1, 1], out: 9, big: [false, false, true, true] };
  reset();
  show([heldOne], 2, 0.016, {}, 1.78, true);
  const [little, larger] = [data[30 * 8 + 3], data[32 * 8 + 3]];
  tests.stays = bigOf(stay(slowOne)).startsWith('夜') && bigOf(stay(slowOne, false)) === '' && bigOf(stay(slowOne, true, 1)) === '' && bigOf(stay([0, 1, 2, 3, 4, 5, 6, 7].map(k => k * 0.2))) === '' && Math.abs(larger / little - 1.4) < 0.01;
  // Long lines come in short pieces.
  tests.sense = cuts('ふるい窓を見つめ直したことがあるみたいだ').split('|').every(p => !/^(こと|みたい|直し)/.test(p)) && cuts('ねこを待っている町が遠くに見える').split('|').every(p => !/^(いる|る)/.test(p)) && cuts('きれいなオレンジジュースをのんだ').split('|').includes('オレンジジュースを');
  tests.shorts = cuts('夜空の星がきれいに光っている窓のそばで猫がねむる').split('|').every(p => [...p].length < 8);
  // Screamed words are bigger than plain ones and soft ones smaller, and they stay so when the voice changes later.
  const tallAt = (force, later = force) => { reset(); for (let k = 0; k < 120; k++) show([{ text: '時計', at: 1, times: [1, 1], out: 9 }], 1 + k / 60, 1 / 60, { force: k < 30 ? force : later }, 1.78, true); return data[30 * 8 + 3]; };
  tests.force = tallAt(0.95) > tallAt(0.6) * 1.05 && tallAt(0.2) < tallAt(0.6) * 0.85 && tallAt(0.95, 0.2) === tallAt(0.95);
  // How many characters are up at second `t`, frame by frame from 0, with someone singing until `quiet`.
  const up = (list, t, quiet = 0) => { reset(); for (let k = 0; k <= t * 60; k++) show(list, k / 60, 1 / 60, { sung: k / 60 < quiet }, 1.78, true); return data.reduce((a, v, i) => a + (i % 8 === 6 && v === 1), 0); };
  const ph = (text, at, out) => ({ text, at, out, times: [...text].map(() => at) }), fastOnes = [ph('いぬ', 1, 1.47), ph('さかな', 1.5, 1.97), ph('とり', 2, 4)], slowOnes = [ph('いぬ', 1, 2.47), ph('さかな', 2.5, 4)];
  // Fast ones overlap, two at a time at most. Slow ones do not.
  tests.fastStay = up(fastOnes, 1.7) === 5 && up(fastOnes, 2.2) === 5 && up(fastOnes, 3.2) === 2 && up(slowOnes, 2.7) === 3;
  // Two up at once go the same way and never touch. Some pairs go down, some across, and a word that cannot go down keeps the rest across.
  const run = (list, dirs) => list.slice(1).every((_, k) => {
    up(list.map((w, k) => ph(w, 1 + k * 0.5, 1.47 + k * 0.5)), 1.7 + k * 0.5);
    const [a, b] = [0, 1].map(s => { const c = []; for (let i = 0; i < data.length; i += 8) if (data[i + 6] === 1 && data[i + 7] === s) c.push(data.slice(i, i + 4)); return [Math.abs(c[0][0] - c.at(-1)[0]) < 1e-6, ...[0, 1].flatMap(d => [Math.min(...c.map(q => q[d] - q[d + 2] / 2)), Math.max(...c.map(q => q[d] + q[d + 2] / 2))])]; });
    dirs.add(a[0]);
    return a[0] === b[0] && (a[2] <= b[1] || b[2] <= a[1] || a[4] <= b[3] || b[4] <= a[3]);
  });
  const ways = new Set(), flat = new Set(), some3 = ['いぬ', 'さかな', 'とり', 'よるのうみ', 'ほし', 'かぜ', 'つきよ', 'あさまで', 'ゆめ'];
  tests.directions = some3.every((_, k) => run([...some3.slice(k), ...some3.slice(0, k)].slice(0, 4), ways)) && ways.size === 2 && run(['いぬ', 'さかな', 'light', 'とり'], flat) && !flat.has(true);
  // One line crosses the page in reading order, all down or all across, inside the page even when its end is held. Many lines make many shapes.
  const stands = (run, nth, held = 0) => { reset(); for (const t of [1.1, 2.9]) show([{ ...ph(run[nth], 1, 3), run, nth, fold: run[nth].length > 4 ? 3 : 0 }], t, 0.3, { held, sung: true }, 1.78, true); const c = []; for (let i = 0; i < data.length; i += 8) if (data[i + 6] === 1) c.push(data.slice(i, i + 4)); const mid = d => c.reduce((a, q) => a + q[d], 0) / c.length; return { x: mid(0), y: mid(1), down: Math.abs(c[0][0] - c[1][0]) < 1e-6, fits: c.every(q => Math.abs(q[0]) + q[2] / 2 < 0.89 && Math.abs(q[1]) + q[3] / 2 < 0.5), shape: c.map(q => Math.round((q[1] - c[0][1]) * 9)).join() }; };
  const poems = ['よるのうみ ふねが でていく', 'ねこの こえが きこえる', 'あさまで まどを あけた', 'つきよの さかな およぐ', 'とおい まちの あかり', 'ほしが ひとつ おちた', 'かぜの なかで うたう', 'しろい はなが さいた'].map(l => l.split(' ')).map(run => run.map((_, k) => [stands(run, k), stands(run, k, 1)]));
  tests.places = poems.flat(2).every(s => s.fits) && poems.every(l => l.every(([s]) => s.down === l[0][0].down) && (!l[0][0].down || l[0][0].x > l[2][0].x)) && new Set(poems.flat().map(([s]) => s.down + s.shape)).size > 4;
  // Sung over and over, each one lands far from the last, and none touch or leave the page. In a longer phrase they hop in their row.
  const jumped = (text, held = 0) => { reset(); for (const t of [1.1, 2.9]) show([ph(text, 1, 3)], t, 0.3, { held, sung: true }, 1.78, true); const c = []; for (let i = 0; i < data.length; i += 8) if (data[i + 6] === 1 && data[i + 2] > 0) c.push(data.slice(i, i + 4)); return c; };
  tests.jumps = ['ぱぱぱ', 'ああああああ', 'ラララララララララ', 'アイアイアイ', 'la la la la', 'oh yeah', 'ドキドキ', 'はぁ'].every(w => [0, 1].every(h => { const c = jumped(w, h); return c.every((q, i) => Math.abs(q[0]) + q[2] / 2 < 0.89 && Math.abs(q[1]) + q[3] / 2 < 0.5 && c.every((r, k) => k <= i || Math.abs(q[0] - r[0]) > (q[2] + r[2]) * 0.4 || Math.abs(q[1] - r[1]) > (q[3] + r[3]) * 0.4)); })) && jumped('ああああああ').every((q, i, c) => !i || Math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1]) > q[3]) && new Set(jumped('ねこがななな').map(q => q[1].toFixed(2))).size === 3 && ['ダリラ', 'ヘイ', 'Whoa oh', 'na na na'].every(w => sounds(w).all) && ['ねこのこえ', 'ここから', 'banana boat', 'まあいいか', 'おおきなまど', 'yellow'].every(w => !sounds(w).each.length) && !sounds('oh my window').all;
  // Only what is sung five times or more may fill the page as a grid, and not every time. Each one lights a whole diagonal, and none of the copies touch or leave the page.
  const copied = text => jumped(text).length - [...text].filter(x => x.trim()).length, often = ['ラ', 'な', 'は', 'ぱ', 'だ', 'ま', 'アイ', 'ドキ', 'ルラ'].flatMap(w => [5, 6, 7].map(n => w.repeat(n)));
  const grids = often.filter(w => copied(w) > 0), apart = grids.every(w => { const c = jumped(w); return c.every((q, i) => Math.abs(q[0]) + q[2] / 2 < 0.89 && Math.abs(q[1]) + q[3] / 2 < 0.5 && c.every((r, k) => k <= i || Math.abs(q[0] - r[0]) > (q[2] + r[2]) * 0.4 || Math.abs(q[1] - r[1]) > (q[3] + r[3]) * 0.4)); });
  tests.grid = grids.length > often.length * 0.4 && grids.length < often.length && apart && ['ラララ', 'なななな', 'アイアイアイ'].every(w => copied(w) === 0);
  // However a phrase is set, every character of it is there, and only what is drawn bigger on its way in, or a band, may leave the page.
  const styled = Array.from({ length: 240 }, (_, n) => { const t = ['夜の海の声', '窓の外', 'silver rain', '海', '夕焼けの町に'][n % 5], c = [...t], chorus = n % 3 === 0; reset(); for (let s = 1; s <= 2.9; s += 0.05) show([{ ...ph(t, 1, 3), chorus, fold: n % 4 === 1 && c.length > 5 ? 3 : 0, key: n % 7 === 0 ? c.map((_, i) => i === 0) : null, run: [t, 'x' + n], nth: n % 2, part: { seed: n * 2654435761 % 4294967296, move: n % 8, dir: 1 } }], s, 0.05, { power: n % 2 }, 1.78); const q = []; for (let i = 0; i < data.length; i += 8) if (data[i + 2] > 0 && data[i + 2] < 1.9) q.push([...data.slice(i, i + 8)]); return q.filter(b => b[6] === 1).length >= c.length && q.every(b => Math.abs(b[0]) < 0.89 && Math.abs(b[1]) < 0.5); });
  tests.styles = styled.every(Boolean);
  // They leave one by one in the order they came, also when sung fast, when the last one is held, and when another line follows at once.
  const leaving = (gap, quiet, next = []) => { const pa = { text: 'ぱたぱたぱた', at: 1, out: 1.5 + gap * 3, times: [0, 0, 1, 1, 2, 2].map(k => 1 + k * gap) }, seen = []; reset(); for (let k = 0; k < 360; k++) { show([pa, ...next.map(n => ph(n, pa.out, pa.out + 1))], k / 60, 1 / 60, { sung: k / 60 < quiet }, 1.78, true); if (next.length && k / 60 >= pa.out - 0.03) break; seen.push(data.reduce((a, v, i) => a + (i % 8 === 6 && v === 1 && data[i - 4] > 0), 0)); } return seen; };
  tests.leave = [[0.1, 0], [0.3, 0], [0.3, 3.5], [0.3, 0, ['いぬ']]].every(a => { const c = leaving(...a), top = c.lastIndexOf(6); return top > 0 && c.slice(top).every((v, i, s) => !i || (v <= s[i - 1] && s[i - 1] - v <= 2)) && (a[2] || c.at(-1) === 0); });
  // A site that does not answer is asked again, but not for ever, and not when it refuses.
  const asked = async (...says) => { let n = 0; const got = await patient(async () => { const s = says[n++]; if (s === 'hangs') await new Promise(r => setTimeout(r, 150)); if (s) throw new Error(s); return 'ok'; }, undefined, [1, 1], 100).catch(() => 'down'); return got + n; };
  tests.patient = (await Promise.all([asked(''), asked('503', ''), asked('timed out', '429', ''), asked('500', '500', '500', ''), asked('404', ''), asked('hangs', '')])).join() === 'ok1,ok2,ok3,down3,down1,down1';
  // Once one site has lyrics, one that keeps failing is not asked again and one that hangs is cut off. With nothing found, the failing one gets all its tries.
  const sites = async (has, counts) => { let tries = 0; const t = performance.now(), { all, down } = await askAll([async () => has ? [{ id: 1 }] : [], async () => { tries++; throw new Error('503'); }, (q, late) => has && !counts ? new Promise((_, no) => late.addEventListener('abort', () => no(late.reason))) : []], ['a'], { pause: 1, grace: 30, rest: [200, 1], ...(counts && { counts }) }); return [all[0].length, down, tries, performance.now() - t < 150].join(); };
  // Another song by the same artist is no answer.
  const parted = [[5, 0, 1], [9, 0, 1], [20, 1, 9], [24, 1, 9], [40, 0, 4], [60, 1, 9]].map(([at, chorus, seed]) => ({ at, out: at + 3, nth: 0, chorus: !!chorus, part: { seed } }));
  const { called, where } = await import('./lyrics/lines.js');
  tests.where = [1, 6, 15, 21, 25, 41, 50, 61, 70].map(t => where(parted, t)).join() === 'INTRO,PART 1,BREAK,CHORUS 1,CHORUS 1,PART 2,BREAK,CHORUS 2,OUTRO' && where([], 3) === '';
  tests.called = called('【MV】SOME SONG _ Singer - Singer.mp3') === 'SOME SONG' && called('青い時計.mp3') === '青い時計' && called('') === '';
  tests.sameSong = ['Tokyo Night', 'TOKYO NIGHT', 'Summer Song', 'Some One', 'Tokyo', ''].map(s => +sameSong(s, ['Tokyo Night Some One', 'Tokyo Night', 'Some One'])).join('') === '110000';
  tests.oneIsEnough = await sites(true) === '1,2,1,true' && await sites(false) === '0,1,3,false' && await sites(true, s => s.timed) === '1,1,3,false';
  // The key word of a line: the held one first, else the one that says most, never one that flashes by. It fills the page, all of the phrase stays on it, and its pieces add up to the whole.
  const keyed = (...run) => { const k = keyWord(run.map(([text, long, big = null]) => ({ text, at: 1, out: 1 + long, big }))); return k ? [...k.p.text].filter((_, i) => k.key[i]).join('') : ''; };
  tests.keyWord = keyed(['ねこと', 2], ['青空を見る', 2]) === '青空' && keyed(['青空を見る', 0.5], ['ねこと海', 2]) === '海' && keyed(['青いねこ', 2, [false, false, true, true]]) === 'ねこ' && keyed(['that window', 2]) === 'window' && keyed(['それはね', 2]) === '';
  const filled = (text, word, aspect, calm = false, t = 2.9) => { reset(); const c = [...text], a = c.indexOf([...word][0]); for (let s = 1; s <= t; s += 0.02) show([{ ...ph(text, 1, 3), key: c.map((_, i) => i >= a && i < a + [...word].length), part: { seed: 5, move: 2, dir: 1 } }], s, 0.02, {}, aspect, calm); const q = []; for (let i = 0; i < data.length; i += 8) if (data[i + 6] === 1 && data[i + 2] > 0) q.push([...data.slice(i, i + 8)]); return q; };
  tests.fills = [1.78, 1, 0.56].every(a => [['ねこと青空を見る', '青空'], ['海', '海'], ['under the window', 'window'], ['いつまでも飛行機雲の下', '飛行機雲']].every(([t, w]) => { const q = filled(t, w, a), tall = q.map(b => b[3]); return q.length === [...t].length && q.every(b => Math.abs(b[0]) + b[2] / 2 < a / 2 && Math.abs(b[1]) + b[3] / 2 < 0.5) && Math.max(...tall) > 0.19 * Math.min(1, a) && (Math.min(...tall) === Math.max(...tall) || Math.max(...tall) > 1.8 * Math.min(...tall)); }));
  tests.keyLine = plan([], [], [{ guess: false, chars: as('青空', 1, 1) }])[0].key?.every(Boolean) && ['キーホルダー', '青空', '時計', '海辺', '星空', '夕焼け'].every(w => { const q = filled(w, w, 1.78); return q[0][0] < q.at(-1)[0] - 0.1 && Math.abs(q[0][1] - q.at(-1)[1]) < 0.01; });
  const inkOf = img => img.data.reduce((a, v, i) => a + (i % 4 === 3 && v > 60), 0), whole = x => pieces(x).map(inkOf);
  tests.pieces = ['海', '魂', 'い', 'W', '一'].every(x => { const p = whole(x); return p.length >= 2 && p.length <= 5 && p.every(n => n > 20); }) && pieces(' ').length === 0;
  tests.built = filled('青空', '青空', 1.78, false, 1.06).some(b => b[7] === 2) && !filled('青空', '青空', 1.78, false, 2.9).some(b => b[7] === 2) && !filled('青空', '青空', 1.78, true, 1.06).some(b => b[7] === 2);
  // Parts: the chorus keeps its way in, and the part next to it has another.
  const inParts = plan([], [], ['まどのそと', 'ほしがみえる', 'ねこがなく', 'いぬがなく', 'あめがふる', 'かぜがふく', 'ねこがなく', 'いぬがなく'].map((w, k) => ({ guess: false, chars: as(w, 1, 1 + k * 3) }))).map(p => p.part), moves = inParts.map(p => p.move);
  tests.parts = new Set(moves.slice(-2).concat(moves.filter((_, k) => inParts[k].seed === inParts.at(-1).seed))).size === 1 && moves[0] !== moves.at(-1) && new Set(inParts.filter(p => p.seed === inParts[0].seed).map(p => p.dir)).size === 2;
  // Stairs only where they mean something: down for falling, up for flying and on the way into a chorus.
  const slope = (text, more = {}) => { reset(); show([{ ...ph(text, 1, 3), ...more }], 2, 0.3, {}, 1.78, true); const c = []; for (let i = 0; i < data.length; i += 8) if (data[i + 6] === 1) c.push([data[i], data[i + 1]]); return c.at(-1)[0] - c[0][0] < 0.01 ? 0 : Math.sign(Math.round((c.at(-1)[1] - c[0][1]) * 100)); }, lined = plan([], [], ['かぜがふく', 'ねこがなく', 'いぬがなく', 'あめがふる', 'ねこがなく', 'いぬがなく'].map((t, k) => ({ guess: false, chars: [...t].map((c, i) => [c, k * 4 + i * 0.3, 1, 0, 1]) })));
  tests.stairs = slope('星が落ちた') === -1 && slope('鳥が飛ぶよ') === 1 && slope('falling') === -1 && slope('飛べない鳥') === -1 && slope('お洒落ねこ') === 0 && slope('ねこがいる', { lead: true }) === 1 && lined.filter(p => p.lead).every(p => 'かぜがふくあめがふる'.includes(p.text)) && lined.some(p => p.lead);
  // Whole lines: nothing touches, leaves the page or goes before its piece is over, as loud and as calm lines, slow and fast, on three shapes of page. The lines are made up.
  const verse = ['窓を あけて 青空を 見る', 'ねこの こえが きこえる', '夜の 海へ 舟を だす', '風が', '遠い 町の あかり', 'silver rain window'], strong = { 青空を: 2, 海へ: 1, window: 6 };
  const song = (many, step, lines = verse) => { let at = 1; return Array.from({ length: many }, (_, l) => { const run = lines[l % lines.length].split(' '), chorus = l % 12 > 7, out = run.map((text, nth) => { const c = [...text], p = { text, at, times: c.map((_, i) => at + i * step / c.length * 0.8), out: at + step - 0.03, line: l, run, nth, chorus, part: { seed: chorus ? 9 : 1 + Math.floor(l / 12), move: 1 + l % 3, dir: l % 2 ? 1 : -1 }, key: strong[text] ? c.map((_, i) => i < strong[text]) : null }; at += step; return p; }); at += l % 4 === 3 ? 3 : 0.3; return out; }).flat(); };
  const fronts = () => { const c = []; for (let i = 0; i < data.length; i += 8) if (data[i + 6] === 1 && data[i + 2] > 0.004 && data[i + 3] > 0.01) c.push([...data.slice(i, i + 4)]); return c; }, near = (a, b) => Math.abs(a[0] - b[0]) < (a[2] + b[2]) * 0.38 && Math.abs(a[1] - b[1]) < (a[3] + b[3]) * 0.38;
  const walk = (list, aspect, power, split = null) => { let hits = 0, good = true; reset(); for (let t = 0.9; t < list.at(-1).out + 1; t += 1 / 30) { show(list, t, 1 / 30, { power, split }, aspect, true); const c = fronts(), now = list.findLast(p => p.at <= t && t < p.out - 0.17); hits = c.some((q, i) => c.some((v, k) => k > i && near(q, v))) ? hits + 1 : 0; good &&= hits < 4 && c.every(q => Math.abs(q[0]) + q[2] / 2 < aspect / 2 + 0.005 && Math.abs(q[1]) + q[3] / 2 < 0.505) && (!now || c.length >= now.times.filter(x => x <= t).length); } return good; };
  // A song that was taken apart: the voice is at `voice(p)` while a phrase is sung, and somebody drums twice a second where `drums(p)` says so.
  const { WIDE, LOWS } = await import('./parts.js'), { lonely, log: shownWords } = await import('./lyrics/words.js'), KICK = 0, VOICE = 25;
  const halves = (list, voice, drums) => { const wide = WIDE.length, slot = s => WIDE.findIndex(w => w[0] === s), heard = new Float32Array(Math.ceil(list.at(-1).out * 60 + 60) * wide); for (const p of list) for (let i = Math.ceil(p.at * 60); i < p.out * 60; i++) { heard[i * wide + slot(VOICE)] = voice(p); heard[i * wide + slot(LOWS)] = 0.9; heard[i * wide + slot(KICK)] = +(drums(p) && i % 30 < 1 || drums(p) && i === Math.ceil(p.at * 60)); } return { heard }; };
  tests.lineFits = [1.78, 1, 0.56].every(a => [0.2, 0.9].every(v => [0.5, 1.2].every(step => walk(song(24, step), a, v)))) && [1.78, 1, 0.56].every(a => { const list = song(24, 1.2); return walk(list, a, 0.5, halves(list, p => p.line % 12 < 6 ? 0.5 : 0.8, p => p.line % 12 > 5)); });
  // Songs that start with another line show their words in other ways, and every way fits.
  shownWords.length = 0;
  tests.everyWay = verse.every((_, k) => walk(song(24, 1.2, [...verse.slice(k), ...verse.slice(0, k)]), 1.78, 0.9)) && ['ends', 'poster', 'columns', 'arc', 'sides'].every(w => shownWords.some(l => l.board === w));
  // Lines that are up stay on the page when a drum makes them hop. Words that are just coming or going do not count.
  const over = (list, hit) => { reset(); const all = []; for (let t = 0.9; t < list.at(-1).out; t += 1 / 30) { show(list, t, 1 / 30, { power: 0.9, hit: hit && Math.round(t * 30) % 15 === 0 ? 1 : 0 }, 1.78); all.push(fronts().map(q => Math.max(Math.abs(q[0]) + q[2] / 2 - 0.89, Math.abs(q[1]) + q[3] / 2 - 0.5))); } return all; };
  const out = Math.max(...verse.flatMap((_, k) => { const list = song(24, 1.2, [...verse.slice(k), ...verse.slice(0, k)]).map(p => ({ ...p, key: null })), a = over(list, false), b = over(list, true); return b.flatMap((c, t) => [-6, 0, 8].every(d => a[t + d]?.length === c.length) ? c.filter((_, i) => a[t][i] < 0) : []); }));
  tests.hopFits = out < 0.02;
  // All of a line is up at its end and none of it has moved.
  const still = (list, t, power, more = {}) => { const first = {}; reset(); let c; for (let s = 0.9; s <= t; s += 1 / 30) { show(list, s, 1 / 30, { power, ...more }, 1.78, true); c = fronts(); const p = list.findLast(p => p.at <= s); if (p && s > p.at + 0.1 && s < p.at + 0.2 && !p.nth) first[p.line] = c[0]; } return { c, first: Object.values(first) }; }, plain = song(6, 1, ['ねこの こえが きこえる', 'とおい まちの あかり']);
  tests.wholeLine = still(plain, 3.75, 0.9).c.length === 10 && still(plain, 3.75, 0.2).c.length === 10 && near(still(plain, 1.5, 0.9).c[0], still(plain, 3.75, 0.9).c[0]);
  // Only what is sung softly with no drums is one small line, however loud the band is, and every one has the same size and stands on the same height. Nothing moves it. Without a split there is none.
  const long = song(12, 1, ['ねこの こえが きこえる', 'とおい まちの あかり']), chosen = (voice, drums) => [...new Set([...lonely(long, halves(long, voice, drums).heard)].map(p => p.line))].join(), calm = p => p.line > 3 && p.line < 7, soft = p => calm(p) ? 0.6 : 0.8;
  const apartLong = halves(long, soft, p => !calm(p)), shown = [[0.2, 0], [0.9, 1]].map(([power, hit]) => { const out = []; reset(); for (let t = 0.9; t < long.at(-1).out; t += 1 / 30) { show(long, t, 1 / 30, { power, hit, held: 1, force: hit, split: apartLong }, 1.78); const p = long.findLast(p => p.at + 0.1 < t && t < p.out - 0.2); if (p) for (const q of fronts()) out.push([calm(p), q[3].toFixed(4), q[1].toFixed(4)].join()); } return new Set(out.filter(v => v.startsWith('true'))); });
  tests.lonely = chosen(soft, p => !calm(p)) === '4,5,6' && chosen(soft, () => true) === '' && chosen(() => 0.8, p => !calm(p)) === '' && chosen(p => calm(p) ? 0.45 : 0.8, () => true) === '4,5,6' && shown.every(v => v.size === 1) && [...shown[0]][0] === [...shown[1]][0];
  // A word said again and again adds up in even steps, and the last one gets the page.
  const counted = song(5, 0.8, ['つきよ']).map((p, i) => ({ ...p, at: 1 + i, times: [0, 0.1, 0.2].map(k => 1 + i + k), out: 1.97 + i, line: i })), added = still(counted, 4.7, 0.9).c, last = still(counted, 5.4, 0.9).c, steps = [0, 3, 6].map(i => added[i + 3][0] - added[i][0]);
  tests.countsUp = added.length === 12 && steps.every(s => Math.abs(s - steps[0]) < 0.02 && Math.abs(s) > 0.1) && last.length === 3 && last[0][3] > added[0][3] * 2;
  // The next word that is counted stands in columns, the first one at the right.
  const again2 = [...counted, ...counted.map((p, i) => ({ ...p, text: 'あさひ', at: 12 + i, times: p.times.map(v => v + 11), out: p.out + 11, line: 9 + i }))], deep = still(again2, 15.7, 0.9).c;
  tests.countsDown = deep.length === 12 && deep.every((q, i) => i % 3 ? Math.abs(q[0] - deep[i - 1][0]) < 0.01 && q[1] < deep[i - 1][1] : !i || q[0] < deep[i - 1][0] - 0.1);
  // A chorus opens with a word as big as the page, and no other word gets that big shortly before it.
  const into = song(18, 0.9, ['ねこの こえが きこえる', 'あおぞらを ゆく', 'とおい まちの あかり']).map(p => ({ ...p, key: [...p.text].map(() => true) })), biggest = t => { reset(); show(into, t, 1 / 30, { power: 0.9 }, 1.78, true); return Math.max(...fronts().map(q => q[3])); }, entry = into.find(p => p.chorus);
  tests.opensBig = biggest(entry.at + 0.7) > 0.3 && into.filter(p => p.at < entry.at && p.at > entry.at - 8).every(p => biggest(p.at + 0.7) < biggest(entry.at + 0.7) * 0.8);
  const sudden = song(3, 1.2, ['あおぞらを ゆくよ']).map(p => ({ ...p, chorus: false, key: [...p.text].map((_, i) => i < 2) })), lands = sudden[1].at, tops = [false, true].map(on => { reset(); for (let t = 0.97; t < lands + 0.7; t += 1 / 30) show(sudden, t, 1 / 30, { power: 0.9, opens: on && t > lands + 0.1 && t < lands + 0.3 }, 1.78, true); return fronts(); });
  tests.opensNow = tops[0].length === 8 && tops[1].length === 3 && Math.max(...tops[1].map(q => q[3])) > 0.4;
  // A held last word stays while it is sung, but not for ever, and makes way for the next.
  tests.heldStay = up([ph('いぬ', 1, 2)], 2.5, 3) === 2 && up([ph('いぬ', 1, 2)], 3.3, 3) === 0 && up([ph('いぬ', 1, 2)], 2.1) === 0 && up([ph('いぬ', 1, 2)], 5, 9) === 0 && up([ph('いぬ', 1, 2), ph('さかな', 2.5, 4)], 2.8, 9) === 3;
  reset();
  const rapid = plan([], [], [{ guess: false, chars: 'straight through strange crowds breathe bright night dreams'.split(' ').flatMap((w, k) => [...w].map((c, i) => [c, 10 + k * 0.18 + i * 0.01, 1, !i && k ? 2 : 0, 0.2])) }]);
  tests.rapid = rapid.length < 5 && rapid.every(p => p.out - p.at > 0.45 && [...p.text].length <= 30) && rapid.map(p => p.text).join(' ').split(' ').length === 8;
  // Listening along: the first words sung tell how far off the lyrics' times are, and other words tell nothing. The words are made up.
  const own = [[10, 'さかなとねこが'], [14, 'まどをあけたら'], [18, 'よるのうみへ'], [22, 'ふねをだすよ']].map(([at, text]) => ({ at, text })), begun = [...as('さかなとねこが', 0.9, 16), ...as('まどをあけ', 0.9, 20)];
  const moved = slide(own, begun), placed = align(own, begun, false, false, moved.shift).lines;
  tests.slide = moved.sure && Math.abs(moved.shift - 6) < 0.5 && Math.abs(placed[3].chars[0][1] - 28) < 0.6;
  // The last line heard is a second late. The one to come must not follow it.
  const five = [10, 14, 18, 22, 26].map((at, k) => ({ at, text: ['さかなとねこが', 'まどをあけたら', 'よるのうみへ', 'ふねをだすよ', 'ほしをひろう'][k] }));
  const told = align(five, [...as('さかなとねこが', 0.9, 16), ...as('まどをあけたら', 0.9, 20), ...as('よるのうみへ', 0.9, 24), ...as('ふねをだすよ', 0.9, 29)], false, false, 6).lines;
  tests.slideOne = Math.abs(told[4].chars[0][1] - 32) < 0.2;
  // At second 5 the first line is on screen: it stays, the same line timed anew does not come twice, and what follows is taken over.
  const said = (text, at, out) => ({ text, at, out }), kept = keep([said('さかな', 4, 6), said('ふる', 6, 8)], [said('さか', 4.5, 5.2), said('かな', 5.2, 5.8), said('ねこ', 5.8, 7), said('いぬ', 7, 8)], 5);
  tests.keepLate = keep([], [said('さか', 1, 2), said('かな', 4, 6), said('ねこ', 6, 7)], 5).map(p => p.text).join() === 'さか,ねこ' && keep([said('さかな', 4, 6)], [said('とり', 1, 2), said('さかな', 4.2, 6)], 5).map(p => p.text).join() === 'とり,さかな';
  // A file: the next line moves, the one being read stays and ends when it should, repeats and lines that began by now are not lost, and one shown too early does not come twice.
  const sung = (text, ...times) => ({ text, at: times[0], out: times.at(-1), times: times.slice(0, -1) }), swapped = (a, b, now) => { const s = swap(a, b, now); return String(swap(s, b, now + 0.1).map(p => p.text + p.times + '-' + p.out)) === String(s.map(p => p.text + p.times + '-' + p.out)) && s.map(p => p.text + p.at + '-' + p.out).join(); };
  tests.swap = swapped([sung('ねこ', 4, 4.5, 6), sung('いぬ', 6, 6.5, 7)], [sung('ねこ', 4, 8, 9), sung('いぬ', 9.4, 9.8, 11)], 5) === 'ねこ4-9,いぬ9.4-11' && swap([sung('ねこ', 4, 5.5, 6)], [sung('ねこ', 4, 8, 9)], 5)[0].times.join() === '4,8'
    && swapped([sung('ねこ', 4, 4.5, 6), sung('ねこ', 6, 6.5, 8)], [sung('ねこ', 4, 4.5, 5.9), sung('ねこ', 5.93, 6.5, 8)], 5) === 'ねこ4-5.9,ねこ5.93-8' && swapped([sung('ねこ', 4, 4.5, 6)], [sung('ねこ', 2, 2.5, 4.8), sung('いぬ', 4.9, 5.5, 9)], 5) === 'ねこ2-4,ねこ4-6,いぬ6-9'
    && swapped([sung('ねこ', 4, 4.5, 6)], [sung('ねこ', 5.4, 5.8, 7)], 5) === 'ねこ4-7' && swapped([], [sung('ねこ', 4, 4.5, 7)], 5) === 'ねこ4-7';
  tests.keep = kept.map(p => p.text).join() === 'さかな,ねこ,いぬ' && kept[0].out === 5.8 && keep([said('さかな', 1, 2)], [said('ねこ', 6, 7)], 5).length === 1;
  const { news } = await import('./sound.js'), say = (d, live = true) => news({ plan: [], read: 0.5, online: { found: 0, down: 0 }, tried: 0, words: 0, ...d }, live), some = { online: { found: 3, down: 0 }, tried: 3 };
  tests.news = say({}).startsWith('No lyrics found') && say({ online: { found: 0, down: 1 } }).includes('did not answer') && say({ online: { found: 2, down: 0 } }).startsWith('No timed') && say({ ...some, words: 101 }).startsWith('No matching')
    && say({}, false).includes('50% read') && say({ ...some, sheet: true, from: 'x', nth: 2 }, false).includes('read 2 of 3, 50%') && [say({ online: null }), say(some), say({ ...some, sheet: true, from: 'x' }), say({ ...some, guess: true, from: 'x' }), say(some, false)].every(m => m.startsWith('Lyrics:'));
  tests.slideNot = !slide(own, as('ぼくらはきょうもてくてくあるいた', 0.9, 16)).sure && !slide(own, as('さか', 0.9, 16)).sure && !slide(own, []).sure;
  tests.version = titles('【MV】Some Song Acoustic Ver. _ Singer.mp3').includes('Some Song');
  tests.otherSong = other.score < 0.1;
  const all = plan(heard, [], got.lines);
  tests.phrases = all.map(p => p.text).join('') === sheet.map(l => l.text).join('') && all.every((p, i) => [...p.text].length <= 18 && p.times.length === [...p.text].length && p.out > p.at && (!i || p.at >= all[i - 1].out));
  return tests;
}

/** The singer against wide guitars and drums: is the voice followed, and is the band alone left alone? */
export async function voice(guitars = 0.5) {
  const run = async singing => {
    const { song, line } = await sungSong(singing, guitars), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm', { cache: 'no-store' }))).instance.exports, dt = 1 / 60;
    const state = blood.blood_alloc(2402 * 4, 16) >>> 0, fine = blood.blood_alloc(1024, 16) >>> 0, side = blood.blood_alloc(1024, 16) >>> 0;
    new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
    const off = new OfflineAudioContext(2, song.length, 44100), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off), got = [];
    src.connect(an).connect(off.destination);
    src.start();
    const step = i => {
      if (i * dt > song.duration - 0.1) return;
      off.suspend(i * dt).then(() => {
        an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
        an.side.getByteFrequencyData(new Uint8Array(blood.memory.buffer, side, 1024));
        blood.vis_lead(state, 2402, fine, 1024, side, 1024, dt);
        const s = new Float32Array(blood.memory.buffer, state, 64);
        got.push({ t: i * dt, voice: s[25], shift: s[26], strain: s[27], line: s[10], moved: s[11], hz: 30 * 44100 / 8192 * 2 ** (s[49] * 3.5) });
        step(i + 1);
        off.resume();
      });
    };
    step(1);
    await off.startRendering();
    const part = (from, to) => got.filter(g => g.t > from + 0.3 && g.t < to), mean = (g, k) => g.reduce((a, b) => a + b[k], 0) / g.length;
    const notes = line.map(([from, to, f, end = f]) => { const g = part(from, to); return { hz: f, right: +(g.filter(x => x.hz > Math.min(f, end) * 0.95 && x.hz < Math.max(f, end) * 1.05).length / g.length).toFixed(2), voice: +mean(g, 'voice').toFixed(2), shift: +mean(g, 'shift').toFixed(2), strain: +mean(g, 'strain').toFixed(2) }; });
    return { notes, lines: got.filter(g => g.line).map(g => +g.t.toFixed(1)), moved: got.filter(g => g.moved).map(g => +g.t.toFixed(1)), rest: +mean(part(8.3, 10), 'voice').toFixed(2), all: +mean(part(1, 19), 'voice').toFixed(2) };
  };
  const [sung, band] = await Promise.all([run(true), run(false)]);
  return { lines: sung.lines, moved: sung.moved, linesAlone: band.lines, notes: sung.notes, silentBetween: sung.rest, bandAlone: band.all };
}

/** A made-up song with big drums every 4 s from 3.5, and heavy picking from 8 to 12 s. */
export async function forceSong() {
  const off = new OfflineAudioContext(1, 44100 * 20, 44100), noise = off.createBuffer(1, 44100, 44100), nd = noise.getChannelData(0), guitar = new WaveShaperNode(off, { curve: Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 8) * 0.25) });
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const out = new DynamicsCompressorNode(off, { threshold: -14, ratio: 4 });
  guitar.connect(out).connect(off.destination);
  const hit = (node, to, t, v, d) => { const g = new GainNode(off, { gain: 0 }); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); node.connect(g).connect(to); node.start(t); node.stop(t + d); };
  for (let i = 0; i < 40; i++) {
    const t = i / 2, big = i % 8 === 7, k = new OscillatorNode(off, { frequency: 150 });
    k.frequency.setValueAtTime(150, t); k.frequency.exponentialRampToValueAtTime(48, t + 0.08);
    hit(k, out, t, big ? 0.9 : 0.4, big ? 0.5 : 0.18);
    if (i % 2) hit(new AudioBufferSourceNode(off, { buffer: noise }), out, t, big ? 0.5 : 0.15, big ? 0.8 : 0.12);
  }
  for (let t = 0.25; t < 19.5; t += t > 8 && t < 12 ? 0.125 : 1) for (const f of [82, 123, 164]) hit(new OscillatorNode(off, { type: 'sawtooth', frequency: f }), guitar, t, 0.5, t > 8 && t < 12 ? 0.1 : 0.9);
  return off.startRendering();
}

/** How heavy each hit in it reads, and how much picking is heard each second. */
export async function force() {
  const song = await forceSong(), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm', { cache: 'no-store' }))).instance.exports, state = blood.blood_alloc(2402 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
  new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
  const ear = new OfflineAudioContext(1, song.length, 44100), src = new AudioBufferSourceNode(ear, { buffer: song }), an = newAnalyser(ear), hits = [], picking = [];
  src.connect(an).connect(ear.destination);
  src.start();
  const step = i => {
    if (i / 60 > 19.8) return;
    ear.suspend(i / 60).then(() => {
      an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
      blood.vis_hear(state, 2402, spec, 1024, 1 / 60);
      const s = new Float32Array(blood.memory.buffer, state, 64);
      if (s[32]) { if (!hits.length || i / 60 - hits.at(-1)[0] > 0.12) hits.push([i / 60, 0]); hits.at(-1)[1] = Math.max(hits.at(-1)[1], s[32]); }
      if (i % 60 === 0) picking.push(+s[33].toFixed(1));
      step(i + 1);
      ear.resume();
    });
  };
  step(1);
  await ear.startRendering();
  const isBig = t => (t - 3.5 + 0.02) % 4 < 0.15 && t > 3, list = big => hits.filter(([t]) => isBig(t) === big).map(h => +h[1].toFixed(1));
  return { big: list(true), usual: list(false), pickingEachSecond: picking.join(' ') };
}

/** Singing heard as drums, and drums heard as singing: the same song with only one of them. */
export async function mixups() {
  const run = async (singing, guitars, drums) => {
    const { song } = await sungSong(singing, guitars, drums), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm', { cache: 'no-store' }))).instance.exports, [state, spec, fine, side] = [2402 * 4, 1024, 1024, 1024].map(n => blood.blood_alloc(n, 16) >>> 0);
    new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
    const off = new OfflineAudioContext(2, song.length, 44100), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off), got = { kick: 0, snare: 0, hat: 0, big: 0, lines: 0, moved: 0, voice: 0 };
    let n = 0, was = 0;
    src.connect(an).connect(off.destination);
    src.start();
    const step = i => {
      if (i / 60 > song.duration - 0.1) return;
      off.suspend(i / 60).then(() => {
        for (const [ear, at] of [[an, spec], [an.fine, fine], [an.side, side]]) ear.getByteFrequencyData(new Uint8Array(blood.memory.buffer, at, 1024));
        blood.vis_hear(state, 2402, spec, 1024, 1 / 60);
        blood.vis_lead(state, 2402, fine, 1024, side, 1024, 1 / 60);
        const s = new Float32Array(blood.memory.buffer, state, 64);
        got.kick += s[0]; got.snare += s[1]; got.hat += s[2]; got.lines += s[10]; got.moved += s[11]; got.voice += s[25]; n++;
        if (s[32] > 0.6 && was <= 0.6) got.big++;
        was = s[32];
        step(i + 1);
        off.resume();
      });
    };
    step(1);
    await off.startRendering();
    return { ...got, voice: +(got.voice / n).toFixed(2) };
  };
  const [voiceOnly, drumsOnly, drumsGuitars, all] = await Promise.all([run(true, 0, false), run(false, 0, true), run(false, 0.5, true), run(true, 0.5, true)]);
  return { voiceOnly, drumsOnly, drumsGuitars, all };
}

/** A made-up song on the kind of drum pattern S6_pO9xj4iM has, 160 bpm: groove, the kick leaves, back, a fill, doubled up, a stop, back. */
export async function grooveSong() {
  const a = 'K--k---K--K-k---', b = 'S--.s-S-s.S-.sS-', fill = 'K--k---KSKSKSKSK', twice = 'Kk-kKk-kKs-kKk-k', none = '----------------';
  const bars = [a, a, a, a, a, a, b, b, b, a, a, a, fill, a, a, a, twice, twice, twice, twice, none, none, none, a, a, a], step = 60 / 160 / 4;
  const off = new OfflineAudioContext(2, Math.ceil(44100 * (bars.length * 16 * step + 0.5)), 44100), out = new DynamicsCompressorNode(off, { threshold: -14, ratio: 4 }), noise = off.createBuffer(1, 44100, 44100), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  out.connect(off.destination);
  const hit = (n, t, v, d) => { const g = new GainNode(off, { gain: 0 }); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); n.connect(g).connect(out); n.start(t); n.stop(t + d); };
  bars.join('').split('').forEach((c, i) => {
    const t = i * step;
    if (c === 'K' || c === 'k') { const k = new OscillatorNode(off, { frequency: 150 }); k.frequency.setValueAtTime(150, t); k.frequency.exponentialRampToValueAtTime(50, t + 0.05); hit(k, t, c === 'K' ? 0.8 : 0.6, 0.12); }
    if (c === 'S' || c === 's') hit(new AudioBufferSourceNode(off, { buffer: noise }), t, c === 'S' ? 0.4 : 0.25, 0.1);
  });
  // Something plays on throughout, except in the stop.
  bars.forEach((bar, i) => { if (bar !== none) for (const f of [220, 277, 330, 440]) hit(new OscillatorNode(off, { type: 'sawtooth', frequency: f * 2 ** ([0, -4, 3, -2][i % 4] / 12) }), i * 16 * step, 0.08, 1.5); });
  return { song: await off.startRendering(), changes: { left: 9, back: 13.5, fill: 19.5, doubled: 24, stop: 30, again: 34.5 } };
}

/** When the drums ask for a change of scene in a song: 1 a fill, 2 the kick is back or doubled, 3 it left. */
export async function scenes(song) {
  const blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm', { cache: 'no-store' }))).instance.exports, state = blood.blood_alloc(2402 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
  new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
  const off = new OfflineAudioContext(song.numberOfChannels, song.length, 44100), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off), found = [];
  src.connect(an).connect(off.destination);
  src.start();
  const step = i => {
    if (i / 60 > song.duration - 0.1) return;
    off.suspend(i / 60).then(() => {
      an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
      blood.vis_hear(state, 2402, spec, 1024, 1 / 60);
      const said = new Float32Array(blood.memory.buffer, state, 64)[34];
      if (said) found.push((i / 60).toFixed(1) + ['', ' fill', ' back', ' left'][said]);
      step(i + 1);
      off.resume();
    });
  };
  step(1);
  await off.startRendering();
  return found.join(', ');
}

/** Plays the band a drum loop without any sound: does it learn the pattern, and who leads? */
export async function band() {
  const { newBand, listen } = await import('./picture/band.js'), b = newBand(), dt = 1 / 60, beat = 60 / 160, kicks = [0, 3, 7, 10], snares = [4, 12], leads = [];
  let early = 0, count = 0, wrong = 0, last = -1;
  for (let i = 0; i * dt < 27; i++) {
    const t = i * dt, at = t / beat * 4, step = Math.floor(at), on = step !== last, bar = step / 16, gone = t > 12;
    last = step;
    const kick = on && !gone && kicks.includes(step % 16) ? 1 : 0;
    if (kick && bar > 4) { count++; if (b.windup[0] > 0.5) early++; }
    if (b.windup[0] > 0.5 && bar > 4 && !gone && !kicks.includes((step + (on ? 0 : 1)) % 16)) wrong++;
    listen(b, { kick, snare: on && snares.includes(step % 16) ? 1 : 0, guitar: on && t > 12 && t < 20 && step % 4 === 0 ? 0.6 : 0, voice: t > 20 ? 0.9 : 0 }, t / beat % 1, dt);
    if (b.lead !== leads.at(-1)) leads.push(b.lead);
  }
  return { expectedKicks: early + ' of ' + count, wrongFrames: wrong, leads: leads.join(' > ') };
}

/** What the page does to the watcher, told as plain facts without any sound. All should be true. */
export async function acts() {
  const { newStage, choose, returns } = await import('./picture/acts.js'), { WIDE } = await import('./parts.js'), dt = 1 / 60;
  // A split song with kicks at these seconds, heard at 5 s.
  const comes = (...kicks) => { const heard = new Float32Array(WIDE.length * 900); for (const k of kicks) heard[Math.round(k * 60) * WIDE.length] = 1; return returns({ heard, last: 300 }); };
  // `facts` gives what differs from a quiet moment of a loud song at second `t`.
  const play = (secs, facts, base = {}) => { const s = newStage(), seen = []; for (let i = 0; i * dt < secs; i++) { const t = i * dt; choose(s, { tier: 4, press: 0, due: Infinity, ...base, ...facts(t, v => Math.abs(t - v) < dt / 2) }, t); if (s.name !== seen.at(-1)?.[0]) seen.push([s.name, +t.toFixed(2)]); } return seen; };
  const names = a => a.map(x => x[0]).join(' '), chorus = (t, on) => ({ due: t < 10 ? 10 - t : Infinity, first: on(10) });
  const held = play(20, chorus), late = play(20, t => ({ due: t < 9 ? 10 - t : Infinity })), fake = play(20, (t, on) => ({ ...chorus(t, on), gap: t > 9 && t < 9.5, drum: on(9.8) })), busy = play(60, t => ({ fill: true, key: true, hit: Math.round(t * 60) % 40 === 0, drum: true, solo: true }));
  const small = play(20, (t, on) => ({ left: on(6), ...chorus(t, on) })), shy = play(20, (t, on) => ({ ...chorus(t, on), gap: t > 9 && t < 9.5 }), { mild: true }), once = play(40, (t, on) => ({ back: on(10) || on(12) || on(14), drop: on(13) }));
  return {
    waits: names(held) === 'breathe wait give after breathe' && held[1][1] < 7.5 && held[2][1] === 10, opensAlone: names(late) === 'breathe wait breathe', songFools: names(fake).startsWith('breathe wait fooled give'),
    nothingByItself: names(play(60, () => ({}))) === 'breathe', mildIsCalm: !/squeeze|fooled|hurt|crowd/.test(names(play(60, t => ({ fill: true, hit: Math.round(t * 60) % 40 === 0, press: t % 20 > 15 ? 1 : 0, gap: t % 20 > 18 }), { mild: true }))),
    drumsComeIn: Math.abs(comes(1, 7, 7.4, 7.8, 8.2) - 2) < 0.02 && comes(1, 7, 11) === Infinity && comes(4, 7, 7.4, 7.8, 8.2) === Infinity,
    aloneThenGive: names(small).startsWith('breathe alone give'), staysShut: names(shy) === 'breathe wait give breathe' && shy[2][1] === 10, oneRelease: names(once).split('give').length <= 2,
    waitsVary: [{}, { kick: true }, { mild: true }].every(m => { const s = newStage(); for (let i = 0; i < 300 * 60; i++) choose(s, { tier: 7, press: 0, due: 30 - i / 60 % 30, ...m }, i / 60); return s.ways.length > 4 && s.ways.every((w, i) => w !== s.ways[i - 1]) && s.ways.filter(w => w === 'lid').length < 3; }), presses: names(play(8, t => ({ press: t > 3 && t < 5 ? 0.8 : 0 }))) === 'breathe squeeze breathe', rests: busy.filter(([n]) => n === 'breathe').length > 5, crowdIsRare: busy.filter(([n]) => n === 'crowd').length <= 4,
  };
}

/** Does the form take a new sound within one burst, and nearly rest until the next? */
export async function bursts() {
  const { settle } = await import('./picture/form.js'), run = (v, to, moves, frames) => { for (let i = 0; i < frames; i++) v = settle(v, [to], moves, 1 / 60); return v[0]; };
  return { arrives: run([0], 1, true, 4) > 0.9, rests: run([1], 0, false, 12) > 0.8 };
}

/** The dense song as a verse, with a brighter and fuller chorus from 10 to 18 s and again from 24. */
async function chorusSong(louder) {
  const { song } = await denseSong(1, 30), off = new OfflineAudioContext(1, song.length, 44100), src = new AudioBufferSourceNode(off, { buffer: song }), shelf = new BiquadFilterNode(off, { type: 'highshelf', frequency: 2500, gain: 0 });
  for (const [t, db] of [[10, louder], [18, 0], [24, louder]]) shelf.gain.setValueAtTime(db, t);
  src.connect(shelf).connect(off.destination);
  src.start();
  return off.startRendering();
}
/** A verse that turns into a much brighter, fuller chorus at 10 s, back at 18, open again at 24: every step Blood takes, and when. */
export async function jumps(wasm = 'vis.wasm', louder = 14) {
  const song = await chorusSong(louder), blood = (await WebAssembly.instantiateStreaming(fetch(wasm, { cache: 'no-store' }))).instance.exports, state = blood.blood_alloc(2402 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
  new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
  const off = new OfflineAudioContext(1, song.length, 44100), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off), steps = [];
  src.connect(an).connect(off.destination);
  src.start();
  let was = -1;
  const step = i => {
    const t = i / 60;
    if (t > song.duration - 0.1) return;
    off.suspend(t).then(() => {
      an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
      blood.vis_hear(state, 2402, spec, 1024, 1 / 60);
      const s = new Float32Array(blood.memory.buffer, state, 64);
      if (s[13] !== was) steps.push(`${t.toFixed(2)} step ${was = s[13]} (${s[43].toFixed(2)})`);
      step(i + 1);
      off.resume();
    });
  };
  step(1);
  await off.startRendering();
  return steps.join(', ');
}

/** One 6.4 s piece played five times in a row, after a few seconds of something else. Lists what is heard differently from one time to the next. */
export async function repeats(kind = 'dense', wasm = 'vis.wasm') {
  const { song: whole } = kind === 'dense' ? await denseSong(1, 14) : await sungSong(), rate = 44100, piece = Math.round(6.4 * rate), start = Math.round(4 * rate), rounds = 5, song = new AudioBuffer({ length: start + piece * rounds, sampleRate: rate });
  const from = whole.getChannelData(0), to = song.getChannelData(0);
  to.set(from.subarray(0, start));
  for (let r = 0; r < rounds; r++) to.set(from.subarray(start, start + piece), start + r * piece);
  const blood = (await WebAssembly.instantiateStreaming(fetch(wasm, { cache: 'no-store' }))).instance.exports, [state, spec, fine, side] = [2402 * 4, 1024, 1024, 1024].map(n => blood.blood_alloc(n, 16) >>> 0), names = { 0: 'kick', 1: 'snare', 2: 'hat', 21: 'riff', 48: 'note', 50: 'chord', 10: 'line', 11: 'moved', 34: 'scene', 5: 'drop' }, seen = {}, big = [], tiers = [];
  new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
  const off = new OfflineAudioContext(1, song.length, rate), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off);
  src.connect(an).connect(off.destination);
  src.start();
  const step = i => {
    const t = i / 60;
    if (t > song.duration - 0.05) return;
    off.suspend(t).then(() => {
      an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
      blood.vis_hear(state, 2402, spec, 1024, 1 / 60);
      an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
      an.side.getByteFrequencyData(new Uint8Array(blood.memory.buffer, side, 1024));
      blood.vis_lead(state, 2402, fine, 1024, side, 1024, 1 / 60);
      const s = new Float32Array(blood.memory.buffer, state, 64), r = Math.floor((t - 4.02) / 6.4), at = t - 4 - r * 6.4;
      if (r >= 0) {
        for (const [k, n] of Object.entries(names)) if (s[k]) ((seen[n] ??= Array.from({ length: rounds }, () => []))[r] ??= []).push(+at.toFixed(2));
        if (s[32] > 0.6 && !(big[r]?.at(-1) > at - 0.15)) (big[r] ??= []).push(+at.toFixed(2));
        (tiers[r] ??= new Set()).add(s[13]);
      }
      step(i + 1);
      off.resume();
    });
  };
  step(1);
  await off.startRendering();
  seen.big = Array.from({ length: rounds }, (_, r) => big[r] ?? []);
  // The first time through it is still learning the song, so the others are compared with the second.
  return Object.fromEntries([...Object.entries(seen).map(([n, all]) => {
    const near = (a, b) => a.filter(x => b.some(y => Math.abs(x - y) < 0.06)).length;
    return [n, { heard: all.map(a => a.length).join(' '), sameAsSecond: all.slice(2).map(a => Math.round(200 * near(a, all[1]) / Math.max(1, a.length + all[1].length)) + '%').join(' ') }];
  }), ['steps', tiers.map(x => [...x].join('/')).join(' ')]]);
}

/** Verse and chorus three times over on the real page: which scenes each chorus gets, and how much alike they are. */
export async function choruses(sing = 6.4, shout = 12.8) {
  const { step, takeOver, clock } = await import('./picture/form.js'), form = await import('./picture/form.js'), rate = 44100, n = x => Math.round(x * rate);
  const bright = async song => { const o = new OfflineAudioContext(1, song.length, rate), a = new AudioBufferSourceNode(o, { buffer: song }), f = new BiquadFilterNode(o, { type: 'highshelf', frequency: 2500, gain: 14 }); a.connect(f).connect(o.destination); a.start(); return o.startRendering(); };
  const verse = (await sungSong()).song.getChannelData(0), chorus = (await bright((await denseSong(1, 18)).song)).getChannelData(0), round = sing + shout, song = new AudioBuffer({ length: n(round * 3), sampleRate: rate }), to = song.getChannelData(0);
  for (let r = 0; r < 3; r++) { to.set(verse.subarray(n(2), n(2 + sing)), n(r * round)); to.set(chorus.subarray(n(4), n(4 + shout)), n(r * round + sing)); }
  const off = new OfflineAudioContext(1, song.length, rate), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off);
  src.connect(an).connect(off.destination);
  src.start();
  takeOver(true);
  // Three silent seconds first: a new song.
  for (let i = 0; i < 180; i++) step(1 / 60, null);
  const zero = clock();
  const next = i => { if (i / 60 > song.duration - 0.05) return; off.suspend(i / 60).then(() => { step(1 / 60, an); next(i + 1); off.resume(); }); };
  next(1);
  await off.startRendering();
  takeOver(false);
  const rounds = [[], [], []];
  for (const x of form.scenes) { const t = x.at - zero, r = Math.floor(t / round); if (t > 0 && r < 3) rounds[r].push({ at: +(t - r * round).toFixed(1), look: [x.tier, x.shape, x.shots, x.inks.slice(0, 3).map(v => Math.round(v * 9)).join('')].join('.') + (x.again ? '*' : '') }); }
  const same = (a, b) => a.filter(x => b.some(y => Math.abs(x.at - y.at) < 0.3 && x.look.replace('*', '') === y.look.replace('*', ''))).length + ' of ' + a.length;
  return { rounds: rounds.map(r => r.map(x => x.at + ' ' + x.look).join('  ')), secondLikeFirst: same(rounds[1], rounds[0]), thirdLikeSecond: same(rounds[2], rounds[1]) };
}

/** Six seconds each: what is played there. The guitars are made equally loud, so only the sound of them differs. */
export const HEART = ['soft singing', 'high but gentle', 'all out', 'full band, plain singing', 'soft again', 'clean guitar', 'overdrive', 'rasping voice'];
export async function heartSong() {
  const rate = 44100, each = 6, off = new OfflineAudioContext(2, rate * each * HEART.length, rate), out = new DynamicsCompressorNode(off, { threshold: -14, ratio: 4 }), noise = off.createBuffer(1, rate, rate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  out.connect(off.destination);
  const sing = (part, notes, loud, push, rasp = 0) => notes.forEach((f, i) => {
    const long = each / notes.length, t = part * each + i * long, end = t + long - 0.15, o = new OscillatorNode(off, { type: 'sawtooth', frequency: f }), v = new OscillatorNode(off, { frequency: 5.5 }), g = new GainNode(off, { gain: 0 });
    v.connect(new GainNode(off, { gain: f * 0.008 })).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.05); g.gain.setValueAtTime(loud, end - 0.08); g.gain.linearRampToValueAtTime(0, end);
    // A rasp shakes the voice at an uneven rate far too fast to be vibrato.
    const shake = new GainNode(off, { gain: 1 });
    if (rasp) { const n = new AudioBufferSourceNode(off, { buffer: noise, loop: true }); n.connect(new BiquadFilterNode(off, { type: 'lowpass', frequency: 120 })).connect(new GainNode(off, { gain: rasp * 9 })).connect(shake.gain); n.start(t); n.stop(end); }
    o.connect(shake);
    for (const [hz, gain] of [[700, 1], [1200, 0.6 + push], [2800, 0.25 + push * 1.5]]) shake.connect(new BiquadFilterNode(off, { type: 'bandpass', frequency: hz, Q: 3 })).connect(new GainNode(off, { gain })).connect(g);
    g.connect(out); o.start(t); v.start(t); o.stop(end); v.stop(end);
  });
  // The guitar on its own first, to bring clean and overdriven to the same loudness.
  const guitar = async (drive, loud) => {
    const o = new OfflineAudioContext(2, rate * each, rate);
    for (const pan of [-1, 1]) {
      const w = new WaveShaperNode(o, { curve: Float32Array.from({ length: 2049 }, (_, i) => drive ? Math.tanh((i / 1024 - 1) * drive) : i / 1024 - 1) });
      w.connect(new BiquadFilterNode(o, { type: 'lowpass', frequency: 5500 })).connect(new StereoPannerNode(o, { pan: pan * 0.8 })).connect(o.destination);
      for (let i = 0; i < each * 2; i++) for (const n of [0, 7, 12, 16]) { const x = new OscillatorNode(o, { type: 'triangle', frequency: 110 * 2 ** ((n + [0, -4, 3, -2][i >> 2 & 3]) / 12), detune: pan * 7 + n }), g = new GainNode(o); g.gain.setValueAtTime(0.3, i / 2); g.gain.exponentialRampToValueAtTime(0.05, i / 2 + 0.45); x.connect(g).connect(w); x.start(i / 2); x.stop(i / 2 + 0.46); }
    }
    const b = await o.startRendering(), size = Math.sqrt(b.getChannelData(0).reduce((a, x) => a + x * x, 0) / b.length);
    for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= loud / size; }
    return b;
  };
  const [clean, dirty] = await Promise.all([guitar(0, 0.22), guitar(40, 0.22)]);
  const play = (buffer, part, gain = 1) => { const n = new AudioBufferSourceNode(off, { buffer }); n.connect(new GainNode(off, { gain })).connect(out); n.start(part * each); };
  const drums = (part, loud) => { for (let i = 0; i < each * 2; i++) {
    const t = part * each + i / 2, k = new OscillatorNode(off, { frequency: 150 }), g = new GainNode(off);
    k.frequency.exponentialRampToValueAtTime(45, t + 0.1); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); k.connect(g).connect(out); k.start(t); k.stop(t + 0.3);
    if (i % 2) { const n = new AudioBufferSourceNode(off, { buffer: noise }), e = new GainNode(off); e.gain.setValueAtTime(loud * 0.6, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.15); n.connect(e).connect(out); n.start(t, 0, 0.2); }
  } };
  const plain = [262, 294, 330, 294];
  sing(0, plain, 0.3, 0); sing(1, [440, 494, 523, 494], 0.3, 0); sing(2, [440, 494, 523, 587], 0.75, 1); sing(3, plain, 0.4, 0); sing(4, plain, 0.3, 0); sing(7, [440, 494, 523, 494], 0.55, 0.6, 1);
  for (const p of [0, 1, 2, 4, 7]) play(clean, p, 0.4);
  for (const p of [0, 1, 2, 4, 5, 6, 7]) drums(p, 0.25);
  drums(3, 0.9); play(dirty, 3, 1.3); play(clean, 5); play(dirty, 6);
  return off.startRendering();
}

/** What Blood makes of each part: the steps it was on, then the average of a few measures over its last 4 s. `more` adds measures of its own. */
export async function heart(wasm = 'vis.wasm', song = null, each = 6, names = HEART, more = null) {
  song ??= await heartSong();
  const blood = (await WebAssembly.instantiateStreaming(fetch(wasm, { cache: 'no-store' }))).instance.exports, [state, spec, fine, side] = [2402 * 4, 1024, 1024, 1024].map(n => blood.blood_alloc(n, 16) >>> 0), off = new OfflineAudioContext(2, song.length, 44100), src = new AudioBufferSourceNode(off, { buffer: song }), an = newAnalyser(off), out = names.map(() => ({ steps: [], sum: {}, n: 0 }));
  new Uint8Array(blood.memory.buffer, state, 2402 * 4).fill(0);
  src.connect(an).connect(off.destination);
  src.start();
  const step = i => {
    const t = i / 60;
    if (t > song.duration - 0.05) return;
    off.suspend(t).then(() => {
      an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
      blood.vis_hear(state, 2402, spec, 1024, 1 / 60);
      an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
      an.side.getByteFrequencyData(new Uint8Array(blood.memory.buffer, side, 1024));
      blood.vis_lead(state, 2402, fine, 1024, side, 1024, 1 / 60);
      const s = new Float32Array(blood.memory.buffer, state, 2402), o = out[Math.floor(t / each)];
      if (o.steps.at(-1) !== s[13]) o.steps.push(s[13]);
      if (t % each > each / 3) {
        o.n++;
        const x = { power: s[43], voice: s[25], shift: s[26], strain: s[27], rich: s[20], full: s[36], ...more?.(s, new Uint8Array(blood.memory.buffer, spec, 1024), new Uint8Array(blood.memory.buffer, fine, 1024), new Uint8Array(blood.memory.buffer, side, 1024)) };
        for (const [k, v] of Object.entries(x)) o.sum[k] = (o.sum[k] ?? 0) + v;
      }
      step(i + 1);
      off.resume();
    });
  };
  step(1);
  await off.startRendering();
  return Object.fromEntries(out.map((o, i) => [names[i], 'step ' + o.steps.join('>') + '  ' + Object.entries(o.sum).map(([k, v]) => k + ' ' + (v / o.n).toFixed(2)).join('  ')]));
}

/** How hard made-up songs drive: plucked, then the soft and hard test tracks, then dense rock. Each has to be above the one before, and the volume must not matter. */
export async function drives() {
  const { driveOf } = await import('./mild.js'), N = 16000 * 20, plucked = new Float32Array(N);
  for (let i = 0; i < N; i++) { const t = i / 16000, n = Math.floor(t * 3), f = [220, 262, 330, 392][n % 4]; for (let k = 1; k < 6; k++) plucked[i] += Math.sin(2 * Math.PI * f * k * t) * Math.exp(-(t * 3 - n) * 1.5) * 0.15 / k; }
  const mono = async b => { const off = new OfflineAudioContext(1, Math.floor(b.duration * 16000), 16000), src = new AudioBufferSourceNode(off, { buffer: b }); src.connect(off.destination); src.start(); return (await off.startRendering()).getChannelData(0); };
  const all = { plucked, machine: await mono(await tracks(['machine'], 20)), blade: await mono(await tracks(['blade'], 20)), rock: await mono((await denseSong(1, 20)).song) };
  const at = Object.fromEntries(Object.entries(all).map(([k, x]) => [k, [driveOf(x), driveOf(x.map(v => v * 0.2))]]));
  return { ...at, ok: at.plucked[0] < 0.3 && at.plucked[0] < at.machine[0] && at.machine[0] < at.blade[0] && at.blade[0] < at.rock[0] && Object.values(at).every(([a, b]) => Math.abs(a - b) < 0.05) };
}

/** Which bodies made-up songs get. Every step has some, each song gets mostly its own kind, what was just on waits, and a kind picked in the menu is the only one. */
export async function casts() {
  const { BODIES, cast, KINDS } = await import('./shapes.js'), steps = [1, 2, 3, 4, 5, 6, 7], of = k => ({ soft: 0.2, guitar: 0.2, dance: 0.2, [k]: 0.9 }), has = (i, k) => BODIES[i].kinds.includes(k);
  const first = Object.fromEntries(['soft', 'guitar', 'dance'].map(k => [k, steps.map(step => cast({ step, like: of(k), lately: [] }))]));
  const fits = Object.entries(first).every(([k, all]) => all.every((got, n) => got.length && new Set(got).size === got.length && (has(got[0], k) || !BODIES.some(b => b.kinds.includes(k) && b.steps[0] <= n + 1 && b.steps[1] >= n + 1))));
  const was = first.guitar[3], waits = cast({ step: 4, like: of('guitar'), lately: was.map(i => BODIES[i].name) })[0] !== was[0];
  const picked = KINDS.every(k => steps.every(step => { const got = cast({ step, like: of('dance'), theme: k, lately: [] }); return got.length > 1 && got.every(i => has(i, k)); }));
  const quiet = [1, 2, 3].every(step => { const got = cast({ step, like: of('soft'), mild: true, lately: [] }); return got.length > 1 && got.every(i => has(i, 'soft') || has(i, 'voice')); });
  const known = BODIES.length === 35 && BODIES.every(b => b.kinds.every(k => KINDS.includes(k)));
  return { first: Object.fromEntries(Object.entries(first).map(([k, all]) => [k, all.map(got => got.map(i => BODIES[i].name).join(' '))])), fits, waits, picked, quiet, known, ok: fits && waits && picked && quiet && known };
}

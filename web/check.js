// Plays the demo song through Blood faster than real time and compares what it heard with the drums
// that are really there. In the page's console: (await import('./check.js')).check()
import { demoSong, denseSong, newAnalyser, tracks, TRACKS } from './sound.js';

export async function check() {
  const song = await demoSong(), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm'))).instance.exports;
  const state = blood.blood_alloc(2352 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
  new Uint8Array(blood.memory.buffer, state, 2352 * 4).fill(0);
  const off = new OfflineAudioContext(1, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off);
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
      blood.vis_hear(state, 2352, spec, 1024, dt);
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
    const state = blood.blood_alloc(2352 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0;
    new Uint8Array(blood.memory.buffer, state, 2352 * 4).fill(0);
    const off = new OfflineAudioContext(1, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off), dt = 1 / 60;
    src.buffer = song;
    src.connect(an).connect(off.destination);
    src.start();
    const sum = new Float32Array(12), count = { NOTE: 0, CHORD: 0, GAP: 0, BEAT: 0, HAT: 0 };
    const fine = blood.blood_alloc(1024, 16) >>> 0;
    let bpm = 0, tierSeen = 0, powerSeen = 0, leadSeen = 0;
    let n = 0;
    const step = i => {
      if (i * dt > 12) return;
      off.suspend(i * dt).then(() => {
        an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
        blood.vis_hear(state, 2352, spec, 1024, dt);
        an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
        blood.vis_lead(state, 2352, fine, 1024, dt);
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
/** `sung`: words to pretend were heard, as [second sung, second known, word]. */
export async function film(names, each = 14, from = 4, sung = []) {
  // 'dense': the squashed rock mix.
  // No names: the song with a build-up and a drop.
  const words = await import('./words.js'), { step, takeOver, clock } = await import('./form.js'), canvas = document.getElementById('c'), song = names === 'dense' ? (await denseSong(1, each)).song : names ? await tracks(names, each) : await demoSong();
  const off = new OfflineAudioContext(1, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off), dt = 1 / 60;
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d'), end = song.duration - 0.1, gl = canvas.getContext('webgl2'), ms = [], seen = [], change = [], small = new OffscreenCanvas(96, 54).getContext('2d', { willReadFrequently: true });
  let old;
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  src.buffer = song;
  src.connect(an).connect(off.destination);
  src.start();
  takeOver(true);
  let shot = 0;
  const next = i => {
    if (i * dt > end) return;
    off.suspend(i * dt).then(() => {
      const t = performance.now();
      for (const [at, known, word] of sung) { if (Math.abs(i * dt - at) < dt / 2) words.hear({ heard: [['あ', 1e6 + i, 0.4]], from: 0, to: 1e6 + i, ago: 0 }, clock()); if (Math.abs(i * dt - known) < dt / 2) words.say(word, clock() - known + at, clock()); }
      step(dt, an);
      // Reading a pixel back waits for the graphics card, so the time covers all the work.
      if (i % 20 === 0) { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
      ms.push(performance.now() - t);
      // How much the picture changes every 1/30 s, to compare with a reference clip measured the same way.
      if (i % 2 === 0 && i * dt > end / 2 && change.length < 90) {
        small.drawImage(canvas, 0, 0, 96, 54);
        const d = small.getImageData(0, 0, 96, 54).data;
        if (old) change.push(Math.round(d.reduce((a, v, k) => a + (k % 4 < 3 ? Math.abs(v - old[k]) : 0), 0) / (96 * 54 * 3)));
        old = d;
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
  takeOver(false);
  document.getElementById('sheet')?.remove();
  sheet.id = 'sheet';
  sheet.style.cssText = 'position:fixed;inset:0;width:100%;z-index:9';
  document.body.append(sheet);
  return { frames: ms.length, msPerFrame: +(total / ms.length).toFixed(1), seen: seen.join(' '), change: change.join(' ') };
}

/** The dense mix, loud and quiet: how many of each thing Blood finds, and how many it makes up. */
export async function dense(volumes = [1, 0.25, 0.05]) {
  return Object.fromEntries(await Promise.all(volumes.map(async volume => {
    const { song, want } = await denseSong(volume), blood = (await WebAssembly.instantiateStreaming(fetch('vis.wasm', { cache: 'no-store' }))).instance.exports;
    const state = blood.blood_alloc(2352 * 4, 16) >>> 0, spec = blood.blood_alloc(1024, 16) >>> 0, dt = 1 / 60;
    new Uint8Array(blood.memory.buffer, state, 2352 * 4).fill(0);
    const off = new OfflineAudioContext(1, song.length, 44100), src = off.createBufferSource(), an = newAnalyser(off);
    src.buffer = song;
    src.connect(an).connect(off.destination);
    src.start();
    const got = { kick: [], snare: [], hat: [], bass: [], strum: [], any: [], note: [], chord: [], riff: [] }, slots = { kick: 0, snare: 1, hat: 2, note: 48, chord: 50, riff: 21 };
    want.riff = [...want.strum, ...want.chord].sort((a, b) => a - b);
    let bpm, form, on = 0, astray = 0, strong = 0;
    const fine = blood.blood_alloc(1024, 16) >>> 0;
    const step = i => {
      if (i * dt > song.duration - 0.1) return;
      off.suspend(i * dt).then(() => {
        an.getByteFrequencyData(new Uint8Array(blood.memory.buffer, spec, 1024));
        blood.vis_hear(state, 2352, spec, 1024, dt);
        an.fine.getByteFrequencyData(new Uint8Array(blood.memory.buffer, fine, 1024));
        blood.vis_lead(state, 2352, fine, 1024, dt);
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

/** Only whole, sure words may be shown, and a word has to break into few enough strokes that still look like it. */
export async function lyrics() {
  const { wordsIn, strokes } = await import('./words.js'), as = (t, sure = 0.9) => [...t].map((c, i) => [c, 1 + i * 0.2, sure]);
  const found = (heard, from = 0, to = 9) => wordsIn(heard, from, to).map(w => w.word).join(' ');
  const tests = { whole: found(as('少女が笑う')).startsWith('少女'), unsure: found(as('少女', 0.3)) === '', small: found(as('ずっと')) === '', cutAtEnd: found(as('少女'), 0, 1.3) === '', cutAtStart: found(as('少女'), 0.9) === '', empty: found([]) === '' };
  const parts = strokes('少女');
  tests.strokes = parts.length > 10 && parts.length < 160 && parts.every(([x, y, w, h]) => w > 0 && h > 0 && Math.abs(x) <= 1 && Math.abs(y) <= 0.5);
  return tests;
}

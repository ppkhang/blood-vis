// Where the sound comes from. Everything ends up in one analyser that form.js reads.
import { tags, keep, swap } from './lyrics/lines.js';
import { driveOf, traits } from './mild.js';
import { kindsOf } from './shapes.js';
import { lookUp } from './lyrics/look.js';
import { takeApart } from './parts.js';
import { videoIn, search, player } from './tube.js';
const $ = id => document.getElementById(id);
let ctx, source, stream;
export let analyser = null;

/** The ear. `fine` is a second one with four times the detail and four times the delay, for following the singer. `side` hears only what differs between left and right. */
export const newAnalyser = on => {
  const ears = [2048, 8192].map(fftSize => new AnalyserNode(on, { fftSize, smoothingTimeConstant: 0, minDecibels: -85, maxDecibels: -15 }));
  // Averaged over about a quarter second: two guitars beat against each other, so for a moment they can look centred.
  const side = new AnalyserNode(on, { fftSize: 8192, smoothingTimeConstant: 0.93, minDecibels: -85, maxDecibels: -15 });
  // Mono must come out as two equal sides, or it would count as "left only".
  const both = new GainNode(on, { channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers' }), split = new ChannelSplitterNode(on, { numberOfOutputs: 2 });
  // Hangs off `fine`, which stop() never unplugs.
  ears[0].connect(ears[1]).connect(both).connect(split);
  [0.5, -0.5].forEach((gain, i) => { const g = new GainNode(on, { gain }); split.connect(g, i); g.connect(side); });
  return Object.assign(ears[0], { fine: ears[1], side });
};

async function open() {
  if (!ctx) {
    ctx = new AudioContext();
    analyser = newAnalyser(ctx);
  }
  await ctx.resume();
}

export function stop() {
  $('audio').pause();
  $('audio').hidden = true;
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  if (source && source !== fileNode) source.stop?.();
  source?.disconnect();
  source = null;
  analyser?.disconnect();
  $('stop').hidden = true;
  $('note').textContent = '';
  worker?.postMessage({ forget: true });
  ready?.();
  document.body.classList.remove('reading');
  splitting?.abort();
  song = tube = sound = parts = null;
  holds = Promise.resolve([]);
  setDrive(1);
  tap?.disconnect();
  tap = null;
  $('tube').hidden = true;
  $('tube').replaceChildren();
  shown = latest = [];
  onPlan?.([]);
}

/** `heard` is false for a mic or the PC's own sound, which would echo if played back. */
function use(node, heard) {
  source = node;
  node.connect(analyser);
  // stop() unplugs everything the analyser feeds, so it is all plugged back in here.
  analyser.connect(analyser.fine);
  if (heard) analyser.connect(ctx.destination);
  $('stop').hidden = false;
}

let fileNode, url, song = null, sound = null;
/** How hard the song playing drives, 0 to 1, and whether it is so mild that it gets the quiet look. Only known for files, which can be judged as a whole before they play. Anything else counts as 1. */
export let drive = 1, mild = false;
/** What kind of song the file is (shapes.js), or null: then form.js goes by what it hears. */
export let kinds = null;
/** The drums and the singer of the file that plays, each heard alone beforehand, or null: then form.js goes by the whole mix. */
export let parts = null;
export const setParts = p => { parts = p; };
/** The sounds the singer of this file holds, once it was split. None if that cannot be done or was stopped. */
let holds = Promise.resolve([]);
let splitting;
export const setDrive = (d, k = null) => { drive = d; mild = d < 0.3; kinds = k; };
/** The whole file as one channel at 16 kHz, which is what the lyrics model wants. Read once and kept while it plays. */
function samples(file) {
  if (sound?.file !== file) sound = { file, x: (async () => {
    // shortcut: the whole song is held in memory, so nothing over 20 minutes. Cut it into parts if long mixes need this.
    const audio = $('audio');
    if (!audio.duration && !audio.error) await new Promise(r => { audio.addEventListener('loadedmetadata', r, { once: true }); audio.addEventListener('error', r, { once: true }); });
    if (audio.duration > 1200) return null;
    const all = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await file.arrayBuffer()), x = all.getChannelData(0).slice();
    if (all.numberOfChannels > 1) all.getChannelData(1).forEach((v, i) => { x[i] = (x[i] + v) / 2; });
    return x;
  })() };
  return sound.x;
}
async function playFile(file) {
  await open();
  stop();
  if (url) URL.revokeObjectURL(url);
  const audio = $('audio');
  audio.src = url = URL.createObjectURL(file);
  audio.hidden = false;
  // An audio element can be wired up only once, so its node is kept.
  use(fileNode ??= ctx.createMediaElementSource(audio), true);
  song = file;
  // With lyrics on it starts when all of it was read, so they are right from the first word. The play button starts it sooner.
  // The bar with the progress stays up meanwhile.
  document.body.classList.add('reading');
  // A file that cannot be judged gets the usual look, and the player says what is wrong with it.
  const x = await samples(file).catch(() => null);
  if (song !== file) return;
  const all = x && traits(x);
  setDrive(x ? driveOf(x, all) : 1, x && kindsOf(x, all));
  const end = splitting = new AbortController(), note = $('note');
  // Long files are not even decoded for this: an hour would take gigabytes.
  const much = audio.duration > 600;
  if (!audio.paused || much) end.abort();
  // What the lyrics had to say comes back when this is done.
  let said = '';
  const ours = () => note.textContent.startsWith('Splitting'), tell = text => { if (song !== file || end.signal.aborted) return; if (!ours()) said = note.textContent; note.textContent = text; };
  // Once the song plays the picture needs the graphics chip, so pressing play early ends this and the mix has to do.
  tell('Splitting voice and drums... Press play to start now.');
  const apart = (much ? Promise.resolve(null) : takeApart(file, end.signal, read => tell(`Splitting voice and drums... ${Math.round(read * 100)}%. Press play to start now.`)))
    .catch(e => { console.warn('Could not split the song:', e); return null; }).then(p => { if (song !== file || splitting !== end) return; if (ours()) note.textContent = said; parts = p; });
  holds = apart.then(() => song === file && parts?.holds || []);
  await Promise.all([readAhead(), apart]);
  if (song === file) document.body.classList.remove('reading');
  if (song !== file || !audio.paused || audio.currentTime) return;
  // Some browsers no longer let a page start sound by itself after a wait.
  await audio.play().catch(e => { if (song !== file) return; if (e.name !== 'NotAllowedError') throw e; $('note').textContent = 'Ready. Press play.'; });
}

async function capture(ask) {
  await open();
  const got = await ask();
  stop();
  listen(got);
  readAhead();
}
function listen(got) {
  stream = got;
  if (!stream.getAudioTracks().length) {
    stop();
    throw new Error('No sound was shared. Try again and turn on "Also share audio".');
  }
  stream.getAudioTracks()[0].onended = stop;
  use(ctx.createMediaStreamSource(stream), false);
}

let tube = null, tap = null, slow;
/** Plays a video. The page may only hear it by listening to its own tab, which the browser asks about once. */
async function playTube(id) {
  if (!('credentialless' in HTMLIFrameElement.prototype)) throw new Error('YouTube works here in Chrome, Edge or Brave only.');
  await open();
  // The next song needs no new question.
  const kept = tube && stream?.getAudioTracks()[0]?.readyState === 'live' ? stream : null;
  const got = kept ?? await navigator.mediaDevices.getDisplayMedia({ video: TINY, audio: RAW, preferCurrentTab: true, selfBrowserSurface: 'include' });
  if (kept) stream = null;
  stop();
  listen(got);
  $('tube').hidden = false;
  const mine = tube = { clock: () => 0 };
  $('note').textContent = 'YouTube: loading...';
  let p;
  try { p = await player(id, $('tube'), m => { if (mine === tube) $('note').textContent = m; }); } catch (e) { if (mine !== tube) return; throw e; }
  if (mine !== tube) return;
  $('note').textContent = '';
  mine.clock = () => p.getCurrentTime() || 0;
  mine.plays = () => p.getPlayerState() === 1;
  // How long it is and what it is called are only known once it plays.
  while (mine === tube && !(mine.plays() && p.getDuration() > 0)) await new Promise(r => setTimeout(r, 200));
  if (mine !== tube) return;
  const { title, author } = p.getVideoData();
  Object.assign(mine, { long: p.getDuration(), name: `${title} - ${author}` });
  await readAhead();
}
/** Sends what the tab plays to the lyrics ear, in the 16 kHz the model wants and with the second of the song it belongs to. */
async function listenAlong(mine) {
  // shortcut: at normal speed only, and an advert before the song counts as part of it. Skip those if they turn out to matter.
  slow ??= new AudioContext({ sampleRate: 16000 });
  const code = `registerProcessor('tap', class extends AudioWorkletProcessor { constructor() { super(); this.x = []; } process([i]) { if (i[0]) { this.x.push(i[0].slice()); if (this.x.length === 25) { const x = new Float32Array(3200); this.x.forEach((b, k) => x.set(b, k * 128)); this.port.postMessage([currentTime + 128 / sampleRate, x], [x.buffer]); this.x = []; } } return true; } })`;
  slow.tapped ??= slow.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  await Promise.all([slow.tapped, slow.resume()]);
  if (mine !== tube || !stream) return;
  tap?.disconnect();
  const ear = tap = new AudioWorkletNode(slow, 'tap', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }), from = slow.createMediaStreamSource(stream);
  from.connect(ear);
  ear.disconnect = () => { from.disconnect(); ear.port.onmessage = null; };
  let off = null;
  ear.port.onmessage = ({ data: [at, x] }) => {
    if (mine !== tube || !mine.plays()) { off = null; return; }
    // Messages come late by chance but never early, so the smallest difference between the two clocks is the true one. A big change is a jump in the song.
    const now = mine.clock() - at;
    off = off === null || Math.abs(now - off) > 0.4 ? now : Math.min(off, now);
    worker?.postMessage({ hear: x, from: at + off - x.length / 16000 }, [x.buffer]);
  };
}

/** What to tell about the lyrics. Whenever there are none it starts with "No", and says why. `live`: from YouTube, heard as it plays. */
export function news({ sheet, guess, from, deaf, done, read, plan, online, tried, words, nth }, live) {
  const part = live || done ? '' : ` ${Math.round(read * 100)}% read.`;
  if (nth) return `Lyrics: from ${from}, matched. The singing is hard to hear, so this is read ${nth} of 3, ${Math.round(read * 100)}% done.`;
  if (sheet) return `Lyrics: from ${from}, matched.${part}`;
  if (guess) return `Lyrics: from ${from}, checking them against the singing...`;
  if (!online) return `Lyrics: looking them up...${part}`;
  const why = !online.found ? online.down ? 'No lyrics: a lyrics site did not answer. Try again later.' : 'No lyrics found online for this song.'
    : !tried ? 'No timed lyrics found, and YouTube needs those. Playing the song as a file may work.'
    : (live && !deaf ? words > 100 : done) ? 'No matching lyrics: the ones online are not what is sung here.' : '';
  if (!why) return live ? 'Lyrics: found some, waiting for the singing to match...' : `Lyrics: found some, comparing them.${part}`;
  if (deaf) return `${why} The speech model is not installed either.`;
  return why + (done && !plan.length ? ' No Japanese singing heard either.' : ` Showing what I hear${live ? ', a bit late' : ''}.`) + part;
}
/** Ends the wait for a file to be read. */
let ready;
/** `latest` is the best plan so far, `shown` the same but for a line that was on screen when it came. */
let worker, onPlan, say = () => {}, shown = [], latest = [];
/** Where the song is right now, in seconds, or null when that is not known. */
export const songTime = () => song ? $('audio').currentTime : tube ? tube.clock() : null;
/** What the file or video that plays is called. */
export const songName = () => song?.name ?? tube?.name ?? '';
/** Turns lyrics on or off. `take` gets the words to show, `tell` gets news about it. */
export function lyrics(on, take, tell) {
  onPlan = on ? take : null;
  say = tell;
  if (on) { ear(); return readAhead(); }
  worker?.terminate();
  worker = null;
  ready?.();
  say('');
}
function ear() {
  if (worker) return;
  const made = worker = new Worker(new URL('./lyrics/listen.js', import.meta.url), { type: 'module' });
  made.onmessage = ({ data }) => {
    if (made !== worker || !(song || tube)) return;
    if (data.done || data.error) ready?.();
    if (data.error) return say(`Lyrics stopped: ${data.error}`);
    latest = data.plan;
    shown = tube ? keep(shown, latest, tube.clock()) : $('audio').paused ? latest : swap(shown, latest, songTime());
    onPlan?.(shown);
    const waits = song && !data.done && $('audio').paused && !$('audio').currentTime;
    say(news(data, !!tube) + (waits ? ' The song starts when it is all read. Press play to start now.' : ''));
  };
  made.onerror = e => { if (made === worker) { ready?.(); say(`Lyrics could not start: ${e.message ?? 'the page could not load the reader'}`, true); } };
  made.postMessage({ warm: true });
}
/** Looks the song up and hands what it finds to the lyrics ear, unless that has moved on to another song by then. */
async function seek(name, tag, timed) {
  const to = worker, of = song ?? tube, sheets = await lookUp(name, tag, timed).catch(() => ({ found: [], down: 1 }));
  if (to === worker && of === (song ?? tube)) to.postMessage({ sheets });
}
/** Hands the whole file to the lyrics ear, and is done once all of it was read. YouTube cannot be read ahead, so there the ear listens along. */
async function readAhead() {
  if (!onPlan) return;
  if (tube?.long) {
    if (tube.long > 1200) return say('Lyrics: this video is over 20 minutes, too long to follow.');
    say('Lyrics: looking them up...');
    ear();
    worker.postMessage({ live: tube.long });
    seek(tube.name, undefined, true);
    return listenAlong(tube);
  }
  if (tube) return;
  if (!song) return say(source ? 'Lyrics only work with a song file or YouTube.' : 'Lyrics on: play a song file or something from YouTube.');
  const mine = song;
  try {
    say('Lyrics: reading the song...');
    const tag = tags(new Uint8Array(await mine.slice(0, 1 << 20).arrayBuffer()));
    const x = await samples(mine);
    if (!x) return say('Lyrics: this file is over 20 minutes, too long to read.');
    if (mine !== song || !onPlan) return;
    ear();
    const first = new Promise(r => { ready = r; });
    worker.postMessage({ song: x, at: $('audio').currentTime, playing: !$('audio').paused });
    const to = worker;
    holds.then(h => { if (to === worker && mine === song) to.postMessage({ holds: h }); });
    seek(mine.name, tag, false);
    await first;
  } catch (e) { if (mine === song) say(`Lyrics could not read this file: ${e.message}`); }
}
$('audio').addEventListener('play', () => { document.body.classList.remove('reading'); if (song && !parts && splitting) splitting.abort(); if (song) worker?.postMessage({ at: $('audio').currentTime, playing: true }); });
// After a jump nobody is reading anything, so lines that were left as they were get their right times too.
$('audio').addEventListener('seeked', () => { if (song && onPlan) onPlan(shown = latest); });
$('audio').addEventListener('timeupdate', () => { if (song) worker?.postMessage({ at: $('audio').currentTime, playing: !$('audio').paused }); });
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 };

/** A made-up song whose drums check.js knows exactly: quiet, verse, build, loud. */
export async function demoSong() {
  const beat = 60 / 150, off = new OfflineAudioContext(1, 44100 * beat * 90, 44100);
  const noise = off.createBuffer(1, 44100, 44100), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const env = (t, v, d) => { const g = off.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); g.connect(off.destination); return g; };
  const tone = (t, type, f, v, d, f2) => { const o = off.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.4); o.connect(env(t, v, d)); o.start(t); o.stop(t + d); };
  const hiss = (t, f, v, d) => { const n = off.createBufferSource(), b = off.createBiquadFilter(); n.buffer = noise; b.type = 'highpass'; b.frequency.value = f; n.connect(b).connect(env(t, v, d)); n.start(t, Math.random() * 0.5, d); };
  const root = [55, 43.65, 65.41, 49], tune = [0, 3, 7, 10, 12, 10, 7, 3];
  for (let i = 0; i < 90; i++) {
    const t = i * beat, r = root[(i >> 2) % 4], part = i < 16 ? 0 : i < 40 ? 1 : i < 48 ? 2 : i < 84 ? 3 : 0;
    const note = r * 4 * 2 ** (tune[(i * 3) % 8] / 12);
    tone(t, 'triangle', note, 0.05, 0.5);
    if (part === 1 || part === 3) {
      if (part === 3 || i % 2 === 0) tone(t, 'sine', 170, 0.6, 0.28, 45);
      if (i % 2) { hiss(t, 1500, 0.3, 0.16); tone(t, 'triangle', 190, 0.25, 0.12); }
      hiss(t + beat / 2, 7000, 0.1, 0.05);
    }
    if (part === 2) for (let k = 0; k < (i < 44 ? 2 : 4); k++) hiss(t + k * beat / (i < 44 ? 2 : 4), 1500, 0.05 + (i - 40) * 0.025, 0.09);
    if (part === 3) for (let k = 0; k < 4; k++) {
      tone(t + k * beat / 4, 'sawtooth', r * (k === 3 ? 2 : 1), 0.16, beat / 4);
      if (k % 2 === 0) tone(t + k * beat / 4, 'square', note * (k ? 1.5 : 2), 0.07, 0.18);
    }
  }
  return off.startRendering();
}

/** Four made-up tracks as unlike each other as possible, in the order of Blood's four forms. */
export const TRACKS = ['light', 'flower', 'machine', 'blade'];
export async function tracks(names = TRACKS, each = 14) {
  const off = new OfflineAudioContext(1, 44100 * each * names.length, 44100);
  const noise = off.createBuffer(1, 44100, 44100), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const fuzz = off.createWaveShaper();
  fuzz.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 14) * 0.3);
  fuzz.connect(off.destination);
  const env = (t, v, d, rise, to) => { const g = off.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(to ?? off.destination); return g; };
  const tone = (t, type, f, v, d, { rise = 0.003, slide, wobble, to } = {}) => {
    const o = off.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + 0.1);
    if (wobble) for (let k = 0.3; k < d; k += 0.05) o.frequency.linearRampToValueAtTime(f * (1 + 0.012 * Math.sin(k * 34)), t + k);
    o.connect(env(t, v, d, rise, to)); o.start(t); o.stop(t + d);
  };
  const hiss = (t, f, v, d) => { const n = off.createBufferSource(), b = off.createBiquadFilter(); n.buffer = noise; b.type = 'highpass'; b.frequency.value = f; n.connect(b).connect(env(t, v, d, 0.002)); n.start(t, Math.random() * 0.5, d); };
  const note = n => 110 * 2 ** (n / 12);
  const play = {
    light(a) { for (let t = 0; t < each - 4; t += 3.5) { tone(a + t, 'sine', note(-12), 0.03, 4, { rise: 1.5 }); tone(a + t + 1, 'sine', note([24, 31, 27][t % 3 | 0]), 0.012, 3); } },
    flower(a) {
      const b = 0.7, tune = [12, 15, 19, 22, 19, 17, 15, 10];
      for (let i = 0; i * b < each - 1.5; i++) {
        if (i % 2 === 0) tone(a + i * b, 'triangle', note(tune[(i / 2) % 8] + 12), 0.16, b * 2.1, { rise: 0.12, wobble: true });
        if (i % 4 === 0) for (const n of [0, 7, 15]) tone(a + i * b, 'triangle', note(n - (i % 8 ? 4 : 0)), 0.08, b * 4.2, { rise: 0.5 });
        if (i % 4 === 0) tone(a + i * b, 'sine', 90, 0.25, 0.3, { slide: 45 });
      }
    },
    machine(a) {
      const b = 60 / 140, seq = [0, 12, 7, 12, 3, 15, 10, 12];
      for (let i = 0; i * b / 4 < each - 0.5; i++) {
        const t = a + i * b / 4;
        if (i % 4 === 0) tone(t, 'sine', 170, 0.6, 0.2, { slide: 45 });
        if (i % 4 === 2) hiss(t, 8000, 0.16, 0.04);
        if (i % 8 === 4) hiss(t, 1800, 0.22, 0.09);
        tone(t, 'square', note(seq[i % 8] + 12), 0.05, 0.07);
      }
    },
    blade(a) {
      const b = 60 / 180, riff = [0, 0, 3, 0, 5, 0, 6, 5];
      for (let i = 0; i * b / 2 < each - 0.4; i++) {
        const t = a + i * b / 2, n = riff[(i >> 1) % 8] - 12;
        for (const k of [0, 7, 12]) tone(t, 'sawtooth', note(n + k), 0.3, b / 2, { to: fuzz });
        if (i % 4 !== 2) tone(t, 'sine', 180, 0.6, 0.15, { slide: 50 });
        if (i % 4 === 2) hiss(t, 1200, 0.45, 0.16);
        if (i % 2 === 0) hiss(t, 5000, 0.14, 0.12);
      }
    },
  };
  names.forEach((n, i) => play[n](i * each));
  return off.startRendering();
}

/** A dense, squashed rock mix like a real master, and when every hit in it lands. `volume` is 0 to 1. */
export async function denseSong(volume = 1, length = 20) {
  const off = new OfflineAudioContext(1, 44100 * length, 44100), noise = off.createBuffer(1, 44100, 44100), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const shape = (drive, gain) => { const w = off.createWaveShaper(); w.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * drive) * gain); return w; };
  const squash = new DynamicsCompressorNode(off, { threshold: -24, ratio: 8, attack: 0.003, release: 0.12 }), clip = shape(3, 0.95), out = new GainNode(off, { gain: volume });
  squash.connect(clip).connect(out).connect(off.destination);
  const guitars = shape(12, 0.22);
  guitars.connect(squash);
  const env = (t, v, d, rise = 0.002, to = squash) => { const g = off.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + rise); g.gain.exponentialRampToValueAtTime(v * 0.6, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(to); return g; };
  const tone = (t, type, f, v, d, { rise, slide, to } = {}) => { const o = off.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + 0.08); o.connect(env(t, v, d, rise, to)); o.start(t); o.stop(t + d); };
  const hiss = (t, f, v, d) => { const n = off.createBufferSource(), b = off.createBiquadFilter(); n.buffer = noise; b.type = 'highpass'; b.frequency.value = f; n.connect(b).connect(env(t, v, d)); n.start(t, Math.random() * 0.5, d); };
  const hz = n => 110 * 2 ** (n / 12), b = 60 / 150, want = { kick: [], snare: [], hat: [], bass: [], strum: [], note: [], chord: [], line: [] };
  const roots = [-3, 1, -5, -1], sung = [12, 15, 17, 15, 19, 17, 15, 10, 12, 19, 22, 20];
  for (let i = 0; i * b / 2 < length - 0.5; i++) {
    const t = i * b / 2, root = roots[(i >> 4) % 4];
    if (i % 16 === 0) { want.chord.push(t); for (const k of [0, 7, 12, 19]) tone(t, 'sawtooth', hz(root + k), 0.3, b * 8, { to: guitars }); }
    tone(t, 'sawtooth', hz(root - 12), 0.3, b / 2 * 0.6);
    // A guitar stab between the drums.
    if (i % 8 === 5) { want.strum.push(t); for (const k of [12, 19, 24]) tone(t, 'sawtooth', hz(root + k), 0.35, b / 2); }
    if (![0, 3, 4, 6].includes(i % 8)) want.bass.push(t);
    else { want.kick.push(t); tone(t, 'sine', 160, 0.9, 0.16, { slide: 48 }); hiss(t, 3000, 0.05, 0.01); }
    if (i % 4 === 2) { want.snare.push(t); hiss(t, 1300, 0.5, 0.15); tone(t, 'triangle', 200, 0.4, 0.1); }
    want.hat.push(t);
    hiss(t, 7500, 0.16, 0.05);
    if (i % 3 === 0) { want.note.push(t); want.line.push([t, hz(sung[(i / 3) % 12] + 12)]); tone(t, 'sawtooth', hz(sung[(i / 3) % 12] + 12), 0.2, b * 1.4, { rise: 0.02 }); tone(t, 'sine', hz(sung[(i / 3) % 12] + 12), 0.25, b * 1.4, { rise: 0.02 }); }
  }
  return { song: await off.startRendering(), want };
}

/** A sung line in the middle, wide guitars at the sides and drums. `line`: [from, to, pitch in Hz, pitch it slides to, how hard it is pushed]. `singing` off leaves only the band, `drums` off takes the drums out. */
export async function sungSong(singing = true, guitars = 0.5, drums = true) {
  const line = [[2, 3, 262], [3, 4, 330], [4, 5, 392, 440], [5, 8, 523], [10, 11, 392], [11, 12, 330, 294], [12, 14, 220], [14, 16, 440, 440, 1], [16, 17.5, 587, 587, 1]], off = new OfflineAudioContext(2, 44100 * 20, 44100), out = new DynamicsCompressorNode(off, { threshold: -18, ratio: 6 }), noise = off.createBuffer(1, 44100, 44100), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  out.connect(off.destination);
  for (const [from, to, f, slide = f, push = 0] of singing ? line : []) {
    // A buzz through three mouth resonances, with vibrato.
    const o = new OscillatorNode(off, { type: 'sawtooth', frequency: f }), v = new OscillatorNode(off, { frequency: 5.5 }), depth = new GainNode(off, { gain: f * 0.008 }), g = new GainNode(off, { gain: 0 });
    o.frequency.setValueAtTime(f, from + 0.3); o.frequency.linearRampToValueAtTime(slide, to - 0.2);
    v.connect(depth).connect(o.frequency);
    g.gain.setValueAtTime(0, from); g.gain.linearRampToValueAtTime(0.5, from + 0.04); g.gain.setValueAtTime(0.5, to - 0.08); g.gain.linearRampToValueAtTime(0, to - 0.02);
    for (const [hz, gain] of [[700, 1], [1200, 0.6 + push], [2800, 0.25 + push * 1.5]]) { const b = new BiquadFilterNode(off, { type: 'bandpass', frequency: hz, Q: 3 }); o.connect(b).connect(new GainNode(off, { gain })).connect(g); }
    g.connect(out); o.start(from); v.start(from); o.stop(to); v.stop(to);
    // An S before every other note, and the mouth closing twice a second, as words do.
    if (from % 2 === 0) { const n = new AudioBufferSourceNode(off, { buffer: noise }), b = new BiquadFilterNode(off, { type: 'bandpass', frequency: 6000, Q: 1 }), e = new GainNode(off, { gain: 0 }); e.gain.setValueAtTime(0.15, from - 0.1); e.gain.linearRampToValueAtTime(0, from + 0.02); n.connect(b).connect(e).connect(out); n.start(from - 0.1, 0, 0.13); }
    for (let t = from + 0.45; t < to - 0.4; t += 0.45) { g.gain.setValueAtTime(0.5, t); g.gain.linearRampToValueAtTime(0.08, t + 0.04); g.gain.linearRampToValueAtTime(0.5, t + 0.09); }
  }
  for (const pan of [-1, 1]) {
    const p = new StereoPannerNode(off, { pan }), w = new WaveShaperNode(off, { curve: Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 8) * 0.4) });
    w.connect(new GainNode(off, { gain: guitars })).connect(p).connect(out);
    for (let i = 0; i < 40; i++) for (const n of [0, 7, 12, 19]) { const o = new OscillatorNode(off, { type: 'sawtooth', frequency: 110 * 2 ** ((n + [0, -4, 3, -2][(i >> 3) % 4]) / 12), detune: pan * 7 }), g = new GainNode(off, { gain: 0.25 }); o.connect(g).connect(w); o.start(i / 2 + (pan + 1) * 0.004); o.stop(i / 2 + 0.45); }
  }
  for (let i = 0; drums && i < 40; i++) {
    const k = new OscillatorNode(off, { frequency: 150 }), g = new GainNode(off), t = i / 2;
    if (i % 2) { const n = new AudioBufferSourceNode(off, { buffer: noise }); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); n.connect(g).connect(out); n.start(t, 0, 0.16); } else { k.frequency.exponentialRampToValueAtTime(48, t + 0.08); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); k.connect(g).connect(out); k.start(t); k.stop(t + 0.2); }
  }
  return { song: await off.startRendering(), line };
}

async function demo() {
  await open();
  const song = await tracks(['light', 'flower', 'blade', 'machine'], 14);
  stop();
  const loop = ctx.createBufferSource();
  loop.buffer = song;
  loop.loop = true;
  use(loop, true);
  readAhead();
  loop.start();
}

const guard = fn => async (...a) => {
  try { await fn(...a); } catch (e) {
    $('note').textContent = e.name === 'NotAllowedError' ? 'Permission was not given, so there is nothing to listen to.' : e.message;
  }
};
$('file').onchange = guard(async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await playFile(f); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', guard(async e => { e.preventDefault(); if (e.dataTransfer.files[0]) await playFile(e.dataTransfer.files[0]); }));
// Browsers only share sound together with a picture, so the video is asked for and ignored.
// The browser only shares sound together with a picture, so it gets the smallest and slowest one: recording the screen costs drawing time.
const TINY = { width: { max: 64 }, height: { max: 64 }, frameRate: { max: 1 } };
$('pc').onclick = guard(() => capture(() => navigator.mediaDevices.getDisplayMedia({ video: TINY, audio: RAW, systemAudio: 'include' })));
$('mic').onclick = guard(() => capture(() => navigator.mediaDevices.getUserMedia({ audio: RAW })));
$('demo').onclick = guard(demo);
const KEY = 'youtube-key', play = guard(id => { $('hits').hidden = true; document.activeElement?.blur(); return playTube(id); });
const find = guard(async () => {
  const want = $('want').value.trim(), id = videoIn(want), key = localStorage.getItem(KEY);
  $('hits').hidden = $('keyed').hidden = true;
  if (id) return play(id);
  if (!key) {
    $('keyed').hidden = false;
    $('note').innerHTML = 'Links work right away. To search by name, YouTube wants a free key: make one at <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">Google Cloud</a> (YouTube Data API v3). It is kept in this browser only.';
    return;
  }
  $('note').textContent = 'YouTube: searching...';
  try {
    const got = await search(want, key);
    $('note').textContent = got.length ? '' : 'YouTube: nothing found.';
    $('hits').replaceChildren(...got.map(v => {
      const li = document.createElement('li'), b = document.createElement('button'), by = document.createElement('small');
      by.textContent = v.by;
      b.append(v.title, by);
      b.onclick = () => play(v.id);
      li.append(b);
      return li;
    }));
    $('hits').hidden = !got.length;
  } catch (e) { if (e.key) { localStorage.removeItem(KEY); $('keyed').hidden = false; } throw e; }
});
$('find').onsubmit = e => { e.preventDefault(); find(); };
$('keyed').onsubmit = e => { e.preventDefault(); localStorage.setItem(KEY, $('key').value.trim()); $('key').value = ''; find(); };
$('stop').onclick = stop;
$('full').onclick = guard(() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

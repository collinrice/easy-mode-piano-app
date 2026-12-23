// A small sampled piano on Web Audio.

const SAMPLES = { 57: 'a3', 60: 'c4', 63: 'ds4', 66: 'fs4', 69: 'a4', 72: 'c5', 75: 'ds5', 78: 'fs5', 81: 'a5' };

let ctx;
let out;
const buffers = new Map(); // midi -> { buffer, onset, level }
const voices = new Set();

export function initAudio() {
  // Without this, iOS silences Web Audio whenever the ring switch is off.
  setSession('playback');

  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });

  out = ctx.createGain();
  out.gain.value = 0.9;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  out.connect(limiter).connect(ctx.destination);

  const room = ctx.createConvolver();
  room.buffer = roomImpulse();
  const wet = ctx.createGain();
  wet.gain.value = 0.18;
  out.connect(room).connect(wet).connect(limiter);

  for (const [midi, name] of Object.entries(SAMPLES)) loadSample(Number(midi), name);

  // iOS suspends or interrupts audio after calls, Siri and app switches.
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('pointerup', unlock, true);
  document.addEventListener('keydown', unlock, true);
}

/** Tell iOS what the app does with sound: 'playback' or 'play-and-record'. */
export function setSession(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* unsupported */ }
}

export function unlock() {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
}

export const audioTime = () => (ctx ? ctx.currentTime : 0);
export const audioRunning = () => !!ctx && ctx.state === 'running';

async function loadSample(midi, name) {
  try {
    const res = await fetch(`samples/${name}.mp3`);
    if (!res.ok) return;
    const data = await res.arrayBuffer();
    const buffer = await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail));
    const onset = findOnset(buffer);
    buffers.set(midi, { buffer, onset, level: findLevel(buffer, onset) });
  } catch { /* the synth tone in play() covers a missing sample */ }
}

// MP3 encoders pad the start with silence, which would feel like key lag.
function findOnset(buffer) {
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, buffer.sampleRate * 0.25);
  for (let i = 0; i < limit; i++) {
    if (Math.abs(data[i]) > 0.008) return Math.max(0, i / buffer.sampleRate - 0.002);
  }
  return 0;
}

// The recordings differ in loudness by up to 3x from key to key. Even them out.
function findLevel(buffer, onset) {
  const data = buffer.getChannelData(0);
  const from = Math.floor(onset * buffer.sampleRate);
  const to = Math.min(data.length, from + buffer.sampleRate * 0.6);
  let sum = 0;
  for (let i = from; i < to; i++) sum += data[i] * data[i];
  const rms = Math.sqrt(sum / (to - from));
  return Math.min(6, 0.14 / rms);
}

function roomImpulse() {
  const length = Math.floor(ctx.sampleRate * 1.8);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

/** Start a note. Returns a handle with release(at). */
export function play(midi, { at = 0, gain = 1 } = {}) {
  if (!ctx) return { release() {} };
  const t = Math.max(at, ctx.currentTime);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.connect(out);

  let nearest = null;
  for (const root of buffers.keys()) {
    if (nearest === null || Math.abs(root - midi) < Math.abs(nearest - midi)) nearest = root;
  }

  let source;
  if (nearest !== null) {
    const { buffer, onset, level } = buffers.get(nearest);
    amp.gain.setValueAtTime(gain * level, t);
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** ((midi - nearest) / 12);
    source.connect(amp);
    source.start(t, onset);
  } else {
    source = ctx.createOscillator();
    source.type = 'triangle';
    source.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    amp.gain.setValueAtTime(gain * 0.4, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 2);
    source.connect(amp);
    source.start(t);
    source.stop(t + 2);
  }

  let released = false;
  const voice = {
    release(when = 0) {
      if (released) return;
      released = true;
      const r = Math.max(when, ctx.currentTime);
      amp.gain.setTargetAtTime(0, r, 0.18);
      source.stop(r + 1.4);
    },
    cut() {
      amp.gain.cancelScheduledValues(ctx.currentTime);
      amp.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      source.stop(ctx.currentTime + 0.3);
    },
  };
  source.onended = () => { voices.delete(voice); amp.disconnect(); };
  voices.add(voice);
  return voice;
}

export function stopAll() {
  for (const voice of voices) voice.cut();
}

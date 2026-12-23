// Hears single notes played on a real piano through the microphone.
// Everything happens on the device: audio is analysed and thrown away.

const LOW = 43;   // G2, an octave below the lowest tune
const TOP = 90;   // highest note considered
const BINS = 116; // highest semitone measured, for overtones
const RATE = 16000; // plenty for a piano's lower overtones, and cheap
const OVERTONES = [[0, 1], [12, 0.8], [19, 0.6], [24, 0.4]]; // [semitones up, weight]

const LOOKBACK = 160;   // ms in which a new note must stand out
const STEADY = 3;       // frames in a row that must agree
const REFRACTORY = 130; // ms after a note before the next can count
const SOFTEST = 0.2;    // a new note against the last one, which fades over FADE ms
const FADE = 1500;

/**
 * Turns a stream of audio frames into note onsets. It looks for pitches that
 * *grew* in the last moment, so notes still ringing do not confuse it.
 */
export class NoteDetector {
  constructor(sampleRate) {
    this.step = Math.max(1, Math.round(sampleRate / RATE));
    const rate = sampleRate / this.step;
    this.size = Math.round(rate * 0.085);
    this.frameSize = this.size * this.step; // samples wanted by push()
    this.small = new Float32Array(this.size);
    this.waves = [];
    for (let m = LOW; m <= BINS; m++) {
      const w = (2 * Math.PI * 440 * 2 ** ((m - 69) / 12)) / rate;
      const cos = new Float32Array(this.size);
      const sin = new Float32Array(this.size);
      for (let i = 0; i < this.size; i++) {
        const hann = (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (this.size - 1))) * (4 / this.size);
        cos[i] = Math.cos(w * i) * hann;
        sin[i] = Math.sin(w * i) * hann;
      }
      this.waves.push([cos, sin]);
    }
    this.reset();
  }

  reset() {
    this.history = [];
    this.floor = 0.002;
    this.streak = 0;
    this.candidate = -1;
    this.last = -Infinity;
    this.strength = 0;
    this.level = 0;
  }

  /**
   * @param samples  the newest audio, at least frameSize long
   * @param now      time in ms
   * @param expected the note being waited for; it wins close calls
   * @returns the MIDI number of a note that just started, or null
   */
  push(samples, now, expected = null) {
    const { size, step, small } = this;
    const from = samples.length - size * step;
    for (let i = 0; i < size; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) sum += samples[from + i * step + j];
      small[i] = sum / step;
    }

    const mags = new Float32Array(this.waves.length);
    let total = 0;
    this.waves.forEach(([cos, sin], b) => {
      let re = 0;
      let im = 0;
      for (let i = 0; i < size; i++) { re += small[i] * cos[i]; im += small[i] * sin[i]; }
      mags[b] = Math.hypot(re, im);
      total += mags[b];
    });
    // Follow the room's background noise: down quickly, up very slowly.
    const mean = total / mags.length;
    this.floor = Math.max(0.00005, mean < this.floor ? this.floor * 0.8 + mean * 0.2 : this.floor * 1.002);
    this.level = Math.min(1, Math.log2(1 + mean / this.floor) / 5);

    const { history } = this;
    while (history.length && history[0].now < now - LOOKBACK) history.shift();
    const quiet = now < this.last + REFRACTORY;
    if (quiet) history.length = 0; // the last note is still swelling
    const past = history.slice();
    history.push({ now, mags });
    if (quiet || past.length < 2) { this.streak = 0; return null; }

    const rise = mags.map((m, b) => {
      let least = Infinity;
      for (const h of past) least = Math.min(least, h.mags[b]);
      return Math.max(0, m - least);
    });
    // A tone leaks into its neighbours; keep only what sticks out.
    const peak = rise.map((r, b) => Math.max(0, r - 0.5 * ((rise[b - 1] ?? 0) + (rise[b + 1] ?? 0))));
    const score = (list, midi) => {
      let sum = 0;
      for (const [up, weight] of OVERTONES) sum += (list[midi - LOW + up] ?? 0) * weight;
      return sum;
    };

    let best = LOW;
    let bestScore = 0;
    let mine = LOW;
    let mineScore = 0;
    for (let midi = LOW; midi <= TOP; midi++) {
      const s = score(peak, midi);
      if (s > bestScore) { bestScore = s; best = midi; }
      if (expected !== null && (midi - expected) % 12 === 0 && s > mineScore) { mineScore = s; mine = midi; }
    }
    if (mineScore > bestScore * 0.85) best = mine;

    let spread = 0;
    for (const p of peak) spread += p;
    const strength = score(rise, best);
    const loud = strength > Math.max(this.floor * 12, this.strength * SOFTEST * Math.exp((this.last - now) / FADE));
    const fresh = strength > score(mags, best) * 0.25;
    let own = 0;
    for (const [up] of OVERTONES) own += peak[best - LOW + up] ?? 0;
    const tonal = own > spread * 0.45;

    if (!(loud && fresh && tonal)) { this.streak = 0; this.candidate = -1; return null; }
    this.streak = best % 12 === this.candidate ? this.streak + 1 : 1;
    this.candidate = best % 12;
    if (this.streak < STEADY) return null;
    this.streak = 0;
    this.last = now;
    this.strength = strength;
    return best;
  }
}

export const canListen = () => !!navigator.mediaDevices?.getUserMedia;

/**
 * Open the microphone and report notes until stop() is called. Must be called
 * from a tap. Rejects if the microphone is refused or missing.
 *
 * @param expected () => MIDI number being waited for, or null
 * @param onNote   (midi) => void
 * @param onLevel  (0..1) => void, for a "yes, I can hear you" meter
 * @param onEnd    () => void, when the system takes the microphone away
 */
export async function openMicrophone({ expected, onNote, onLevel, onEnd }) {
  // Phones tune the mic for speech by default, which mangles a piano.
  const constraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  // Create the context before waiting for permission, while the tap still counts.
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume().catch(() => {});

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: constraints });
  } catch (error) {
    ctx.close().catch(() => {});
    throw error;
  }
  ctx.resume().catch(() => {});

  const detector = new NoteDetector(ctx.sampleRate);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2 ** Math.ceil(Math.log2(detector.frameSize));
  const mute = ctx.createGain(); // Safari only runs nodes that lead to the output
  mute.gain.value = 0;
  ctx.createMediaStreamSource(stream).connect(analyser).connect(mute).connect(ctx.destination);

  const samples = new Float32Array(analyser.fftSize);
  const began = performance.now();
  let frame = 0;
  let last = 0;
  let stopped = false;

  const loop = (now) => {
    if (stopped) return;
    frame = requestAnimationFrame(loop);
    if (now - last < 14) return; // same pace on 60 and 120 Hz screens
    last = now;
    if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }
    analyser.getFloatTimeDomainData(samples);
    const midi = detector.push(samples, now, expected());
    onLevel(detector.level);
    // Skip the first moment: the mic clicks on, and the app's own sound fades out.
    if (midi !== null && now - began > 500) onNote(midi);
  };
  frame = requestAnimationFrame(loop);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    stream.getTracks().forEach((track) => track.stop());
    ctx.close().catch(() => {});
  };
  stream.getAudioTracks()[0].addEventListener('ended', () => { if (!stopped) { stop(); onEnd(); } });
  return { stop };
}

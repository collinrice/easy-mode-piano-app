import test from 'node:test';
import assert from 'node:assert/strict';
import { NoteDetector } from '../js/listen.js';

const RATE = 48000;

// A rough struck string: overtones that fade, each note cut when the next starts.
function piano(notes, { gap = 0.5, ring = 0.2, cents = 0 } = {}) {
  const out = new Float32Array(Math.ceil((1 + notes.length * gap) * RATE));
  notes.forEach((midi, k) => {
    const f = 440 * 2 ** ((midi - 69 + cents / 100) / 12);
    const start = Math.floor((0.4 + k * gap) * RATE);
    const held = notes[k + 1] === midi ? gap * 0.8 : gap + ring;
    for (let i = 0; start + i < out.length; i++) {
      const t = i / RATE;
      const damp = t < held ? 1 : Math.exp(-(t - held) / 0.05);
      if (damp < 0.001) break;
      let v = 0;
      for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t) * Math.exp(-t * (1 + h * 0.6)) / h ** 1.4;
      out[start + i] += v * 0.1 * damp * Math.min(1, t / 0.003);
    }
  });
  return out;
}

function listen(audio, expected) {
  const detector = new NoteDetector(RATE);
  const heard = [];
  for (let end = detector.frameSize; end < audio.length; end += 800) {
    const midi = detector.push(audio.subarray(end - detector.frameSize, end), (end / RATE) * 1000, expected?.(heard.length) ?? null);
    if (midi !== null) heard.push(midi);
  }
  return heard;
}
const names = (list) => list.map((m) => m % 12);

test('hears a tune, including repeated keys, without being told what to expect', () => {
  const tune = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60];
  assert.deepEqual(names(listen(piano(tune))), names(tune));
});

test('copes with ringing notes and a piano that is a little flat', () => {
  const tune = [64, 62, 60, 62, 64, 76, 72, 69];
  assert.deepEqual(names(listen(piano(tune, { ring: 0.8, cents: -25 }))), names(tune));
});

test('does not take a neighbouring key for the expected one', () => {
  for (let midi = 57; midi <= 79; midi++) {
    for (const off of [-2, -1, 1, 2]) {
      assert.deepEqual(names(listen(piano([midi + off]), () => midi)), names([midi + off]), `played ${midi + off}, expected ${midi}`);
    }
  }
});

test('ignores silence and hiss', () => {
  const hiss = Float32Array.from({ length: RATE * 3 }, (_, i) => Math.sin(i * i * 12.9898) * 0.03);
  assert.deepEqual(listen(new Float32Array(RATE)), []);
  assert.deepEqual(listen(hiss), []);
});

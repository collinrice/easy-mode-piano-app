import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SONGS, GROUPS, isBlack } from '../js/songs.js';

const SAMPLE_LOW = 57 - 3; // A3, the lowest sample, stretched at most 3 semitones
const SAMPLE_HIGH = 81 + 3; // A5

for (const song of SONGS) {
  test(`${song.id}: every full bar adds up`, () => {
    const bars = song.raw.join(' ').split('|').map((bar) =>
      bar.trim().split(/\s+/).filter(Boolean).reduce((sum, t) => sum + Number(t.split('*')[1] ?? 1), 0));
    // The first bar may be a pickup and the last may be cut short.
    bars.slice(1, -2).forEach((sum, i) =>
      assert.ok(sum > 0 && sum % song.bar === 0, `bar ${i + 2} has ${sum} beats, expected ${song.bar}`));
  });

  test(`${song.id}: fits a beginner's reach and the phone's width`, () => {
    let whites = 0;
    for (let m = song.low; m <= song.high; m++) if (!isBlack(m)) whites++;
    assert.ok(whites <= 13, `${whites} white keys`);
    assert.ok(song.low >= SAMPLE_LOW && song.high <= SAMPLE_HIGH);
    assert.ok(GROUPS.some((g) => g.id === song.group));
  });
}

test('song ids are unique', () => {
  assert.equal(new Set(SONGS.map((s) => s.id)).size, SONGS.length);
});

test('every song has its own sticker', () => {
  assert.ok(SONGS.every((s) => s.sticker));
  assert.equal(new Set(SONGS.map((s) => s.sticker)).size, SONGS.length);
});

test('service worker precaches every shipped file', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const root = new URL('../', import.meta.url);
  for (const dir of ['js', 'samples', 'icons']) {
    for (const file of readdirSync(new URL(dir, root))) {
      assert.ok(sw.includes(`'${dir}/${file}'`), `${dir}/${file} missing from sw.js`);
    }
  }
});

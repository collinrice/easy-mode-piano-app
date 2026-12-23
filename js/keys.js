import { isBlack } from './songs.js';

const BLACK_WIDTH = 0.6; // relative to a white key

/** Lay out the smallest useful stretch of keyboard for a tune. */
export function layoutKeys(low, high, minWhites) {
  while (isBlack(low)) low--;
  while (isBlack(high)) high++;
  const count = () => {
    let n = 0;
    for (let m = low; m <= high; m++) if (!isBlack(m)) n++;
    return n;
  };
  // Widen evenly, so the groups of two and three black keys stay recognisable.
  for (let up = true; count() < minWhites; up = !up) {
    if (up) do high++; while (isBlack(high));
    else do low--; while (isBlack(low));
  }

  const whites = count();
  const keys = [];
  let w = 0;
  for (let midi = low; midi <= high; midi++) {
    const black = isBlack(midi);
    const width = (black ? BLACK_WIDTH : 1) / whites;
    const center = (black ? w : w + 0.5) / whites;
    if (!black) w++;
    keys.push({ midi, black, center, width, left: center - width / 2 });
  }
  return { low, high, whites, keys };
}

const SPOT = [
  'the white key just left of the two black keys', 'the first of the two black keys',
  'the white key between the two black keys', 'the second of the two black keys',
  'the white key just right of the two black keys', 'the white key just left of the three black keys',
  'the first of the three black keys', 'the white key just after the first of the three black keys',
  'the middle of the three black keys', 'the white key just before the last of the three black keys',
  'the last of the three black keys', 'the white key just right of the three black keys',
];

/** Describe a key by the black-key pattern around it, with no note names. */
export const describeKey = (midi) => SPOT[midi % 12];

/** A full 88-key piano with the tune's stretch lit up. */
export function pianoMap(low, high, first) {
  const { keys } = layoutKeys(21, 108, 52);
  const W = 1040;
  const H = 110;
  const rect = (k) => {
    const lit = k.midi >= low && k.midi <= high;
    const cls = k.midi === first ? 'first' : lit ? 'lit' : '';
    return `<rect class="${k.black ? 'b' : 'w'} ${cls}" x="${(k.left * W).toFixed(1)}" y="0" ` +
      `width="${(k.width * W - (k.black ? 0 : 1.5)).toFixed(1)}" height="${k.black ? H * 0.62 : H}" rx="2"/>`;
  };
  return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="A full piano with this tune's keys lit up, near the middle">` +
    keys.filter((k) => !k.black).map(rect).join('') + keys.filter((k) => k.black).map(rect).join('') + '</svg>';
}

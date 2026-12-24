// Every tune is moved into the key that needs the fewest black keys and the
// smallest hand movement, so these are not the original keys.
//
// Notation: "G4" is one beat, "G4*2" two beats, "-" a rest. "|" marks a bar
// and is only used by tests/songs.test.js to catch counting mistakes.
// Each string in `parts` is one short chunk to practise on its own.
// `sticker` is the emoji earned by playing the tune through by hand.
//
// Songs still under copyright are limited to their short, recognisable hook.

const SONGS_RAW = [
  // ---------------------------------------------------------------- Classics
  {
    id: 'twinkle', sticker: '⭐', title: 'Twinkle Twinkle Little Star', by: 'Traditional', group: 'classics', bpm: 104, bar: 4,
    parts: [
      'C4 C4 G4 G4 | A4 A4 G4*2 |', 'F4 F4 E4 E4 | D4 D4 C4*2 |',
      'G4 G4 F4 F4 | E4 E4 D4*2 |', 'G4 G4 F4 F4 | E4 E4 D4*2 |',
      'C4 C4 G4 G4 | A4 A4 G4*2 |', 'F4 F4 E4 E4 | D4 D4 C4*2 |',
    ],
  },
  {
    id: 'mary', sticker: '🐑', title: 'Mary Had a Little Lamb', by: 'Traditional', group: 'classics', bpm: 116, bar: 4,
    parts: [
      'E4 D4 C4 D4 | E4 E4 E4*2 |', 'D4 D4 D4*2 | E4 G4 G4*2 |',
      'E4 D4 C4 D4 | E4 E4 E4 E4 |', 'D4 D4 E4 D4 | C4*4 |',
    ],
  },
  {
    id: 'ode', sticker: '🎻', title: 'Ode to Joy', by: 'Beethoven', group: 'classics', bpm: 120, bar: 4,
    parts: [
      'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4*1.5 D4*.5 D4*2 |',
      'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4*1.5 C4*.5 C4*2 |',
      'D4 D4 E4 C4 | D4 E4*.5 F4*.5 E4 C4 | D4 E4*.5 F4*.5 E4 D4 | C4 D4 G3*2 |',
      'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4*1.5 C4*.5 C4*2 |',
    ],
  },
  {
    id: 'london', sticker: '🏰', title: 'London Bridge', by: 'Traditional', group: 'classics', bpm: 116, bar: 4,
    parts: [
      'G4*1.5 A4*.5 G4 F4 | E4 F4 G4*2 |', 'D4 E4 F4*2 | E4 F4 G4*2 |',
      'G4*1.5 A4*.5 G4 F4 | E4 F4 G4*2 |', 'D4*2 G4*2 | E4 C4*3 |',
    ],
  },
  {
    id: 'frere', sticker: '🔔', title: 'Frère Jacques', by: 'Traditional', group: 'classics', bpm: 112, bar: 4,
    parts: [
      'C4 D4 E4 C4 | C4 D4 E4 C4 |', 'E4 F4 G4*2 | E4 F4 G4*2 |',
      'G4*.5 A4*.5 G4*.5 F4*.5 E4 C4 | G4*.5 A4*.5 G4*.5 F4*.5 E4 C4 |',
      'C4 G3 C4*2 | C4 G3 C4*2 |',
    ],
  },
  {
    id: 'row', sticker: '⛵', title: 'Row, Row, Row Your Boat', by: 'Traditional', group: 'classics', bpm: 208, bar: 6,
    parts: [
      'C4*3 C4*3 | C4*2 D4 E4*3 |', 'E4*2 D4 E4*2 F4 | G4*6 |',
      'C5 C5 C5 G4 G4 G4 | E4 E4 E4 C4 C4 C4 |', 'G4*2 F4 E4*2 D4 | C4*6 |',
    ],
  },
  {
    id: 'birthday', sticker: '🎂', title: 'Happy Birthday', by: 'Traditional', group: 'classics', bpm: 100, bar: 3,
    parts: [
      'G3*.75 G3*.25 | A3 G3 C4 | B3*2', 'G3*.75 G3*.25 | A3 G3 D4 | C4*2',
      'G3*.75 G3*.25 | G4 E4 C4 | B3 A3', 'F4*.75 F4*.25 | E4 C4 D4 | C4*3 |',
    ],
  },
  {
    id: 'jingle', sticker: '🛷', title: 'Jingle Bells', by: 'James Pierpont', group: 'classics', bpm: 168, bar: 4,
    parts: [
      'E4 E4 E4*2 | E4 E4 E4*2 | E4 G4 C4*1.5 D4*.5 | E4*4 |',
      'F4 F4 F4*1.5 F4*.5 | F4 E4 E4 E4*.5 E4*.5 | E4 D4 D4 E4 | D4*2 G4*2 |',
      'E4 E4 E4*2 | E4 E4 E4*2 | E4 G4 C4*1.5 D4*.5 | E4*4 |',
      'F4 F4 F4*1.5 F4*.5 | F4 E4 E4 E4*.5 E4*.5 | G4 G4 F4 D4 | C4*4 |',
    ],
  },
  {
    id: 'silent', sticker: '🌙', title: 'Silent Night', by: 'Franz Gruber', group: 'classics', bpm: 100, bar: 3,
    parts: [
      'G4*1.5 A4*.5 G4 | E4*3 | G4*1.5 A4*.5 G4 | E4*3 |',
      'D5*2 D5 | B4*3 | C5*2 C5 | G4*3 |',
      'A4*2 A4 | C5*1.5 B4*.5 A4 | G4*1.5 A4*.5 G4 | E4*3 |',
      'A4*2 A4 | C5*1.5 B4*.5 A4 | G4*1.5 A4*.5 G4 | E4*3 |',
      'D5*2 D5 | F5*1.5 D5*.5 B4 | C5*3 | E5*3 |',
      'C5*1.5 G4*.5 E4 | G4*1.5 F4*.5 D4 | C4*3 |',
    ],
  },
  {
    id: 'grace', sticker: '🕊️', title: 'Amazing Grace', by: 'Traditional', group: 'classics', bpm: 88, bar: 3,
    parts: [
      'G3 | C4*2 E4*.5 C4*.5 | E4*2 D4 | C4*2 A3 | G3*2',
      'G3 | C4*2 E4*.5 C4*.5 | E4*2 D4 | G4*5',
      'E4 | G4*2 E4*.5 C4*.5 | E4*2 D4 | C4*2 A3 | G3*2',
      'G3 | C4*2 E4*.5 C4*.5 | E4*2 D4 | C4*3 |',
    ],
  },
  {
    id: 'canon', sticker: '💐', title: 'Canon in D', by: 'Pachelbel', group: 'classics', bpm: 104, bar: 4,
    parts: [
      'E5*2 D5*2 | C5*2 B4*2 | A4*2 G4*2 | A4*2 B4*2 |',
      'C5*2 B4*2 | A4*2 G4*2 | F4*2 E4*2 | F4*2 D4*2 | C4*4 |',
    ],
  },
  {
    id: 'gymnopedie', sticker: '☁️', title: 'Gymnopédie No. 1', by: 'Erik Satie', group: 'classics', bpm: 76, bar: 3,
    parts: [
      '- E5 G5 | F5 E5 B4 | A4 B4 C5 | G4*3 | E4*6 |',
      '- E5 G5 | F5 E5 B4 | A4 B4 C5 | G4*3 | E4*6 |',
    ],
  },
  {
    id: 'greensleeves', sticker: '🍀', title: 'Greensleeves', by: 'Traditional', group: 'classics', bpm: 150, bar: 6,
    parts: [
      'A4 | C5*2 D5 E5*1.5 F5*.5 E5 | D5*2 B4 G4*1.5 A4*.5 B4 |',
      'C5*2 A4 A4*1.5 G#4*.5 A4 | B4*2 G#4 E4*2',
      'A4 | C5*2 D5 E5*1.5 F5*.5 E5 | D5*2 B4 G4*1.5 A4*.5 B4 |',
      'C5*1.5 B4*.5 A4 G#4*1.5 F#4*.5 G#4 | A4*6 |',
      'G5*3 G5*1.5 F#5*.5 E5 | D5*2 B4 G4*1.5 A4*.5 B4 |',
      'C5*2 A4 A4*1.5 G#4*.5 A4 | B4*2 G#4 E4*3 |',
      'G5*3 G5*1.5 F#5*.5 E5 | D5*2 B4 G4*1.5 A4*.5 B4 |',
      'C5*1.5 B4*.5 A4 G#4*1.5 F#4*.5 G#4 | A4*6 |',
    ],
  },
  {
    id: 'elise', sticker: '💌', title: 'Für Elise', by: 'Beethoven', group: 'classics', bpm: 216, bar: 6,
    parts: [
      'E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3', 'C4 E4 A4 | B4*3 E4 G#4 B4 | C5*3',
      'E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3', 'C4 E4 A4 | B4*3 E4 C5 B4 | A4*6 |',
    ],
  },

  // --------------------------------------------------------------- Pop riffs
  {
    id: 'billie-jean', sticker: '🕺', title: 'Billie Jean', by: 'Michael Jackson', group: 'pop', bpm: 117, bar: 4,
    parts: [
      'A4*.5 E4*.5 G4*.5 A4*.5 G4*.5 E4*.5 D4*.5 E4*.5 |',
      'A4*.5 E4*.5 G4*.5 A4*.5 G4*.5 E4*.5 D4*.5 E4*.5 | A4*2 |',
    ],
  },
  {
    id: 'shape-of-you', sticker: '💎', title: 'Shape of You', by: 'Ed Sheeran', group: 'pop', bpm: 96, bar: 4,
    parts: [
      'A4*.75 C5*.75 A4*.5 A4*.75 C5*.75 A4*.5 | A4*.75 C5*.75 A4*.5 B4*.75 A4*.75 G4*.5 |',
      'A4*.75 C5*.75 A4*.5 A4*.75 C5*.75 A4*.5 | A4*.75 C5*.75 A4*.5 B4*.75 A4*.75 G4*.5 | A4*2 |',
    ],
  },
  {
    id: 'seven-nation-army', sticker: '🥁', title: 'Seven Nation Army', by: 'The White Stripes', group: 'pop', bpm: 124, bar: 4,
    parts: [
      'E4*1.5 E4*.5 G4*.75 E4*.75 D4*.5 | C4*2 B3*2 |',
      'E4*1.5 E4*.5 G4*.75 E4*.75 D4*.5 | C4*2 B3*2 |',
    ],
  },
  {
    id: 'never-gonna', sticker: '🎤', title: 'Never Gonna Give You Up', by: 'Rick Astley', group: 'pop', bpm: 226, bar: 8,
    parts: [
      'G4*.5 A4*.5 C5*.5 A4*.5 | E5*1.5 E5*1.5 D5*3',
      'G4*.5 A4*.5 C5*.5 A4*.5 | D5*1.5 D5*1.5 C5*1.5 B4*.5 A4',
      'G4*.5 A4*.5 C5*.5 A4*.5 | C5*2 D5 B4*1.5 A4*.5 G4*2 G4 | D5*2 C5*4 |',
    ],
  },
  {
    id: 'smoke', sticker: '🔥', title: 'Smoke on the Water', by: 'Deep Purple', group: 'pop', bpm: 112, bar: 8,
    parts: ['E4 G4 A4*1.5 E4 G4 Bb4*.5 A4*2 |', 'E4 G4 A4*1.5 G4 E4*3.5 |'],
  },
  {
    id: 'take-on-me', sticker: '✏️', title: 'Take On Me', by: 'a-ha', group: 'pop', bpm: 160, bar: 8,
    parts: [
      'A4*.5 A4*.5 F4*.5 D4 D4 G4 G4 G4*.5 B4*.5 B4*.5 C5*.5 D5*.5 |',
      'C5*.5 C5*.5 C5*.5 G4 F4 A4 A4 A4*.5 G4*.5 G4*.5 A4*.5 G4*.5 |',
    ],
  },
  {
    id: 'clocks', sticker: '⏰', title: 'Clocks', by: 'Coldplay', group: 'pop', bpm: 128, bar: 4,
    parts: [
      'C5*.5 G4*.5 E4*.5 C5*.5 G4*.5 E4*.5 C5*.5 G4*.5 |',
      'Bb4*.5 G4*.5 D4*.5 Bb4*.5 G4*.5 D4*.5 Bb4*.5 G4*.5 | Bb4*.5 G4*.5 D4*.5 Bb4*.5 G4*.5 D4*.5 Bb4*.5 G4*.5 |',
      'A4*.5 F4*.5 D4*.5 A4*.5 F4*.5 D4*.5 A4*.5 F4*.5 |',
    ],
  },
  {
    id: 'axel-f', sticker: '🐸', title: 'Axel F (Crazy Frog)', by: 'Harold Faltermeyer', group: 'pop', bpm: 226, bar: 8,
    parts: [
      'D4*2 F4*1.5 D4 D4*.5 G4 D4 C4 |', 'D4*2 A4*1.5 D4 D4*.5 Bb4 A4 F4 |',
      'D4 A4 D5 D4*.5 C4 C4*.5 A3 E4 D4*4 |',
    ],
  },

  // -------------------------------------------------------- Minecraft & games
  {
    id: 'sweden', sticker: '🌲', title: 'Sweden', by: 'C418, from Minecraft', group: 'games', bpm: 84, bar: 4,
    parts: [
      'C5 D5 A4*2 | F4 G4 E4*2 | A4 C5 G4*6 |',
      'C5 D5 A4*2 | F4 G4 E4*2 | A4 C5 G4*6 |',
    ],
  },
  {
    id: 'wet-hands', sticker: '💧', title: 'Wet Hands', by: 'C418, from Minecraft', group: 'games', bpm: 74, bar: 4,
    parts: [
      'C4*.5 G4*.5 C5*.5 D5*.5 E5*.5 D5*.5 C5*.5 G4*.5 |', 'F4*.5 A4*.5 E5*.5 G5*.5 E5*.5 C5*1.5 |',
      'C4*.5 G4*.5 C5*.5 D5*.5 E5*.5 D5*.5 C5*.5 G4*.5 |', 'F4*.5 A4*.5 E5*.5 G5*.5 E5*.5 C5*1.5 |',
    ],
  },
  {
    id: 'zelda', sticker: '🛡️', title: 'Zelda’s Lullaby', by: 'Koji Kondo, from Zelda', group: 'games', bpm: 104, bar: 3,
    parts: ['E4*2 G4 | D4*2 C4*.5 D4*.5 | E4*2 G4 | D4*3 |', 'E4*2 G4 | D5*2 C5 | G4*2 F4*.5 E4*.5 | D4*3 |'],
  },
  {
    id: 'hedwig', sticker: '🦉', title: 'Hedwig’s Theme', by: 'John Williams, from Harry Potter', group: 'games', bpm: 132, bar: 3,
    parts: ['E4 | A4*1.5 C5*.5 B4 | A4*2 E5 | D5*3 | B4*3 |', 'A4*1.5 C5*.5 B4 | G#4*2 Bb4 | E4*3 |'],
  },
  {
    id: 'tetris', sticker: '🧱', title: 'Tetris (Korobeiniki)', by: 'Russian folk song', group: 'games', bpm: 138, bar: 4,
    parts: [
      'E5 B4*.5 C5*.5 D5 C5*.5 B4*.5 | A4 A4*.5 C5*.5 E5 D5*.5 C5*.5 |', 'B4*1.5 C5*.5 D5 E5 | C5 A4 A4*2 |',
      'D5*1.5 F5*.5 A5 G5*.5 F5*.5 | E5*1.5 C5*.5 E5 D5*.5 C5*.5 |', 'B4 B4*.5 C5*.5 D5 E5 | C5 A4 A4*2 |',
    ],
  },
  {
    id: 'megalovania', sticker: '🦴', title: 'Megalovania', by: 'Toby Fox, from Undertale', group: 'games', bpm: 232, bar: 8,
    parts: ['D4', 'C4', 'B3', 'Bb3'].map(
      (n) => `${n}*.5 ${n}*.5 D5 A4*1.5 G#4 G4 F4 D4*.5 F4*.5 G4*.5 |`),
  },
];

export const GROUPS = [
  { id: 'classics', name: 'Classics' },
  { id: 'pop', name: 'Pop riffs' },
  { id: 'games', name: 'Minecraft & more' },
];

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function toMidi(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export const isBlack = (midi) => [1, 3, 6, 8, 10].includes(midi % 12);

function build(raw) {
  const notes = [];
  const parts = [];
  let beat = 0;
  raw.parts.forEach((text, part) => {
    const start = beat;
    const first = notes.length;
    for (const token of text.split(/\s+/)) {
      if (!token || token === '|') continue;
      const [name, len = '1'] = token.split('*');
      const dur = Number(len);
      if (!(dur > 0)) throw new Error(`${raw.id}: bad length in "${token}"`);
      if (name !== '-') notes.push({ midi: toMidi(name), start: beat, dur, part });
      beat += dur;
    }
    parts.push({ start, end: beat, first, last: notes.length - 1 });
  });
  const keys = new Set(notes.map((n) => n.midi));
  return {
    id: raw.id, sticker: raw.sticker, title: raw.title, by: raw.by, group: raw.group, bpm: raw.bpm,
    bar: raw.bar, raw: raw.parts,
    notes, parts, beats: beat,
    low: Math.min(...keys), high: Math.max(...keys),
    keyCount: keys.size, blackCount: [...keys].filter(isBlack).length,
  };
}

export const SONGS = SONGS_RAW.map(build);

import { SONGS, GROUPS } from './songs.js';
import { layoutKeys, describeKey, pianoMap } from './keys.js';
import { initAudio, unlock, setSession, play as sound, stopAll, audioTime, audioRunning } from './audio.js';
import { canListen, openMicrophone } from './listen.js';
import { Trail, Fireworks, calm } from './sparkle.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// ------------------------------------------------------------ Saved settings

const saved = (() => {
  try { return JSON.parse(localStorage.getItem('easy-mode-piano')) || {}; } catch { return {}; }
})();
const save = () => {
  try { localStorage.setItem('easy-mode-piano', JSON.stringify(saved)); } catch { /* private mode */ }
};
saved.stickers ??= {};
saved.speed ??= 1;

const SPEEDS = [{ name: 'Slow', rate: 0.5 }, { name: 'Medium', rate: 0.75 }, { name: 'Full', rate: 1 }];

// ---------------------------------------------------------------------- Home

let filter = 'all';

function renderHome() {
  $('filters').innerHTML = [{ id: 'all', name: 'All tunes' }, ...GROUPS]
    .map((g) => `<button type="button" data-group="${g.id}" aria-pressed="${g.id === filter}">${esc(g.name)}</button>`).join('');

  $('songs').innerHTML = GROUPS.filter((g) => filter === 'all' || g.id === filter).map((g) => `
    <h2>${esc(g.name)}</h2>
    <div class="grid">${SONGS.filter((s) => s.group === g.id).map(songCard).join('')}</div>`).join('');

  const earned = SONGS.filter((s) => saved.stickers[s.id]).length;
  $('tally').hidden = !earned;
  $('tally').textContent = `${earned} of ${SONGS.length} stickers`;
}

function songCard(song) {
  const black = song.blackCount ? `, ${song.blackCount} black` : '';
  return `<a class="song" href="#${song.id}">${shape(song)}
    <b>${esc(song.title)}</b><span>${esc(song.by)}</span>
    <span class="meta">${song.keyCount} keys${black}</span>
    <span class="sticker${saved.stickers[song.id] ? '' : ' locked'}" role="img" aria-label="${saved.stickers[song.id] ? 'Sticker earned' : 'Sticker not earned yet'}">${song.sticker}</span></a>`;
}

// The opening of the tune as a picture: higher is further right on the piano.
function shape(song) {
  const beats = Math.min(song.beats, song.notes[Math.min(15, song.notes.length - 1)].start + 1);
  const notes = song.notes.filter((n) => n.start < beats);
  const range = Math.max(5, song.high - song.low);
  const W = 160;
  const H = 34;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${notes.map((n) => {
    const w = Math.max(3, (Math.min(n.dur, beats - n.start) / beats) * W - 2);
    const y = (1 - (n.midi - song.low) / range) * (H - 6);
    return `<rect x="${((n.start / beats) * W).toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="5" rx="2"/>`;
  }).join('')}</svg>`;
}

$('filters').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  filter = button.dataset.group;
  renderHome();
  $('songs').scrollTop = 0;
});

// -------------------------------------------------------------------- Player
//
// When the tune is paused it waits for the player: each correct key moves it on.
// "Play" makes it run by itself. "Listen" lets a real piano press the keys.

let song = null;
let layout = null;
let keyEls = new Map();
let index = 0;        // next note to play
let pos = 0;          // beat at the bottom edge of the path
let running = false;
let clock = 0;        // audio time at `clockBeat`
let clockBeat = 0;
let scheduled = 0;    // next note to hand to the audio engine while running
let loop = false;
let finished = false;
let lastVoice = null;
let frame = 0;
let lastFrame = 0;
let wakeLock = null;
let quietUntil = 0;  // ignore the microphone while the app's own sound dies away
let mic = null;       // open microphone, while listening
let byHand = new Set(); // notes the player has played themselves
let micRequest = 0;   // changes whenever listening is switched on or off

const rate = () => (song.bpm / 60) * SPEEDS[saved.speed].rate; // beats per second

function openSong(next) {
  song = next;
  loop = false;
  $('home').hidden = true;
  $('player').hidden = false;
  $('sheet').hidden = true;
  $('title').textContent = song.title;
  $('by').textContent = song.by;
  $('loop').setAttribute('aria-pressed', 'false');
  $('parts').innerHTML = song.parts
    .map((_, i) => `<button type="button" data-part="${i}" aria-label="Part ${i + 1}"><i></i></button>`).join('');
  $('parts').hidden = $('loop').hidden = song.parts.length < 2;
  renderSpeed();
  buildKeyboard();
  restart();
  sizeCanvas();
  if (mic) showHint(LISTENING);
  else if (!saved.hinted) showHint('Press the yellow key. The tune waits for you.');
  else hideHint();
  keepAwake();
  cancelAnimationFrame(frame);
  lastFrame = performance.now();
  frame = requestAnimationFrame(tick);
}

function closeSong() {
  cancelAnimationFrame(frame);
  setRunning(false);
  endParty();
  stopListening();
  stopAll();
  song = null;
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
  $('player').hidden = true;
  $('home').hidden = false;
  const top = $('songs').scrollTop;
  renderHome();
  $('songs').scrollTop = top;
}

function restart() {
  setRunning(false);
  byHand.clear();
  seek(0);
}

function seek(noteIndex) {
  index = noteIndex;
  if (finished) byHand.clear(); // a fresh go earns its own sticker
  finished = false;
  $('done').hidden = true;
  endParty();
  trail.clear();
  pos = song.notes[index].start;
  if (running) startClock();
  paint();
}

function buildKeyboard() {
  const wide = $('player').clientWidth > 1000;
  layout = layoutKeys(song.low, song.high, wide ? 14 : 10);
  const board = $('keyboard');
  board.innerHTML = '';
  keyEls = new Map();
  for (const k of layout.keys) {
    const el = document.createElement('div');
    el.className = `key ${k.black ? 'b' : 'w'}`;
    el.dataset.midi = k.midi;
    el.style.left = `${k.left * 100}%`;
    el.style.width = `${k.width * 100}%`;
    el.innerHTML = '<i></i><em></em>';
    board.append(el);
    keyEls.set(k.midi, el);
  }
}

// ---- Playing by hand

const touches = new Map(); // pointerId -> key element

$('keyboard').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.key');
  if (!el || !song) return;
  e.preventDefault();
  if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
  el.classList.add('down');
  touches.set(e.pointerId, el);
  press(Number(el.dataset.midi));
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (e) => {
    touches.get(e.pointerId)?.classList.remove('down');
    touches.delete(e.pointerId);
  });
}

function press(midi) {
  unlock();
  if (!running && !finished) {
    if (midi === song.notes[index].midi) return stepOn();
    nudge(keyEls.get(song.notes[index].midi));
  }
  ring(midi);
}

function ring(midi) {
  if (mic) return; // or the microphone would hear the app itself
  lastVoice?.release();
  lastVoice = sound(midi);
}

/** Play the waiting note and move to the one after it. */
function stepOn() {
  if (finished) return;
  const played = song.notes[index].midi;
  ring(played);
  byHand.add(index);
  if (mic) hideHint();
  else if (!saved.hinted) {
    if (index === 3) showHint(canListen() ? 'At a real piano? Tap Listen and play it there.' : 'At a real piano? Tap up here to move on.');
    if (index === 9) { saved.hinted = true; save(); hideHint(); }
  }
  advance();
  trail.hit(keyX(played), finished ? null : keyX(song.notes[index].midi), H, glow());
  paint();
}

const keyX = (midi) => layout.keys.find((k) => k.midi === midi).center * W;
/** Grows from 0 to 1 over the first notes. Mistakes never take it away. */
const glow = () => Math.min(1, byHand.size / 14);

/** Returns false when the tune is over. */
function advance() {
  const part = song.parts[song.notes[index].part];
  if (loop && index === part.last) {
    index = part.first;
    pos = part.start - 1;
    return true;
  }
  if (index === song.notes.length - 1) {
    finish();
    return false;
  }
  index++;
  return true;
}

function finish() {
  finished = true;
  setRunning(false);
  hideHint();
  // Listening to Play is fine, but the sticker is for playing it yourself.
  const earned = byHand.size >= song.notes.length * 0.8;
  const isNew = earned && !saved.stickers[song.id];
  if (earned) { saved.stickers[song.id] = true; save(); }

  const next = SONGS[(SONGS.indexOf(song) + 1) % SONGS.length];
  for (const link of document.querySelectorAll('.next')) {
    link.href = `#${next.id}`;
    link.firstElementChild.textContent = `Next: ${next.title}`;
  }
  // Let the last note be heard, and stop a quick extra tap hitting a button.
  const ended = song;
  setTimeout(() => {
    if (!finished || song !== ended) return;
    if (earned) startParty(isNew);
    else $('done').hidden = false;
  }, 700);
}

// ---- The show after playing a tune by hand

const trail = new Trail();
const fireworks = new Fireworks($('sky'));
const SHOW_SECONDS = 12;

/** Play the end of the tune back, with a firework for every note. */
function startParty(isNew) {
  $('party').hidden = false;
  $('prize').hidden = true;
  $('skip').hidden = false;
  $('prize').querySelector('.sticker').textContent = song.sticker;
  $('prize').querySelector('p').textContent = isNew ? 'You got a sticker!' : 'You played it again!';
  if (calm.matches || document.hidden) return showPrize();

  stopAll();
  const perSecond = song.bpm / 60;
  let part = song.parts.length - 1;
  while (part > 0 && (song.beats - song.parts[part - 1].start) / perSecond <= SHOW_SECONDS) part--;
  const { first, start } = song.parts[part];
  const notes = song.notes.slice(first);

  const lead = 0.7;
  const audible = audioRunning();
  const time = audible ? audioTime : () => performance.now() / 1000;
  const began = time();
  const span = Math.max(1, song.high - song.low);
  const shots = notes.map((n) => {
    const at = lead + (n.start - start) / perSecond;
    if (audible) sound(n.midi, { at: began + at }).release(began + at + n.dur / perSecond);
    const height = (n.midi - song.low) / span;
    return { at, x: layout.keys.find((k) => k.midi === n.midi).center * 0.88 + 0.06, y: 0.42 + height * 0.42 };
  });
  fireworks.start(shots, () => time() - began, showPrize);
}

function showPrize() {
  $('skip').hidden = true;
  $('prize').hidden = false;
}

function endParty() {
  if ($('party').hidden) return;
  $('party').hidden = true;
  fireworks.stop();
  stopAll();
  quietUntil = performance.now() + 500;
}

$('skip').addEventListener('click', () => {
  fireworks.stop();
  stopAll();
  showPrize();
});
// Small hands will tap the show, so let that set off more instead of ending it.
$('party').addEventListener('pointerdown', (e) => {
  if (e.target !== $('sky') || !$('prize').hidden) return;
  fireworks.pop(e.offsetX, e.offsetY, '#ffd23f');
});

function nudge(el) {
  el.classList.remove('nudge');
  void el.offsetWidth;
  el.classList.add('nudge');
}

$('stage').addEventListener('pointerdown', (e) => {
  if (running || finished || e.target.closest('.done')) return;
  unlock();
  stepOn();
});

// ---- Playing on a real piano

const LISTENING = 'Listening. Play the yellow key on your piano.';

async function startListening() {
  if (running) togglePlay();
  stopAll();
  const request = ++micRequest;
  $('listen').setAttribute('aria-pressed', 'true');
  setSession('play-and-record');
  showHint('Waiting for the microphone.');
  try {
    const opened = await openMicrophone({
      expected: () => (song && !finished ? song.notes[index].midi : null),
      onNote: heard,
      onLevel: (level) => $('listen').style.setProperty('--level', level.toFixed(2)),
      onEnd: () => { stopListening(); showHint('The microphone was switched off. Tap Listen to start again.'); },
    });
    if (request !== micRequest) return opened.stop(); // switched off meanwhile
    mic = opened;
    showHint(LISTENING);
  } catch (error) {
    if (request !== micRequest) return;
    stopListening();
    showHint({
      NotAllowedError: 'Microphone access is off. Allow it in your phone’s settings, then tap Listen again.',
      NotFoundError: 'This device has no microphone.',
    }[error.name] ?? 'The microphone didn’t start. Close other apps that use it and try again.');
  }
}

function stopListening() {
  micRequest++;
  mic?.stop();
  mic = null;
  setSession('playback');
  $('listen').setAttribute('aria-pressed', 'false');
  $('listen').style.removeProperty('--level');
}

function heard(midi) {
  if (!song || running || finished || !$('sheet').hidden || performance.now() < quietUntil) return;
  const wanted = song.notes[index].midi;
  // Any octave will do: people often sit further up or down a real piano.
  if ((midi - wanted) % 12 === 0) return stepOn();
  while (midi > layout.high) midi -= 12;
  while (midi < layout.low) midi += 12;
  const el = keyEls.get(midi);
  if (el) {
    el.classList.add('heard');
    setTimeout(() => el.classList.remove('heard'), 350);
  }
  nudge(keyEls.get(wanted));
}

$('listen').hidden = !canListen();
$('listen').addEventListener('click', () => {
  if ($('listen').getAttribute('aria-pressed') === 'true') { stopListening(); hideHint(); }
  else startListening();
});

// ---- Playing by itself

function setRunning(on) {
  running = on;
  $('play').querySelector('svg').innerHTML = on
    ? '<rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/>'
    : '<path d="M7 4.6v14.8a1 1 0 0 0 1.5.9l12-7.4a1 1 0 0 0 0-1.7l-12-7.4A1 1 0 0 0 7 4.6z"/>';
  $('play').querySelector('span').textContent = on ? 'Pause' : 'Play';
}

function startClock(leadSeconds = 0.9) {
  stopAll();
  scheduled = index;
  clockBeat = song.notes[index].start - leadSeconds * rate();
  pos = clockBeat;
  clock = null; // set on the first frame the audio engine is really running
}

function togglePlay() {
  unlock();
  hideHint();
  if (running) {
    setRunning(false);
    stopAll();
  } else {
    stopListening();
    if (finished) seek(0);
    setRunning(true);
    startClock();
  }
  paint();
}

function runTick() {
  if (!audioRunning()) return;
  clock ??= audioTime();
  const perSecond = rate();
  pos = clockBeat + (audioTime() - clock) * perSecond;

  // Hand notes over slightly early so they start exactly on time.
  const limit = loop ? song.parts[song.notes[index].part].last : song.notes.length - 1;
  while (scheduled <= limit) {
    const n = song.notes[scheduled];
    const at = clock + (n.start - clockBeat) / perSecond;
    if (at > audioTime() + 0.12) break;
    sound(n.midi, { at }).release(at + n.dur / perSecond);
    scheduled++;
  }

  const note = song.notes[index];
  if (pos >= note.start + note.dur) {
    const before = index;
    if (advance() && index <= before) startClock(1 / perSecond + 0.2);
  }
  paint();
}

// ---- Controls

$('play').addEventListener('click', togglePlay);
for (const button of document.querySelectorAll('.again')) button.addEventListener('click', restart);
$('loop').addEventListener('click', () => {
  loop = !loop;
  $('loop').setAttribute('aria-pressed', String(loop));
  if (loop && finished) seek(song.parts.at(-1).first);
});
$('speed').addEventListener('click', () => {
  saved.speed = (saved.speed + 1) % SPEEDS.length;
  save();
  renderSpeed();
  if (running) startClock(0.5);
});
$('parts').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (button) seek(song.parts[button.dataset.part].first);
});

function renderSpeed() {
  $('speed').firstElementChild.textContent = SPEEDS[saved.speed].name;
  $('speed').setAttribute('aria-label', `Speed: ${SPEEDS[saved.speed].name}`);
}

$('where').addEventListener('click', () => {
  if (running) togglePlay();
  const first = song.notes[0].midi;
  $('sheet').innerHTML = `
    <h3 id="sheet-title">Find these keys on a real piano</h3>
    ${pianoMap(song.low, song.high, first)}
    <p>The bright keys are all you need, near the middle. Start on the yellow one: <b>${describeKey(first)}</b>.</p>
    <p>${canListen()
    ? 'Prop your phone up and tap Listen. It hears your piano and moves on when you play the right key.'
    : 'Prop your phone up and press Play to follow along, or tap above the keys to move one note at a time.'}</p>
    <button class="btn play" type="button"><span>Got it</span></button>`;
  $('sheet').hidden = false;
  const close = $('sheet').querySelector('button');
  close.addEventListener('click', () => { $('sheet').hidden = true; $('where').focus({ preventScroll: true }); });
  close.focus({ preventScroll: true });
});

window.addEventListener('keydown', (e) => {
  if (!song) return;
  if (!$('sheet').hidden) {
    if (e.key === 'Escape') $('sheet').hidden = true;
    return;
  }
  if (e.key === 'Escape') location.hash = '';
  else if (e.key === 'ArrowRight' && !running) stepOn();
  else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); togglePlay(); }
});

function showHint(text) { $('hint').textContent = text; $('hint').hidden = false; }
function hideHint() { $('hint').hidden = true; }

// ---- Showing which key to press

function paint() {
  const now = finished ? null : song.notes[index];
  // While running, lift the key just before a note ends so repeats are visible.
  const sounding = now && (!running ||
    (pos >= now.start && pos < now.start + now.dur - Math.min(0.2, now.dur * 0.25)));

  // How many times in a row the same key comes up.
  let repeats = 0;
  if (now) while (song.notes[index + repeats]?.midi === now.midi) repeats++;
  const upcoming = running && now && pos >= now.start ? song.notes[index + 1] : now;
  const next = sounding ? song.notes[index + repeats] : upcoming;

  for (const [midi, el] of keyEls) {
    const isNow = sounding && midi === now.midi;
    el.classList.toggle('now', isNow);
    el.classList.toggle('next', !isNow && next?.midi === midi);
    const label = isNow && repeats > 1 && !running ? String(repeats) : '';
    if (el.lastChild.textContent !== label) el.lastChild.textContent = label;
  }

  const current = song.notes[index].part;
  [...$('parts').children].forEach((el, i) => {
    const { first, last } = song.parts[i];
    const fill = finished || i < current ? 1 : i > current ? 0 : (index - first) / (last - first + 1);
    el.firstChild.style.setProperty('--fill', fill.toFixed(3));
    el.setAttribute('aria-current', String(i === current));
  });
}

// ---- The path above the keys

const canvas = $('path');
const g = canvas.getContext('2d');
let W = 0;
let H = 0;

function sizeCanvas() {
  // clientWidth, not getBoundingClientRect: the app may be rotated by CSS.
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function pixelsPerBeat() {
  const durations = song.notes.map((n) => n.dur).sort((a, b) => a - b);
  const zoom = Math.max(1, H / 170);
  return Math.min(34 / durations[0], 58 / durations[durations.length >> 1]) * zoom;
}

function draw(dt) {
  g.clearRect(0, 0, W, H);
  if (finished) { trail.draw(g, dt); return; }
  const scale = pixelsPerBeat();
  const place = new Map(layout.keys.map((k) => [k.midi, k]));
  const yOf = (beat) => H - (beat - pos) * scale;

  // Faint lanes dropping onto each key.
  for (const k of layout.keys) {
    if (k.black) {
      g.fillStyle = 'rgba(0,0,0,.16)';
      g.fillRect(k.left * W, 0, k.width * W, H);
    } else {
      g.fillStyle = 'rgba(0,0,0,.14)';
      g.fillRect((k.left + k.width) * W - 0.5, 0, 1, H);
    }
  }

  const part = song.parts[song.notes[index].part];
  const visible = [];
  for (let i = Math.max(0, index - 1); i < song.notes.length; i++) {
    const n = song.notes[i];
    if (yOf(n.start) < -40) break;
    const k = place.get(n.midi);
    const bottom = yOf(n.start);
    const height = Math.max(14, n.dur * scale - 5);
    visible.push({ i, n, x: k.center * W, w: Math.min(k.black ? 40 : 62, k.width * W * (k.black ? 0.86 : 0.62)), top: bottom - height, bottom });
  }
  const dim = (v) => (loop && (v.i > part.last || v.i < part.first) ? 0.2 : 1);

  // One line threading the notes together: this is the route the hand takes.
  g.lineCap = 'round';
  const lit = glow();
  g.lineWidth = 3 + lit * 2;
  g.strokeStyle = `rgb(${79 + lit * 176}, ${143 + lit * 86}, ${124 + lit * 14})`;
  for (let j = 1; j < visible.length; j++) {
    const a = visible[j - 1];
    const b = visible[j];
    const ay = (a.top + a.bottom) / 2;
    const by = (b.top + b.bottom) / 2;
    g.globalAlpha = Math.min(dim(a), dim(b));
    g.beginPath();
    g.moveTo(a.x, ay);
    g.bezierCurveTo(a.x, (ay + by) / 2, b.x, (ay + by) / 2, b.x, by);
    g.stroke();
  }

  for (const v of visible) {
    const now = v.i === index;
    g.globalAlpha = dim(v) * (v.i < index ? 0.35 : 1);
    g.fillStyle = now ? '#ffd23f' : '#9fd3bf';
    g.beginPath();
    roundRect(v.x - v.w / 2, v.top, v.w, v.bottom - v.top, Math.min(10, (v.bottom - v.top) / 2));
    g.fill();
  }
  g.globalAlpha = 1;

  const fade = g.createLinearGradient(0, 0, 0, 46);
  fade.addColorStop(0, '#12352c');
  fade.addColorStop(1, 'rgba(18,53,44,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W, 46);

  trail.draw(g, dt);
}

function roundRect(x, y, w, h, r) {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function tick(time) {
  if (!song) return;
  const dt = Math.min(0.1, (time - lastFrame) / 1000);
  lastFrame = time;
  if (running) runTick();
  else if (!finished) {
    const target = song.notes[index].start;
    pos += (target - pos) * (1 - Math.exp(-dt * 16));
    if (Math.abs(target - pos) < 0.002) pos = target;
  }
  if (song) draw(dt);
  frame = requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- App wiring

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed right now */ }
}

document.addEventListener('visibilitychange', () => {
  if (!song) return;
  if (document.hidden) {
    if (running) togglePlay();
    if (!$('party').hidden && $('prize').hidden) $('skip').click();
    if ($('listen').getAttribute('aria-pressed') === 'true' && mic) { stopListening(); hideHint(); }
  } else keepAwake();
});

new ResizeObserver(() => {
  if (!song) return;
  buildKeyboard();
  sizeCanvas();
  if (!$('party').hidden) fireworks.size();
  paint();
}).observe($('stage'));

function route() {
  const next = SONGS.find((s) => s.id === location.hash.slice(1));
  if (next) {
    if (song) { setRunning(false); stopAll(); }
    openSong(next);
  } else if (song) closeSong();
}
window.addEventListener('hashchange', route);

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('install').hidden = !isIOS || installed;

// iOS still pinch-zooms in the browser despite the viewport tag.
document.addEventListener('gesturestart', (e) => e.preventDefault());

initAudio();
renderHome();
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// The playful layer: sparks while playing, fireworks and a sticker afterwards.
// Drawing only. Nothing here decides which note comes next.

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

const TAU = Math.PI * 2;

export class Sparks {
  constructor() { this.list = []; }

  clear() { this.list.length = 0; }

  burst(x, y, { count, speed, colors, up = 0, life = 0.55, size = 3.5, streak = 0 }) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + Math.random() * 0.5;
      const v = speed * (0.45 + Math.random() * 0.55);
      this.list.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - up,
        age: 0, life: life * (0.7 + Math.random() * 0.3), size, streak, color: colors[i % colors.length],
      });
    }
  }

  draw(g, dt) {
    this.list = this.list.filter((p) => (p.age += dt) < p.life);
    for (const p of this.list) {
      const drag = Math.exp(-2.6 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + 190 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const left = 1 - p.age / p.life;
      g.globalAlpha = Math.min(1, left * 1.6);
      const r = p.size * (0.4 + 0.6 * left);
      if (p.streak) {
        g.strokeStyle = p.color;
        g.lineWidth = r;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(p.x - p.vx * p.streak, p.y - p.vy * p.streak);
        g.lineTo(p.x, p.y);
        g.stroke();
        continue;
      }
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, r, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}

const HOP = 0.28; // seconds

/** The burst on a correct key, and a ball of light that hops to the next one. */
export class Trail {
  constructor() {
    this.sparks = new Sparks();
    this.hop = null;
  }

  clear() {
    this.sparks.clear();
    this.hop = null;
  }

  /** glow runs from 0 to 1 as more notes are played. */
  hit(from, to, floor, glow) {
    if (calm.matches) return;
    this.sparks.burst(from, floor - 6, {
      count: 8 + Math.round(glow * 8), speed: 120 + glow * 70, up: 90, colors: ['#ffd23f', '#f1f6ef', '#9fd3bf'],
    });
    this.hop = to === null ? null : { from, to, floor, glow, age: 0 };
  }

  draw(g, dt) {
    this.sparks.draw(g, dt);
    const { hop } = this;
    if (!hop) return;
    hop.age += dt;
    const head = hop.age / HOP;
    if (head > 1.9) { this.hop = null; return; }
    const height = Math.min(hop.floor * 0.6, 34 + Math.abs(hop.to - hop.from) * 0.14);
    const at = (t) => [hop.from + (hop.to - hop.from) * t, hop.floor - 12 - height * 4 * t * (1 - t)];
    // A tail of light that catches up once the ball has landed.
    for (let i = 14; i >= 0; i--) {
      const t = head - i * (0.035 + hop.glow * 0.025);
      if (t < 0 || t > 1) continue;
      const [x, y] = at(t);
      g.globalAlpha = (1 - i / 15) * (i ? 0.55 + hop.glow * 0.3 : 1);
      g.fillStyle = i ? '#ffe58a' : '#fffbe6';
      g.beginPath();
      g.arc(x, y, (7 + hop.glow * 3) * (1 - i / 22), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}

const SKY = ['#ffd23f', '#9fd3bf', '#ff7a6b', '#7cc4ff', '#f1f6ef'];
const RISE = 0.5; // seconds from launch to burst

/** Fireworks timed so that each one bursts as its note sounds. */
export class Fireworks {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.sparks = new Sparks();
    this.frame = 0;
  }

  size() {
    // clientWidth, because the app may be turned by CSS.
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * @param shots [{ at, x, y }] seconds, and 0..1 across and up the screen
   * @param clock () => seconds since the show began
   */
  start(shots, clock, onEnd) {
    this.stop();
    this.size();
    const end = shots.at(-1).at + 1.1;
    let next = 0;
    let ended = false;
    let last = performance.now();
    const loop = (now) => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = clock();
      this.g.clearRect(0, 0, this.w, this.h);
      while (next < shots.length && shots[next].at <= t) {
        const s = shots[next];
        this.pop(s.x * this.w, (1 - s.y) * this.h, SKY[next % SKY.length]);
        next++;
      }
      for (let i = next; i < shots.length && shots[i].at - RISE < t; i++) this.rocket(shots[i], t, SKY[i % SKY.length]);
      this.sparks.draw(this.g, dt);
      if (!ended && t >= end) { ended = true; onEnd(); }
      if (ended && !this.sparks.list.length) cancelAnimationFrame(this.frame);
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.sparks.clear();
    if (this.w) this.g.clearRect(0, 0, this.w, this.h);
  }

  pop(x, y, color) {
    this.sparks.burst(x, y, { count: 44, speed: this.h * 1.15, life: 1.3, size: 4, up: 40, streak: 0.09, colors: [color] });
    this.sparks.burst(x, y, { count: 14, speed: this.h * 0.5, life: 0.9, size: 5, up: 20, colors: ['#fffbe6'] });
  }

  rocket(shot, t, color) {
    for (let i = 0; i < 6; i++) {
      const p = 1 - (shot.at - t) / RISE - i * 0.05;
      if (p < 0) break;
      const eased = 1 - (1 - p) ** 2;
      this.g.globalAlpha = 1 - i / 6;
      this.g.fillStyle = color;
      this.g.beginPath();
      this.g.arc(shot.x * this.w, this.h - eased * shot.y * this.h, 4 - i * 0.5, 0, TAU);
      this.g.fill();
    }
    this.g.globalAlpha = 1;
  }
}

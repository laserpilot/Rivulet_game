// Particles — a small pooled, additive particle system for juice
// (wall-hit sparks, bonus bursts, near-miss embers). Frame-rate independent
// via dt60. All drawing assumes the virtual coordinate transform is active.

const MAX = 500;

export class ParticleSystem {
  constructor(p) {
    this.p = p;
    this.pool = [];
    for (let i = 0; i < MAX; i++) {
      this.pool.push({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, size: 1, drag: 0.9, grav: 0, r: 255, g: 255, b: 255 });
    }
    this.cursor = 0;
  }

  _next() {
    // Round-robin over the pool; reusing the oldest slot is fine for sparks.
    const part = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    return part;
  }

  // Emit a burst. opts: {count, color:[r,g,b], speed, spread(rad), dir(rad),
  // size, life, gravity, drag}. dir/spread aim the burst (default: all angles).
  burst(x, y, opts = {}) {
    const {
      count = 16, color = [255, 255, 255], speed = 6, spread = Math.PI * 2,
      dir = 0, size = 6, life = 40, gravity = 0, drag = 0.92,
    } = opts;
    for (let i = 0; i < count; i++) {
      const a = dir + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + 0.6 * Math.random());
      const part = this._next();
      part.x = x; part.y = y;
      part.vx = Math.cos(a) * s;
      part.vy = Math.sin(a) * s;
      part.size = size * (0.6 + 0.8 * Math.random());
      part.life = part.max = life * (0.6 + 0.6 * Math.random());
      part.drag = drag; part.grav = gravity;
      part.r = color[0]; part.g = color[1]; part.b = color[2];
    }
  }

  update(dt60) {
    for (const part of this.pool) {
      if (part.life <= 0) continue;
      part.x += part.vx * dt60;
      part.y += part.vy * dt60;
      part.vy += part.grav * dt60;
      part.vx *= Math.pow(part.drag, dt60);
      part.vy *= Math.pow(part.drag, dt60);
      part.life -= dt60;
    }
  }

  draw() {
    const p = this.p;
    p.push();
    p.blendMode(p.ADD);
    p.noStroke();
    for (const part of this.pool) {
      if (part.life <= 0) continue;
      const a = part.life / part.max;          // 1 -> 0
      p.fill(part.r, part.g, part.b, 230 * a);
      p.circle(part.x, part.y, part.size * (0.4 + 0.6 * a));
    }
    p.pop();
    p.blendMode(p.BLEND);
  }
}

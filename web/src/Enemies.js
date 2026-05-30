// Enemies — obstacles that ride inside a safe band and force the player to
// steer that finger around them without touching the wall. They spawn above
// the screen, scroll down with the river, and hold a position within their
// lane (with gentle drift) so there's always room to squeeze past.

import { VH } from "./Environment.js";
import { clamp } from "./util.js";

const SHIP_R = 28;             // ship collision radius
const START_LEVEL = 2;         // no enemies before this level
const MAX_ALIVE = 5;
const FADE_DIST = 80;          // fade in over the first N px on-screen

export class EnemyField {
  constructor(p) {
    this.p = p;
    this.reset();
  }

  reset() {
    this.enemies = [];
    this.spawnAccum = 0;
    this.level = 0;
  }

  setLevel(level) { this.level = level; }

  _interval() {
    // seconds between spawns; tightens with level.
    return clamp(2.6 - (this.level - START_LEVEL) * 0.2, 0.7, 2.6);
  }

  _spawn(env) {
    if (this.enemies.length >= MAX_ALIVE) return;
    const side = Math.random() < 0.5 ? "left" : "right";
    // Radius scales to the band so a gap to pass always remains.
    const radius = clamp(env.safeWidth * 0.3, 16, 40);
    this.enemies.push({
      side,
      baseFrac: 0.3 + Math.random() * 0.4,   // middle-ish of the band
      oscAmp: 0.06 + Math.random() * 0.12,
      oscPhase: Math.random() * Math.PI * 2,
      oscSpeed: 0.02 + Math.random() * 0.03,
      y: -40,
      x: 0,
      rot: Math.random() * Math.PI,
      spin: (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.04),
      radius,
      alive: true,
    });
  }

  update(dt60, env) {
    // Spawn.
    if (this.level >= START_LEVEL) {
      this.spawnAccum += dt60 / 60;
      if (this.spawnAccum >= this._interval()) {
        this.spawnAccum = 0;
        this._spawn(env);
      }
    }
    // Move + keep inside the lane.
    const speed = env.speedAdv;
    for (const e of this.enemies) {
      e.y += speed * dt60;
      e.oscPhase += e.oscSpeed * dt60;
      e.rot += e.spin * dt60;
      const frac = clamp(e.baseFrac + e.oscAmp * Math.sin(e.oscPhase), 0.12, 0.88);
      const band = env.bandAt(e.side, e.y);
      e.x = band.wallX + (band.innerX - band.wallX) * frac;
      if (e.y > VH + 60) e.alive = false;
    }
    this.enemies = this.enemies.filter((e) => e.alive);
  }

  // True if a ship at pt (center) on `side` is touching any enemy.
  collide(pt, side) {
    if (!pt || pt.y < -100) return false;
    for (const e of this.enemies) {
      if (e.side !== side) continue;
      const dx = pt.x - e.x, dy = pt.y - e.y;
      const r = e.radius + SHIP_R;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  draw() {
    const p = this.p;
    p.push();
    p.blendMode(p.ADD);
    for (const e of this.enemies) {
      const fade = clamp(e.y / FADE_DIST, 0, 1);          // fade in at the top
      const pulse = 0.7 + 0.3 * Math.sin(this.p.millis() * 0.012 + e.oscPhase);
      p.push();
      p.translate(e.x, e.y);
      p.rotate(e.rot);
      p.noStroke();
      // Hot danger glow (red-orange), readable over any level hue.
      for (let g = 3; g >= 1; g--) {
        p.fill(255, 90, 50, 40 * fade * pulse);
        this._spike(0, 0, e.radius + g * 8);
      }
      p.fill(255, 200, 150, 230 * fade);
      this._spike(0, 0, e.radius * 0.7);
      p.pop();
    }
    p.pop();
    p.blendMode(p.BLEND);
  }

  _spike(cx, cy, r) {
    const p = this.p;
    // 3-point star (echoes the original's triangle enemy).
    p.beginShape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      p.vertex(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    p.endShape(p.CLOSE);
  }
}

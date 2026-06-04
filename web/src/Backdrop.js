// Backdrop — a parallax depth field (drifting dots) plus an ambient hue wash,
// drawn in virtual space behind the rivers. surge() briefly accelerates the
// field for level-transition punch.

import { VW, VH } from "./Environment.js";

const DOTS = 90;
const MOTES = 28; // near "flow" layer drifting down the center channel for depth

export class Backdrop {
  constructor(p) {
    this.p = p;
    this.dots = [];
    for (let i = 0; i < DOTS; i++) {
      this.dots.push({
        x: Math.random() * VW,
        y: Math.random() * VH,
        z: 0.15 + 0.85 * Math.random(), // depth: 0 far .. 1 near
      });
    }
    // Flow motes — a faster, brighter near-layer biased toward the horizontal
    // center, so they read as current moving down the channel. Drawn behind the
    // rivers, so the rails mask them as the channel sweeps (peek-through depth).
    this.motes = [];
    for (let i = 0; i < MOTES; i++) this.motes.push(this._spawnMote(Math.random() * VH));
    this.surgeT = 0;
  }

  _spawnMote(y) {
    return {
      x: VW / 2 + (Math.random() - 0.5) * VW * 0.6, // central band
      y,
      z: 0.45 + 0.55 * Math.random(), // nearer than the far dots
      tw: Math.random() * 6.28, // twinkle phase
    };
  }

  surge() { this.surgeT = 1; }

  update(dt60) {
    this.surgeT = Math.max(0, this.surgeT - 0.03 * dt60);
    const boost = 1 + this.surgeT * 5;
    for (const d of this.dots) {
      d.y += (0.3 + d.z * 1.4) * boost * dt60;
      if (d.y > VH) { d.y -= VH; d.x = Math.random() * VW; }
    }
    for (const m of this.motes) {
      m.y += (1.4 + m.z * 3.0) * boost * dt60; // faster than the far dots
      if (m.y > VH + 8) Object.assign(m, this._spawnMote(-8));
    }
  }

  // tint: [r,g,b] level color for the ambient wash + dot tint.
  draw(tint) {
    const p = this.p;
    p.push();
    p.blendMode(p.ADD);
    p.noStroke();

    // Ambient hue wash — a soft central glow that colors the whole world.
    const amb = 0.06 + 0.03 * this.surgeT;
    p.fill(tint[0] * amb, tint[1] * amb, tint[2] * amb, 255);
    p.ellipse(VW / 2, VH / 2, VW * 1.3, VH * 1.6);

    // Parallax dots — nearer (higher z) dots are larger and brighter.
    for (const d of this.dots) {
      const b = 30 + 120 * d.z;
      p.fill(b + tint[0] * 0.15, b + tint[1] * 0.15, b + tint[2] * 0.15, 70 * d.z + 40 * this.surgeT);
      p.circle(d.x, d.y, 1 + 2.6 * d.z + 2 * this.surgeT * d.z);
    }

    // Flow motes — slightly elongated downward (motion smear) and level-tinted,
    // reading as current. Brighter/larger than the far dots for parallax depth,
    // with a gentle per-mote twinkle so they shimmer rather than sit invisible.
    const now = p.millis();
    for (const m of this.motes) {
      const tw = 0.6 + 0.4 * Math.sin(now * 0.005 + m.tw);
      const a = (78 + 110 * m.z) * (1 + 0.4 * this.surgeT) * tw;
      p.fill(165 + tint[0] * 0.35, 190 + tint[1] * 0.35, 210 + tint[2] * 0.35, a);
      const w = 1.8 + 3.0 * m.z;
      const h = w * (2.6 + 2 * this.surgeT); // streak with the flow
      p.ellipse(m.x, m.y, w, h);
    }

    p.pop();
    p.blendMode(p.BLEND);
  }
}

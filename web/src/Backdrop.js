// Backdrop — a parallax depth field (drifting dots) plus an ambient hue wash,
// drawn in virtual space behind the rivers. surge() briefly accelerates the
// field for level-transition punch.

import { VW, VH } from "./Environment.js";

const DOTS = 90;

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
    this.surgeT = 0;
  }

  surge() { this.surgeT = 1; }

  update(dt60) {
    this.surgeT = Math.max(0, this.surgeT - 0.03 * dt60);
    const boost = 1 + this.surgeT * 5;
    for (const d of this.dots) {
      d.y += (0.3 + d.z * 1.4) * boost * dt60;
      if (d.y > VH) { d.y -= VH; d.x = Math.random() * VW; }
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

    p.pop();
    p.blendMode(p.BLEND);
  }
}

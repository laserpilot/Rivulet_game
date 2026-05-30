// Player — the two triangle "ships" drawn at the (lead-offset) finger points.
// Port of the triangle rendering in Elements.mm; vector-drawn with an additive
// glow, fading motion trails, and a near-miss flare when hugging a wall.

const SIZE = 46;       // triangle half-extent (virtual px)
const TRAIL = 14;      // trail history length

export class Player {
  constructor(p) {
    this.p = p;
    this.shake = 0;
    this.trailL = [];
    this.trailR = [];
  }

  // leftPt / rightPt: ship centers in virtual coords (lead offset already applied).
  // tint: [r,g,b] from Environment.getLevelColor(). *Risk: 0..1 wall proximity.
  draw(leftPt, rightPt, tint, leftHit, rightHit, leftRisk = 0, rightRisk = 0) {
    const p = this.p;
    const anyHit = leftHit || rightHit;
    this.shake = Math.min(1, Math.max(0, this.shake + (anyHit ? 0.08 : -0.05)));

    this._record(this.trailL, leftPt);
    this._record(this.trailR, rightPt);

    p.push();
    p.blendMode(p.ADD);
    this._trail(this.trailL, +1, tint);
    this._trail(this.trailR, -1, tint);
    // Left ship points right (toward the gap); right ship points left.
    this._tri(leftPt, +1, tint, leftHit, leftRisk);
    this._tri(rightPt, -1, tint, rightHit, rightRisk);
    p.pop();
    p.blendMode(p.BLEND);
  }

  _record(trail, pt) {
    if (!pt || pt.y < -100) { trail.length = 0; return; } // hidden -> no streak
    trail.push({ x: pt.x, y: pt.y });
    if (trail.length > TRAIL) trail.shift();
  }

  _trail(trail, dir, tint) {
    const p = this.p;
    p.noStroke();
    for (let i = 0; i < trail.length - 1; i++) {
      const a = (i / trail.length);          // 0 oldest -> ~1 newest
      const s = SIZE * (0.25 + 0.5 * a);
      p.fill(tint[0], tint[1], tint[2], 60 * a);
      this._shape(trail[i].x, trail[i].y, dir, s);
    }
  }

  _tri(pt, dir, tint, hit, risk) {
    const p = this.p;
    if (!pt || pt.y < -100) return;
    const jitter = this.shake * 6;
    const jx = jitter * (Math.sin(p.millis() * 0.09) || 0);
    const jy = jitter * (Math.cos(p.millis() * 0.11) || 0);
    const cx = pt.x + jx, cy = pt.y + jy;

    // Near-miss flare: warm pulse that intensifies toward the wall.
    if (risk > 0.15) {
      const pulse = 0.6 + 0.4 * Math.sin(p.millis() * 0.03);
      const rr = risk * pulse;
      const fc = [255, 200 - 120 * risk, 60]; // white-yellow -> orange as risk rises
      p.fill(fc[0], fc[1], fc[2], 70 * rr);
      this._shape(cx, cy, dir, SIZE + 22 + 30 * rr);
    }

    const col = hit ? [255, 60, 60] : [255, 255, 255];
    const glow = hit ? [255, 40, 40] : tint;

    // Soft outer glow.
    p.noStroke();
    for (let g = 3; g >= 1; g--) {
      p.fill(glow[0], glow[1], glow[2], 26);
      this._shape(cx, cy, dir, SIZE + g * 7);
    }
    // Core triangle.
    p.fill(col[0], col[1], col[2], 235);
    this._shape(cx, cy, dir, SIZE);
  }

  _shape(cx, cy, dir, s) {
    const p = this.p;
    // Isosceles arrowhead: apex toward the river gap, flat base outward.
    p.beginShape();
    p.vertex(cx + dir * s, cy);          // apex (points inward)
    p.vertex(cx - dir * s * 0.7, cy - s * 0.85);
    p.vertex(cx - dir * s * 0.7, cy + s * 0.85);
    p.endShape(p.CLOSE);
  }
}

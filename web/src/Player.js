// Player — the two triangle "ships" drawn at the (lead-offset) finger points.
// Port of the triangle rendering in Elements.mm; vector-drawn with an additive
// glow instead of the original PNG sprites.

const SIZE = 46; // triangle half-extent (virtual px)

export class Player {
  constructor(p) {
    this.p = p;
    this.shake = 0;
  }

  // leftPt / rightPt: ship centers in virtual coords (lead offset already applied).
  // tint: [r,g,b] from Environment.getLevelColor(). leftHit/rightHit: bool.
  draw(leftPt, rightPt, tint, leftHit, rightHit) {
    const p = this.p;
    const anyHit = leftHit || rightHit;
    this.shake = Math.max(0, this.shake + (anyHit ? 0.08 : -0.05));
    this.shake = Math.min(this.shake, 1);

    p.push();
    p.blendMode(p.ADD);
    // Left ship points right (toward the gap); right ship points left.
    this._tri(leftPt, +1, tint, leftHit);
    this._tri(rightPt, -1, tint, rightHit);
    p.pop();
    p.blendMode(p.BLEND);
  }

  _tri(pt, dir, tint, hit) {
    const p = this.p;
    if (!pt) return;
    const jitter = this.shake * 6;
    const jx = jitter * (Math.sin(p.millis() * 0.09) || 0);
    const jy = jitter * (Math.cos(p.millis() * 0.11) || 0);
    const cx = pt.x + jx, cy = pt.y + jy;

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

// Player — the two triangle "ships". Tips point OUTWARD (away from the channel),
// connected by a bundle of lines whose count = health (the legacy indicator:
// the bundle thins as you take damage). Plus fading motion trails, a near-miss
// flare, and a soft "in-safe" pulse ring.

const SIZE = 46;       // triangle half-extent (virtual px)
const TRAIL = 14;      // trail history length

const lerp = (a, b, k) => a + (b - a) * k;
const mix = (c1, c2, k) => [lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k)];

export class Player {
  constructor(p) {
    this.p = p;
    this.shake = 0;
    this.trailL = [];
    this.trailR = [];
    this.leftSafeC = 0;
    this.rightSafeC = 0;
  }

  // leftPt/rightPt: ship centers (lead offset already applied). tint: level color.
  // *Risk: 0..1 wall proximity. healthFrac: 0..1. *Safe: in-safe-zone booleans.
  draw(leftPt, rightPt, tint, leftHit, rightHit, leftRisk = 0, rightRisk = 0, healthFrac = 1, leftSafe = false, rightSafe = false) {
    const p = this.p;
    const anyHit = leftHit || rightHit;
    this.shake = Math.min(1, Math.max(0, this.shake + (anyHit ? 0.08 : -0.05)));
    this.leftSafeC = Math.min(1, Math.max(0, this.leftSafeC + (leftSafe ? 0.08 : -0.06)));
    this.rightSafeC = Math.min(1, Math.max(0, this.rightSafeC + (rightSafe ? 0.08 : -0.06)));

    this._record(this.trailL, leftPt);
    this._record(this.trailR, rightPt);

    p.push();
    p.blendMode(p.ADD);
    this._trail(this.trailL, -1, tint);
    this._trail(this.trailR, +1, tint);
    p.pop();

    // Connector bundle (health indicator) — solid lines, drawn normally.
    this._connector(leftPt, rightPt, tint, healthFrac);

    p.push();
    p.blendMode(p.ADD);
    this._ship(leftPt, -1, tint, leftHit, leftRisk, this.leftSafeC);  // left tip points left
    this._ship(rightPt, +1, tint, rightHit, rightRisk, this.rightSafeC); // right tip points right
    p.pop();
    p.blendMode(p.BLEND);
  }

  _record(trail, pt) {
    if (!pt || pt.y < -100) { trail.length = 0; return; }
    trail.push({ x: pt.x, y: pt.y });
    if (trail.length > TRAIL) trail.shift();
  }

  _trail(trail, dir, tint) {
    const p = this.p;
    p.noStroke();
    for (let i = 0; i < trail.length - 1; i++) {
      const a = i / trail.length;
      p.fill(tint[0], tint[1], tint[2], 55 * a);
      this._shape(trail[i].x, trail[i].y, dir, SIZE * (0.25 + 0.5 * a));
    }
  }

  // The bundle of lines between the ships. Line count tracks health (5 -> 1),
  // so the bundle visibly thins as you take damage. Color leans to the level
  // tint when both fingers are safe.
  _connector(a, b, tint, healthFrac) {
    const p = this.p;
    if (!a || !b || a.y < -100 || b.y < -100) return;
    const n = Math.max(1, Math.round(1 + 4 * Math.max(0, Math.min(1, healthFrac))));
    const spacing = 9;
    const ax = a.x + SIZE * 0.6, ay = a.y;   // start at the inner (channel-facing) base
    const bx = b.x - SIZE * 0.6, by = b.y;
    const safeMix = Math.min(this.leftSafeC, this.rightSafeC);
    const col = mix([235, 235, 235], tint, 0.55 * safeMix);
    p.push();
    p.stroke(col[0], col[1], col[2], 220);
    p.strokeWeight(3);
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * spacing;
      p.line(ax, ay + off, bx, by + off);
    }
    p.pop();
  }

  _ship(pt, dir, tint, hit, risk, safeC) {
    const p = this.p;
    if (!pt || pt.y < -100) return;
    const jitter = this.shake * 6;
    const cx = pt.x + jitter * (Math.sin(p.millis() * 0.09) || 0);
    const cy = pt.y + jitter * (Math.cos(p.millis() * 0.11) || 0);

    // In-safe pulse ring.
    if (safeC > 0.05) {
      const r = SIZE + 16 + 6 * Math.sin(p.millis() * 0.012);
      p.noFill();
      p.stroke(tint[0], tint[1], tint[2], 90 * safeC);
      p.strokeWeight(3);
      p.circle(cx, cy, r * 2);
      p.noStroke();
    }

    // Near-miss flare (warm, intensifies toward the wall).
    if (risk > 0.15) {
      const rr = risk * (0.6 + 0.4 * Math.sin(p.millis() * 0.03));
      p.fill(255, 200 - 120 * risk, 60, 70 * rr);
      this._shape(cx, cy, dir, SIZE + 22 + 30 * rr);
    }

    const col = hit ? [255, 60, 60] : [255, 255, 255];
    const glow = hit ? [255, 40, 40] : tint;
    p.noStroke();
    for (let g = 3; g >= 1; g--) {
      p.fill(glow[0], glow[1], glow[2], 26);
      this._shape(cx, cy, dir, SIZE + g * 7);
    }
    p.fill(col[0], col[1], col[2], 235);
    this._shape(cx, cy, dir, SIZE);
  }

  // dir = -1 for the LEFT ship, +1 for the RIGHT ship. Tip points OUTWARD
  // (left ship tip points left), flat base faces the channel.
  _shape(cx, cy, dir, s) {
    const p = this.p;
    p.beginShape();
    p.vertex(cx + dir * s, cy);              // apex, pointing outward
    p.vertex(cx - dir * s * 0.7, cy - s * 0.85);
    p.vertex(cx - dir * s * 0.7, cy + s * 0.85);
    p.endShape(p.CLOSE);
  }
}

// Environment — the two procedurally-generated rivers.
// Port of Environment.mm. Each side has an outer wall (danger) and an inner
// "safe band". Shape comes from a scrolling Perlin-noise array; levels escalate
// noise/speed/width/offsets and cycle the neon hue.

import { signedNoise, Tween, clamp } from "./util.js";
import { levelTarget } from "./levels.js";

export const VW = 1136; // virtual width  (landscape)
export const VH = 640;  // virtual height
const N = 500;          // noise samples per side (nLeftNoise / nRightNoise)
const NOISE_STEP = 0.4; // fixed value-scale (the original's noiseStep member)
const NUM_WALLS = 9;    // layered offset copies for the depth/parallax look

// HSV(0-360, 0-1, 0-1) -> [r,g,b] 0-255. Avoids fighting p5's global colorMode.
function hsv(h, s, v) {
  h = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export class Environment {
  constructor(p) {
    this.p = p;
    this.leftNoise = new Float32Array(N);
    this.rightNoise = new Float32Array(N);
    this.leftCursor = 10.0;
    this.rightCursor = 50.0;

    // Live values (tweened toward each level's targets).
    const L0 = levelTarget(0);
    this.noiseAmt = L0.noiseAmt;
    this.noiseAmpl = L0.noiseAmpl;
    this.speedAdv = L0.speedAdv;
    this.safeWidth = L0.safeWidth;
    this.leftOffset = L0.leftOffset;
    this.rightOffset = L0.rightOffset;
    this.hue = L0.hue;
    this.reverse = false;

    this.tw = {
      noiseAmt: new Tween(), noiseAmpl: new Tween(), speedAdv: new Tween(),
      safeWidth: new Tween(), leftOffset: new Tween(), rightOffset: new Tween(),
      hue: new Tween(),
    };

    this.level = 0;
    this.prevLevel = -1;
    this.scrollAccum = 0;

    // Hit/safe fade counters (animation), 0..1.
    this.leftHitC = 0; this.rightHitC = 0;
    this.leftSafeC = 0; this.rightSafeC = 0;

    // Built geometry (filled each frame).
    this.wallL = []; this.innerL = [];
    this.wallR = []; this.innerR = [];
  }

  setLevel(level) {
    this.level = level;
    if (level === this.prevLevel) return;
    this.prevLevel = level;
    const t = levelTarget(level);
    const ms = 4000;
    this.tw.noiseAmt.set(this.noiseAmt, t.noiseAmt, ms);
    this.tw.noiseAmpl.set(this.noiseAmpl, t.noiseAmpl, ms);
    this.tw.speedAdv.set(this.speedAdv, t.speedAdv, ms);
    this.tw.safeWidth.set(this.safeWidth, t.safeWidth, ms);
    this.tw.leftOffset.set(this.leftOffset, t.leftOffset, ms);
    this.tw.rightOffset.set(this.rightOffset, t.rightOffset, ms);
    // Tween hue the short way around the wheel.
    let dh = ((t.hue - this.hue + 540) % 360) - 180;
    this.tw.hue.set(this.hue, this.hue + dh, ms);
    this.reverse = t.reverse;
  }

  update(dt60) {
    // Advance tweens toward the current level's targets.
    this.noiseAmt = this.tw.noiseAmt.update(dt60);
    this.noiseAmpl = this.tw.noiseAmpl.update(dt60);
    this.speedAdv = this.tw.speedAdv.update(dt60);
    this.safeWidth = this.tw.safeWidth.update(dt60);
    this.leftOffset = this.tw.leftOffset.update(dt60);
    this.rightOffset = this.tw.rightOffset.update(dt60);
    this.hue = this.tw.hue.update(dt60);

    // Scroll: shift the noise arrays one slot per 60fps-frame, accumulating
    // fractional steps so the speed is frame-rate independent.
    this.scrollAccum += dt60;
    let steps = Math.floor(this.scrollAccum);
    this.scrollAccum -= steps;
    steps = Math.min(steps, 6); // guard against huge dt after a stall
    for (let s = 0; s < steps; s++) this._shiftOnce();

    this._buildGeometry();
  }

  _shiftOnce() {
    const p = this.p;
    const ln = this.leftNoise, rn = this.rightNoise;
    if (!this.reverse) {
      for (let i = N - 1; i > 0; i--) ln[i] = ln[i - 1];
      ln[0] = NOISE_STEP * signedNoise(p, this.leftCursor);
      for (let i = N - 1; i > 0; i--) rn[i] = rn[i - 1];
      rn[0] = NOISE_STEP * signedNoise(p, this.rightCursor);
    } else {
      for (let i = 0; i < N - 1; i++) ln[i] = ln[i + 1];
      ln[N - 1] = NOISE_STEP * signedNoise(p, this.leftCursor);
      for (let i = 0; i < N - 1; i++) rn[i] = rn[i + 1];
      rn[N - 1] = NOISE_STEP * signedNoise(p, this.rightCursor);
    }
    this.leftCursor += this.noiseAmt;
    this.rightCursor += this.noiseAmt;
  }

  _buildGeometry() {
    this.wallL.length = 0; this.innerL.length = 0;
    this.wallR.length = 0; this.innerR.length = 0;
    const sa = Math.max(0.5, this.speedAdv);
    for (let i = 0; i < N - 1; i++) {
      const py = Math.abs(((i / N) * (VH + 20)) * sa);
      if (py > VH + 10) break;
      const pxL = this.leftOffset - this.noiseAmpl * this.leftNoise[i];
      const pxR = this.rightOffset - this.noiseAmpl * this.rightNoise[i];
      this.wallL.push({ x: pxL, y: py });
      this.innerL.push({ x: pxL + this.safeWidth, y: py });
      this.wallR.push({ x: pxR, y: py });
      this.innerR.push({ x: pxR - this.safeWidth, y: py });
    }
  }

  // --- Collision polygons (closed against the screen edge, like ofPolyline) ---
  getLeftWall()  { return this._closed(this.wallL, 0); }
  getLeftSafe()  { return this._closed(this.innerL, 0); }
  getRightWall() { return this._closed(this.wallR, VW); }
  getRightSafe() { return this._closed(this.innerR, VW); }

  _closed(pts, edgeX) {
    if (pts.length < 2) return [];
    const bottom = pts[pts.length - 1].y;
    return [{ x: edgeX, y: 0 }, ...pts, { x: edgeX, y: bottom }];
  }

  getLevelColor() { return hsv(this.hue, 0.7, 1.0); }

  // ---------------------------------------------------------------- rendering
  draw(leftSafe, rightSafe, leftHit, rightHit) {
    const p = this.p;
    // Fade counters
    this.leftSafeC = clamp(this.leftSafeC + (leftSafe ? 0.05 : -0.04), 0, 1);
    this.rightSafeC = clamp(this.rightSafeC + (rightSafe ? 0.05 : -0.04), 0, 1);
    this.leftHitC = clamp(this.leftHitC + (leftHit ? 0.3 : -0.06), 0, 1);
    this.rightHitC = clamp(this.rightHitC + (rightHit ? 0.3 : -0.06), 0, 1);

    const lc = this.getLevelColor();
    const t = p.millis() / 1000;

    // Stippled cross-lines between the two rivers (every 3rd row).
    p.push();
    p.stroke(70, 70, 80);
    p.strokeWeight(1);
    const n = Math.min(this.wallL.length, this.wallR.length);
    for (let i = 0; i < n; i += 3) {
      const a = this.innerL[i], b = this.innerR[i];
      if (a && b) p.line(a.x, a.y, b.x, b.y);
    }
    p.pop();

    p.push();
    p.blendMode(p.ADD);
    this._drawSide(this.wallL, this.innerL, this.leftSafeC, this.leftHitC, lc, t, true);
    this._drawSide(this.wallR, this.innerR, this.rightSafeC, this.rightHitC, lc, t, false);
    p.pop();
    p.blendMode(p.BLEND);

    // Mask drawing artifacts at top/bottom (original drew black bars).
    p.noStroke();
    p.fill(0);
    p.rect(-5, -5, VW + 20, 7);
    p.rect(-20, VH - 3, VW + 40, 30);
  }

  _drawSide(wall, inner, safeC, hitC, lc, t, isLeft) {
    const p = this.p;
    if (wall.length < 2) return;

    // 1) Safe-band fill — a triangle strip between wall and inner edge with a
    //    shimmer. Brighter + level-tinted when the player is in the safe zone.
    const shimmer = 0.55 + 0.45 * Math.sin(3.5 * t);
    const baseV = 0.18 + 0.22 * shimmer;          // dim idle glow
    const v = baseV + safeC * 0.6;                // brighten when safe
    p.noStroke();
    p.fill(lc[0] * v, lc[1] * v, lc[2] * v, 200);
    p.beginShape(p.TRIANGLE_STRIP);
    for (let i = 0; i < wall.length; i++) {
      p.vertex(wall[i].x, wall[i].y);
      p.vertex(inner[i].x, inner[i].y);
    }
    p.endShape();

    // 2) Layered wall lines — offset copies fading outward for depth.
    for (let k = 0; k < NUM_WALLS; k++) {
      const off = (isLeft ? -1 : 1) * (k * (k / NUM_WALLS) * 50 + k * 10);
      const fade = 1 - k / NUM_WALLS;
      if (hitC > 0.01) {
        const flash = 0.5 + 0.5 * Math.sin(50 * t);
        p.stroke(255 * fade * (0.6 + 0.4 * flash) * (0.4 + 0.6 * hitC), 30 * fade, 30 * fade);
      } else {
        p.stroke(255 * fade, 255 * fade, 255 * fade);
      }
      p.strokeWeight(k === 0 ? 3 : 2);
      p.noFill();
      p.beginShape();
      for (let i = 0; i < wall.length; i++) p.vertex(wall[i].x + off, wall[i].y);
      p.endShape();
    }

    // 3) Inner safe edge — bright crisp line, pops when safe.
    const eb = safeC > 0.5 ? 255 : 150;
    p.stroke(eb, eb, eb);
    p.strokeWeight(safeC > 0.5 ? 5 : 3);
    p.noFill();
    p.beginShape();
    for (let i = 0; i < inner.length; i++) p.vertex(inner[i].x, inner[i].y);
    p.endShape();
  }
}

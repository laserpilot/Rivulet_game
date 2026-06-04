// Environment — the two procedurally-generated rivers.
// Port of Environment.mm. Each side has an outer wall (danger) and an inner
// "safe band". Shape comes from a scrolling Perlin-noise array; levels escalate
// noise/speed/width/offsets and cycle the neon hue.

import { signedNoise, Tween, clamp, map } from "./util.js";
import { levelTarget } from "./levels.js";
import { Director } from "./Director.js";

// Virtual height is fixed; virtual WIDTH adapts to the device aspect ratio so the
// canvas fills modern (wider) phones instead of pillar-boxing to a 2015-era 16:9.
// 1136 (iPhone 6-era) is the floor so it never gets narrower than the original.
export let VW = 1136;   // virtual width  (landscape) — see setVirtualWidth()
export const VH = 640;  // virtual height
export const VW_MIN = 1136;
export const VW_MAX = 1700; // cap so ultra-wide screens don't stretch the HUD absurdly
export function setVirtualWidth(w) {
  VW = Math.round(Math.max(VW_MIN, Math.min(VW_MAX, w)));
}
const N = 500;          // noise samples per side (nLeftNoise / nRightNoise)
const NOISE_STEP = 0.4; // fixed value-scale (the original's noiseStep member)
const NUM_WALLS = 9;    // layered offset copies for the depth/parallax look
const MIN_CHANNEL = 150; // guaranteed gap between the two rivers (center play area)
const STRIPES = 6;      // sub-ribbons per safe band (flowing-current look)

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
    // Scroll buffers now store the final lane FRACTION (0..1) per row, fed by the
    // Director (noise gate or authored set-piece). 0.5 = centered.
    this.fracL = new Float32Array(N).fill(0.5);
    this.fracR = new Float32Array(N).fill(0.5);
    // Trick-zone tag per scroll row (0 = none, >0 = a tagged band), scrolled in
    // lock-step with fracL/fracR by the Director's headZone.
    this.zoneTag = new Float32Array(N).fill(0);
    this.leftCursor = 10.0;
    this.rightCursor = 50.0;
    this.director = new Director();
    // Monotonic count of cleanly-cleared set-pieces. The Director's
    // pieceJustCleared is a per-sample flag and update() may step the scroll
    // several times per frame, so we latch clears into a counter the game loop
    // reads by delta (Phase 2 combo hook).
    this.pieceClears = 0;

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
    this.exhale = 0; // 0..1 exhale super-state: streams merge into one wide channel

    // Mode difficulty modifiers (easy = wider/slower, hard = narrower/faster).
    this.modeSpeedMul = 1;
    this.modeWidthMul = 1;

    // Hit/safe fade counters (animation), 0..1.
    this.leftHitC = 0; this.rightHitC = 0;
    this.leftSafeC = 0; this.rightSafeC = 0;

    // Built geometry (filled each frame).
    this.wallL = []; this.innerL = [];
    this.wallR = []; this.innerR = [];
  }

  setMode(mode) {
    if (mode === "easy") { this.modeSpeedMul = 0.85; this.modeWidthMul = 1.4; this.director.setZoneScale(1.0); }
    else if (mode === "hard") { this.modeSpeedMul = 1.15; this.modeWidthMul = 0.82; this.director.setZoneScale(0.6); }
    else { this.modeSpeedMul = 1; this.modeWidthMul = 1; this.director.setZoneScale(0.7); }
  }

  setLevel(level) {
    this.level = level;
    this.director.setLevel(level);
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
    const out = this.director.next(this); // {fracL, fracR}; advances noise cursors via gateSample
    if (this.director.pieceJustCleared) this.pieceClears++;
    const fl = this.fracL, fr = this.fracR, zt = this.zoneTag;
    const hz = this.director.headZone;
    if (!this.reverse) {
      for (let i = N - 1; i > 0; i--) { fl[i] = fl[i - 1]; fr[i] = fr[i - 1]; zt[i] = zt[i - 1]; }
      fl[0] = out.fracL; fr[0] = out.fracR; zt[0] = hz;
    } else {
      for (let i = 0; i < N - 1; i++) { fl[i] = fl[i + 1]; fr[i] = fr[i + 1]; zt[i] = zt[i + 1]; }
      fl[N - 1] = out.fracL; fr[N - 1] = out.fracR; zt[N - 1] = hz;
    }
  }

  // Sub-row scroll offset (same as _buildGeometry) so zone visuals/queries glide
  // smoothly with the walls instead of juddering under slow-mo.
  _sub() { return (this.reverse ? -1 : 1) * this.scrollAccum; }

  // Screen-y of scroll row i (matches _buildGeometry's py mapping).
  _rowY(i) {
    const sa = Math.max(0.5, this.speedAdv * this.modeSpeedMul);
    return ((i + this._sub()) / N) * (VH + 20) * sa;
  }

  // Trick-zone tag at screen-y (nearest row); 0 if no band is there.
  zoneAt(y) {
    const sa = Math.max(0.5, this.speedAdv * this.modeSpeedMul);
    let i = Math.round((y * N) / ((VH + 20) * sa) - this._sub());
    if (i < 0) i = 0; else if (i > N - 1) i = N - 1;
    return this.zoneTag[i];
  }

  // Screen-y extent {yTop, yBot, trick} of the on-screen trick band, or null.
  // `trick` is the band's tag (trick id) for telegraphing which gesture is coming.
  zoneBandExtent() {
    let yTop = Infinity, yBot = -Infinity, trick = 0, found = false;
    for (let i = 0; i < N; i++) {
      if (this.zoneTag[i] > 0) {
        const py = this._rowY(i);
        if (py > VH + 30) break;
        found = true;
        trick = this.zoneTag[i];
        if (py < yTop) yTop = py;
        if (py > yBot) yBot = py;
      }
    }
    return found ? { yTop, yBot, trick } : null;
  }

  resetZones() { this.zoneTag.fill(0); }

  // Sweep amplitude grows with the level's noiseAmpl (gentle/centered early,
  // full-canvas sweep later). Kept <= 1 so the gate fraction needs no clamping.
  _amp() { return clamp(map(this.noiseAmpl, 300, 1200, 0.4, 1.0), 0.2, 1.0); }

  // The noise "gate": original behaviour, now expressed as a lane fraction.
  // (NOISE_STEP cancels out: 0.5 + 0.5 * (NOISE_STEP*n / NOISE_STEP) * amp.)
  gateSample() {
    const amp = this._amp();
    const fL = clamp(0.5 + 0.5 * signedNoise(this.p, this.leftCursor) * amp, 0, 1);
    const fR = clamp(0.5 + 0.5 * signedNoise(this.p, this.rightCursor) * amp, 0, 1);
    this.leftCursor += this.noiseAmt;
    this.rightCursor += this.noiseAmt;
    return { fracL: fL, fracR: fR };
  }

  _buildGeometry() {
    this.wallL.length = 0; this.innerL.length = 0;
    this.wallR.length = 0; this.innerR.length = 0;
    const sa = Math.max(0.5, this.speedAdv * this.modeSpeedMul);

    // Sub-row scroll offset: slide the whole field by the pending fractional row
    // so motion stays continuous BETWEEN the integer buffer shifts. Without this,
    // slow-mo (which only shifts a row every few frames) reads as a framerate
    // stutter rather than smooth slow motion.
    const sub = (this.reverse ? -1 : 1) * this.scrollAccum;

    // Band width, clamped so two bands + the min channel always fit on-screen.
    const W = clamp(this.safeWidth * this.modeWidthMul, 40, (VW - MIN_CHANNEL) / 2 - 10);
    const leftWallMax = VW - 2 * W - MIN_CHANNEL; // keeps the right band on-screen

    for (let i = 0; i < N - 1; i++) {
      const py = Math.abs((((i + sub) / N) * (VH + 20)) * sa);
      if (py > VH + 10) break;

      // Lane fractions in [0,1] (from the Director: noise gate or set-piece).
      // During the exhale, ease both bands to the outer walls (tL->0, tR->1) so
      // the center channel opens into one wide calm corridor — the release.
      const ex = this.exhale;
      const tL = ex > 0 ? this.fracL[i] * (1 - ex) : this.fracL[i];
      const tR = ex > 0 ? this.fracR[i] * (1 - ex) + ex : this.fracR[i];

      // Left river occupies [wallLx, wallLx + W], wallLx in [0, leftWallMax].
      const wallLx = tL * leftWallMax;
      const innerLx = wallLx + W;
      // Right river is derived from the left so the center channel is always
      // >= MIN_CHANNEL and the right wall never passes the screen edge.
      const roomForRight = VW - W - (innerLx + MIN_CHANNEL); // >= 0 by construction
      const innerRx = innerLx + MIN_CHANNEL + tR * roomForRight;
      const wallRx = innerRx + W;

      this.wallL.push({ x: wallLx, y: py });
      this.innerL.push({ x: innerLx, y: py });
      this.wallR.push({ x: wallRx, y: py });
      this.innerR.push({ x: innerRx, y: py });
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

  // Interpolate an ordered (by y) point list's x at a given y.
  _interpX(pts, y, fallback) {
    if (pts.length < 2) return fallback;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].y >= y) {
        const a = pts[i - 1], b = pts[i];
        const t = (y - a.y) / ((b.y - a.y) || 1);
        return a.x + (b.x - a.x) * t;
      }
    }
    return pts[pts.length - 1].x;
  }

  // Wall x at a given y. Used for near-miss proximity. side: 'left' | 'right'.
  wallXAt(side, y) {
    const pts = side === "left" ? this.wallL : this.wallR;
    return this._interpX(pts, y, side === "left" ? 0 : VW);
  }

  // Wall + inner-edge x at a given y, for placing things inside a lane.
  bandAt(side, y) {
    const isL = side === "left";
    return {
      wallX: this._interpX(isL ? this.wallL : this.wallR, y, isL ? 0 : VW),
      innerX: this._interpX(isL ? this.innerL : this.innerR, y, isL ? this.safeWidth : VW - this.safeWidth),
    };
  }

  // Convert a set-piece's (center, width) in [0,1] to gate fractions, using the
  // same containment as the noise. center = channel center across the screen,
  // width = channel width (0 = MIN_CHANNEL pinch, 1 = widest that still fits).
  // Lets pieces drive clean opposite-direction (converge/diverge) motion.
  fracFromCenterWidth(center, width) {
    const W = clamp(this.safeWidth * this.modeWidthMul, 40, (VW - MIN_CHANNEL) / 2 - 10);
    const leftWallMax = VW - 2 * W - MIN_CHANNEL;
    const maxCw = VW - 2 * W;
    const Cw = clamp(MIN_CHANNEL + clamp(width, 0, 1) * (maxCw - MIN_CHANNEL), MIN_CHANNEL, maxCw);
    const cxMin = Cw / 2 + W, cxMax = VW - Cw / 2 - W;
    const Cx = cxMin + clamp(center, 0, 1) * Math.max(0, cxMax - cxMin);
    const innerL = Cx - Cw / 2;
    const fracL = leftWallMax > 1 ? clamp((innerL - W) / leftWallMax, 0, 1) : 0;
    const room = VW - W - innerL - MIN_CHANNEL;
    const fracR = room > 1 ? clamp((Cw - MIN_CHANNEL) / room, 0, 1) : 0;
    return { fracL, fracR };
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
    const n = wall.length;
    if (n < 2) return;
    const lerpX = (i, f) => wall[i].x + (inner[i].x - wall[i].x) * f;

    // 1) Flowing colorful ribbon — STRIPES sub-bands across the width. Each is a
    //    triangle strip with its own shimmer phase (reads as diagonal flow) and a
    //    slight hue offset (colorful cross-section). Brightness ramps toward the
    //    channel-facing inner edge, so the ribbon glows along the play edge.
    //    Reddens on hit.
    for (let k = 0; k < STRIPES; k++) {
      const f0 = k / STRIPES, f1 = (k + 1) / STRIPES;
      const fc = (k + 0.5) / STRIPES;                       // 0 at wall, 1 at inner
      const shimmer = 0.5 + 0.5 * Math.sin(k * 0.6 - 4.5 * t);
      const edgeGlow = 0.5 + 0.5 * fc;                      // brighter toward channel
      const hueK = this.hue + (k - STRIPES / 2) * 9;
      const sat = 0.95 - 0.5 * safeC * shimmer;             // hot crests desaturate
      const idle = 0.14 + 0.12 * shimmer;
      const lit = 0.7 + 0.5 * shimmer;
      const val = clamp((idle + safeC * lit) * edgeGlow, 0, 1);
      let col = hsv(hueK, sat, val);
      if (hitC > 0.01) col = col.map((c, idx) => c + (([255, 40, 40][idx]) - c) * (hitC * 0.7));
      p.noStroke();
      p.fill(col[0], col[1], col[2], 235);
      p.beginShape(p.TRIANGLE_STRIP);
      for (let i = 0; i < n; i++) {
        const y = wall[i].y;
        p.vertex(lerpX(i, f0), y);
        p.vertex(lerpX(i, f1), y);
      }
      p.endShape();
    }

    // 2) Flowing current — bright streaks running down the band. Step in
    //    SCREEN space (constant ~12px) so the streaks keep wall-like smoothness
    //    at any scroll speed; at high speedAdv this collapses to every slot.
    //    Brightness wave is anchored to screen-y so the flow reads the same at
    //    every level (a slot-indexed wave would alias when slots stretch).
    const STEP = Math.max(1, Math.round(9 / this.speedAdv));
    const cc = 0.5 + 0.5 * safeC;
    p.noFill();
    p.strokeWeight(3);
    for (const f of [0.25, 0.45, 0.65, 0.85]) {
      for (let i = 0; i + STEP < n; i += STEP) {
        const crest = 0.5 + 0.5 * Math.sin(wall[i].y * 0.035 - 5 * t + f * 4);
        const c2 = crest * crest;
        const bright = (0.4 + 0.6 * c2) * cc;
        // White-hot core on the brightest crests, level-tinted otherwise.
        const w = Math.max(0, c2 - 0.6) * 1.6 * safeC;
        p.stroke(
          lc[0] * bright + (255 - lc[0]) * w,
          lc[1] * bright + (255 - lc[1]) * w,
          lc[2] * bright + (255 - lc[2]) * w, 220
        );
        p.line(lerpX(i, f), wall[i].y, lerpX(i + STEP, f), wall[i + STEP].y);
      }
    }

    // 3) Layered wall lines — offset copies fading outward for depth.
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

    // 4) Inner safe edge — the channel-facing edge the player hugs. A soft
    //    level-tinted halo under a bright crisp core (cheap bloom), brighter
    //    when safe.
    p.noFill();
    const halo = 0.5 + 0.5 * safeC;
    p.stroke(lc[0], lc[1], lc[2], 90 * halo);
    p.strokeWeight((safeC > 0.5 ? 14 : 8));
    p.beginShape();
    for (let i = 0; i < inner.length; i++) p.vertex(inner[i].x, inner[i].y);
    p.endShape();

    const eb = safeC > 0.5 ? 255 : 160;
    p.stroke(eb, eb, eb);
    p.strokeWeight(safeC > 0.5 ? 4 : 2.5);
    p.beginShape();
    for (let i = 0; i < inner.length; i++) p.vertex(inner[i].x, inner[i].y);
    p.endShape();
  }
}

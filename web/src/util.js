// Small math/helper utilities ported from openFrameworks primitives.
// Kept framework-agnostic; p5 instance is passed in where its noise() is needed.

// ofSignedNoise(x) ≈ Perlin in [-1, 1]. p5's noise() returns [0, 1].
export function signedNoise(p, x) {
  return p.noise(x) * 2 - 1;
}

// Point-in-polygon via ray casting. `poly` is an array of {x, y}.
// Mirrors ofPolyline::inside (the original closes the open wall line against
// the screen edge, so callers pass an already-closed point list).
export function pointInPolygon(px, py, poly) {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Quartic ease-in-out, replacing ofxEasingQuart + ofxTween::easeInOut.
export function easeInOutQuart(t) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

// A simple tween: lerp from `start` to `end` over `durationMs`, eased.
// advance(dt60) is driven by the 60fps-normalized delta so timing is
// frame-rate independent. Replaces ofxTween's per-frame update().
export class Tween {
  constructor() {
    this.start = 0;
    this.end = 0;
    this.durationMs = 1;
    this.elapsedMs = 0;
    this.value = 0;
    this.done = true;
  }
  set(start, end, durationMs) {
    this.start = start;
    this.end = end;
    this.durationMs = Math.max(1, durationMs);
    this.elapsedMs = 0;
    this.value = start;
    this.done = false;
    return this;
  }
  // dt60 is deltaMs / 16.667; convert back to ms for the timeline.
  update(dt60) {
    if (this.done) return this.value;
    this.elapsedMs += dt60 * 16.667;
    let t = this.elapsedMs / this.durationMs;
    if (t >= 1) {
      t = 1;
      this.done = true;
    }
    this.value = this.start + (this.end - this.start) * easeInOutQuart(t);
    return this.value;
  }
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function map(v, a, b, c, d) {
  return c + ((v - a) * (d - c)) / (b - a);
}

// "1234567" -> "1,234,567"
export function addCommas(n) {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// setpieces.js — authored set-pieces woven between noise "gates".
// fn(phase, s) returns lane fractions in [0,1] (0 = hug the wall, 1 = the
// channel-facing edge). `phase` is 0..1 across the piece; `s` is the absolute
// scroll-sample index (~one per 60fps frame).
//
// Waves are authored by WAVELENGTH IN SAMPLES (s / wl), not "cycles over the
// piece", so their on-screen density is slow and predictable regardless of how
// long the piece runs. Early/low-tier pieces are long + slow so you can settle
// into the groove; later pieces are punchier. The two hands lean asymmetric on
// purpose — that's Rivulet's unique masterable axis.

const TAU = Math.PI * 2;
const frac1 = (t) => ((t % 1) + 1) % 1;               // wrap to [0,1)
const tri = (t) => 1 - Math.abs(frac1(t) * 2 - 1);    // 0..1 triangle, peak at .5
const sq = (t, duty = 0.5) => (frac1(t) < duty ? 1 : 0);
const lerp = (a, b, k) => a + (b - a) * k;
const band = (v, lo = 0.15, hi = 0.85) => lo + (hi - lo) * v; // keep off the extremes

export const PIECES = [
  // --- tier 1: long, slow, readable "rhythm" pieces (mostly symmetric) ---
  {
    name: "breather", tier: 1, length: 600,
    fn: (p, s) => { const v = 0.5 + 0.30 * Math.sin((s / 240) * TAU); return { fracL: v, fracR: v }; },
  },
  {
    name: "triangles", tier: 1, length: 560,
    fn: (p, s) => { const v = band(tri(s / 210)); return { fracL: v, fracR: v }; },
  },

  // --- tier 2: the hands start to diverge (still slow enough to learn) ---
  {
    name: "outOfPhaseTriangles", tier: 2, length: 600,
    fn: (p, s) => ({ fracL: band(tri(s / 200)), fracR: band(tri(s / 200 + 0.5)) }),
  },
  {
    name: "squareWave", tier: 2, length: 480,
    fn: (p, s) => ({ fracL: band(sq(s / 190)), fracR: band(sq(s / 190 + 0.5)) }),
  },
  {
    name: "sweep", tier: 2, length: 280, // one-shot diagonal sweep of the whole channel
    fn: (p) => ({ fracL: lerp(0.15, 0.85, p), fracR: lerp(0.85, 0.15, p) }),
  },

  // --- tier 3: conflicting hands, punchier ---
  {
    name: "holdAndSlalom", tier: 3, length: 560,
    fn: (p, s) => {
      const slal = band(tri(s / 150));
      return p < 0.5 ? { fracL: 0.5, fracR: slal } : { fracL: slal, fracR: 0.5 };
    },
  },
  {
    name: "weaveVsSteps", tier: 3, length: 460,
    fn: (p, s) => ({ fracL: band(tri(s / 150)), fracR: band(sq(s / 150 + 0.5)) }),
  },
];

// Highest piece tier unlocked at a given level (new vocabulary as you progress).
export function maxTier(level) {
  if (level >= 8) return 3;
  if (level >= 3) return 2;
  return 1;
}

// setpieces.js — authored set-pieces woven between noise "gates".
// Each fn(phase) returns lane fractions in [0,1] (0 = hug the wall, 1 = the
// channel-facing edge) for a normalized phase 0..1 across the piece. The
// containment math in Environment keeps everything on-screen and non-overlapping,
// so authors can think purely in "where should each lane sit."
//
// `length` is in scroll-samples (~one per 60fps frame), i.e. how long the piece
// takes to pass a fixed point. Pieces lean asymmetric on purpose — the two hands
// doing *different* things is Rivulet's unique masterable axis.

const TAU = Math.PI * 2;
const frac1 = (t) => ((t % 1) + 1) % 1;               // wrap to [0,1)
const tri = (t) => 1 - Math.abs(frac1(t) * 2 - 1);    // 0..1 triangle, peak at .5
const sq = (t, duty = 0.5) => (frac1(t) < duty ? 1 : 0);
const lerp = (a, b, k) => a + (b - a) * k;
const band = (v, lo = 0.15, hi = 0.85) => lo + (hi - lo) * v; // keep off the extremes

export const PIECES = [
  // --- tier 1: readable, mostly symmetric "rhythm" pieces ---
  {
    name: "breather", tier: 1, length: 120,
    fn: (p) => { const v = 0.5 + 0.32 * Math.sin(p * TAU * 2); return { fracL: v, fracR: v }; },
  },
  {
    name: "triangles", tier: 1, length: 150,
    fn: (p) => { const v = band(tri(p * 3)); return { fracL: v, fracR: v }; },
  },

  // --- tier 2: the hands start to diverge ---
  {
    name: "outOfPhaseTriangles", tier: 2, length: 170,
    fn: (p) => ({ fracL: band(tri(p * 3)), fracR: band(tri(p * 3 + 0.5)) }),
  },
  {
    name: "squareWave", tier: 2, length: 150,
    fn: (p) => ({ fracL: band(sq(p * 4)), fracR: band(sq(p * 4 + 0.5)) }),
  },
  {
    name: "holdAndSlalom", tier: 2, length: 200,
    fn: (p) => {
      const slal = band(tri(p * 6));
      return p < 0.5 ? { fracL: 0.5, fracR: slal } : { fracL: slal, fracR: 0.5 };
    },
  },

  // synchronized diagonal sweep of the whole channel (both hands slide together)
  {
    name: "sweep", tier: 2, length: 140,
    fn: (p) => ({ fracL: lerp(0.15, 0.85, p), fracR: lerp(0.85, 0.15, p) }),
  },

  // --- tier 3: conflicting hands ---
  {
    name: "weaveVsSteps", tier: 3, length: 180,
    fn: (p) => ({ fracL: band(tri(p * 5)), fracR: band(sq(p * 5 + 0.5)) }),
  },
];

// Highest piece tier unlocked at a given level (new vocabulary as you progress).
export function maxTier(level) {
  if (level >= 8) return 3;
  if (level >= 3) return 2;
  return 1;
}

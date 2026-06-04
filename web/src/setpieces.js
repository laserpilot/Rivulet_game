// setpieces.js — authored set-pieces woven between noise "gates", like a move
// vocabulary (cf. Beat Saber: holds, together-rhythms, alternations, pinches).
//
// fn(phase, s) returns EITHER:
//   { center, width }  — channel center (0..1 across screen) + width (0 = pinch,
//                        1 = widest). Best for "together" (center moves, both
//                        fingers same way) and "opposite" (width moves, fingers
//                        converge/diverge) motion. Converted in Environment.
//   { fracL, fracR }   — raw lane fractions (0 = hug wall, 1 = channel edge).
//                        Best for asymmetric pieces (one hand != the other).
// `phase` is 0..1 across the piece; `s` is the absolute scroll-sample index.
// Waves are authored by WAVELENGTH IN SAMPLES (s / wl) so density is slow and
// predictable regardless of length.

const TAU = Math.PI * 2;
const frac1 = (t) => ((t % 1) + 1) % 1;               // wrap to [0,1)
const tri = (t) => 1 - Math.abs(frac1(t) * 2 - 1);    // 0..1 triangle, peak at .5
const sq = (t, duty = 0.5) => (frac1(t) < duty ? 1 : 0);
const band = (v, lo = 0.15, hi = 0.85) => lo + (hi - lo) * v; // keep off the extremes

export const PIECES = [
  // --- tier 1: slow + readable: both fingers move TOGETHER, plus a gentle pinch ---
  {
    name: "driftTogether", tier: 1, length: 600, // both fingers sweep together (sine)
    fn: (p, s) => ({ center: 0.5 + 0.32 * Math.sin((s / 240) * TAU), width: 0.5 }),
  },
  {
    name: "marchTogether", tier: 1, length: 560, // both fingers sweep together (triangle)
    fn: (p, s) => ({ center: tri(s / 210), width: 0.5 }),
  },
  {
    name: "pinch", tier: 1, length: 600, // OPPOSITE: fingers converge to center, then apart
    fn: (p, s) => ({ center: 0.5, width: 0.12 + 0.55 * (0.5 + 0.5 * Math.sin((s / 200) * TAU)) }),
  },

  // --- tier 2: OPPOSITE directions, stronger + sharper; plus a one-shot sweep ---
  {
    name: "mirrorTriangles", tier: 2, length: 600, // strong converge/diverge (triangle)
    fn: (p, s) => ({ center: 0.5, width: 0.08 + 0.74 * tri(s / 200) }),
  },
  {
    name: "squarePinch", tier: 2, length: 480, // sharp snap between wide and pinched
    fn: (p, s) => ({ center: 0.5, width: 0.1 + 0.62 * sq(s / 190) }),
  },
  {
    name: "sweep", tier: 2, length: 280, // both fingers slide across together (one-shot)
    fn: (p) => ({ center: p, width: 0.5 }),
  },

  // --- tier 3: ASYMMETRIC, GENTLE — the hands finally do DIFFERENT things, but
  //     each motion stays smooth + readable. This is where "two different tasks
  //     at once" starts (independent tracking, not mirror images). ---
  {
    name: "holdAndSlalom", tier: 3, length: 560, // one hand holds center, the other slaloms (swap)
    fn: (p, s) => {
      const slal = band(tri(s / 150));
      return p < 0.5 ? { fracL: 0.5, fracR: slal } : { fracL: slal, fracR: 0.5 };
    },
  },
  {
    name: "canonSines", tier: 3, length: 600, // same sine, right trails a quarter-cycle (a chase)
    fn: (p, s) => ({
      fracL: band(0.5 + 0.5 * Math.sin((s / 200) * TAU)),
      fracR: band(0.5 + 0.5 * Math.sin((s / 200) * TAU - TAU / 4)),
    }),
  },
  {
    name: "twoSpeed", tier: 3, length: 600, // left slow sine, RIGHT at double frequency
    fn: (p, s) => ({
      fracL: band(0.5 + 0.5 * Math.sin((s / 220) * TAU)),
      fracR: band(0.5 + 0.5 * Math.sin((s / 110) * TAU)),
    }),
  },
  {
    name: "sineVsTriangle", tier: 3, length: 560, // left eases (sine), right constant-speed (triangle)
    fn: (p, s) => ({
      fracL: band(0.5 + 0.5 * Math.sin((s / 190) * TAU)),
      fracR: band(tri(s / 190)),
    }),
  },
  {
    name: "roll", tier: 3, length: 560, // center + width oscillate 90deg apart — a rolling feel
    fn: (p, s) => ({
      center: 0.5 + 0.3 * Math.sin((s / 200) * TAU),
      width: 0.18 + 0.5 * (0.5 + 0.5 * Math.sin((s / 200) * TAU + TAU / 4)),
    }),
  },

  // --- tier 4: ASYMMETRIC, HARD — bigger frequency ratios + waveform conflicts.
  //     The two hands genuinely fight each other (polyrhythm, smooth-vs-snap,
  //     slow phase drift). ---
  {
    name: "weaveVsSteps", tier: 4, length: 460, // left weaves smooth, right snaps in steps
    fn: (p, s) => ({ fracL: band(tri(s / 125)), fracR: band(sq(s / 125 + 0.5)) }),
  },
  {
    name: "threeTwo", tier: 4, length: 600, // 3:2 polyrhythm — right runs 3 cycles per left's 2
    fn: (p, s) => ({
      fracL: band(0.5 + 0.5 * Math.sin((s / 170) * TAU)),
      fracR: band(0.5 + 0.5 * Math.sin((s / 113.3) * TAU)),
    }),
  },
  {
    name: "phaseDrift", tier: 4, length: 640, // near-equal freqs slip in and out of phase (a "beat")
    fn: (p, s) => ({
      fracL: band(0.5 + 0.5 * Math.sin((s / 155) * TAU)),
      fracR: band(0.5 + 0.5 * Math.sin((s / 133) * TAU)),
    }),
  },
];

// Highest piece tier unlocked at a given level (new vocabulary as you progress).
// Asymmetry (hands doing different things) now arrives at level 3, not 7.
export function maxTier(level) {
  if (level >= 7) return 4;   // hard asymmetric: polyrhythm / smooth-vs-snap / phase drift
  if (level >= 3) return 3;   // gentle asymmetric: hands do different smooth motions
  if (level >= 2) return 2;   // opposite / symmetric (converge-diverge, sweeps)
  return 1;                   // together basics
}

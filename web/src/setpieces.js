// setpieces.js — authored set-pieces woven between noise "gates", like a move
// vocabulary (cf. Beat Saber: holds, together-rhythms, alternations, pinches).
// fn(phase, s) returns lane fractions in [0,1] (0 = hug the wall, 1 = the
// channel-facing edge). `phase` is 0..1 across the piece; `s` is the absolute
// scroll-sample index (~one per 60fps frame).
//
// Waves are authored by WAVELENGTH IN SAMPLES (s / wl) so density stays slow and
// predictable regardless of length. Note fracL sets the left band's absolute
// position; fracR sets the right band's distance from the channel (so low fracR
// = tight channel). The two hands lean asymmetric on purpose.

const TAU = Math.PI * 2;
const frac1 = (t) => ((t % 1) + 1) % 1;               // wrap to [0,1)
const tri = (t) => 1 - Math.abs(frac1(t) * 2 - 1);    // 0..1 triangle, peak at .5
const sq = (t, duty = 0.5) => (frac1(t) < duty ? 1 : 0);
const lerp = (a, b, k) => a + (b - a) * k;
const band = (v, lo = 0.15, hi = 0.85) => lo + (hi - lo) * v; // keep off the extremes

export const PIECES = [
  // --- tier 1: slow, readable; mostly "together" or gentle ---
  {
    name: "breather", tier: 1, length: 600,
    fn: (p, s) => { const v = 0.5 + 0.30 * Math.sin((s / 240) * TAU); return { fracL: v, fracR: v }; },
  },
  {
    name: "triangles", tier: 1, length: 560,
    fn: (p, s) => { const v = band(tri(s / 210)); return { fracL: v, fracR: v }; },
  },
  {
    // channel rhythmically closes to the center and opens back up (both walls
    // converge): open river <-> centered pinch. The "close/open/close" groove.
    name: "pinchBreathe", tier: 1, length: 600,
    fn: (p, s) => {
      const open = 0.5 + 0.5 * Math.sin((s / 200) * TAU);
      return { fracL: 0.5 - 0.35 * open, fracR: 0.05 + 0.72 * open };
    },
  },
  {
    // gentle low-amplitude anti-phase lean — a first taste of the hands diverging
    name: "gentleLean", tier: 1, length: 520,
    fn: (p, s) => ({ fracL: 0.5 + 0.22 * Math.sin((s / 210) * TAU),
                     fracR: 0.5 + 0.22 * Math.sin((s / 210) * TAU + Math.PI) }),
  },

  // --- tier 2: the hands clearly diverge ---
  {
    // 180deg anti-phase: left peaks while right troughs (on-beat / off-beat)
    name: "antiTriangles", tier: 2, length: 600,
    fn: (p, s) => ({ fracL: band(tri(s / 200)), fracR: band(tri(s / 200 + 0.5)) }),
  },
  {
    // 90deg quarter-phase: hands cascade (left on the beat, right on the "and")
    name: "quarterTriangles", tier: 2, length: 600,
    fn: (p, s) => ({ fracL: band(tri(s / 200)), fracR: band(tri(s / 200 + 0.25)) }),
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
  {
    // 90deg square steps — busy syncopation, the hands step on different counts
    name: "quarterSquare", tier: 3, length: 440,
    fn: (p, s) => ({ fracL: band(sq(s / 160)), fracR: band(sq(s / 160 + 0.25)) }),
  },
];

// Highest piece tier unlocked at a given level (new vocabulary as you progress).
export function maxTier(level) {
  if (level >= 7) return 3;
  if (level >= 2) return 2;
  return 1;
}

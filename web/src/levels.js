// Level ladder ported from Environment.mm setLevelConditions() / setLevelValues().
// Fields per level: noiseAmt, noiseAmpl, speedAdv, safeWidth, leftOffset, rightOffset.
// `reverse` flips the scroll direction (original level 13). `hue` drives the
// neon tint (original cycled hue with hueCounter; we make it a clean progression).
//
// All coordinates are in the 1136x640 virtual space, so the original numeric
// constants port directly (sSF == 1.0).

export const LEVELS = [
  // L0 — set directly in the original; the gentle intro.
  { noiseAmt: 0.005, noiseAmpl: 300,  speedAdv: 2,    safeWidth: 300, leftOffset: 100, rightOffset: 1000, hue: 240, reverse: false },
  // L1+ — from setLevelValues(noiseAmt, noiseAmpl, speedAdv, safeWidth, rightOffset, leftOffset)
  { noiseAmt: 0.01,  noiseAmpl: 500,  speedAdv: 4,    safeWidth: 275, leftOffset: 200, rightOffset: 900,  hue: 220, reverse: false },
  { noiseAmt: 0.014, noiseAmpl: 900,  speedAdv: 5,    safeWidth: 250, leftOffset: 50,  rightOffset: 850,  hue: 190, reverse: false },
  { noiseAmt: 0.014, noiseAmpl: 900,  speedAdv: 6.5,  safeWidth: 250, leftOffset: 300, rightOffset: 1000, hue: 160, reverse: false },
  { noiseAmt: 0.04,  noiseAmpl: 500,  speedAdv: 7.5,  safeWidth: 225, leftOffset: 100, rightOffset: 800,  hue: 120, reverse: false },
  { noiseAmt: 0.03,  noiseAmpl: 1200, speedAdv: 9,    safeWidth: 200, leftOffset: 400, rightOffset: 1100, hue: 80,  reverse: false },
  { noiseAmt: 0.03,  noiseAmpl: 1000, speedAdv: 10,   safeWidth: 175, leftOffset: 300, rightOffset: 1000, hue: 50,  reverse: false },
  { noiseAmt: 0.02,  noiseAmpl: 1150, speedAdv: 11,   safeWidth: 150, leftOffset: 100, rightOffset: 800,  hue: 30,  reverse: false },
  { noiseAmt: 0.01,  noiseAmpl: 1000, speedAdv: 12,   safeWidth: 150, leftOffset: 200, rightOffset: 1000, hue: 0,   reverse: false },
  { noiseAmt: 0.01,  noiseAmpl: 1100, speedAdv: 12,   safeWidth: 150, leftOffset: 50,  rightOffset: 700,  hue: 330, reverse: false },
  { noiseAmt: 0.01,  noiseAmpl: 1050, speedAdv: 13,   safeWidth: 150, leftOffset: 50,  rightOffset: 1000, hue: 300, reverse: false },
  { noiseAmt: 0.03,  noiseAmpl: 600,  speedAdv: 14,   safeWidth: 150, leftOffset: 400, rightOffset: 1100, hue: 280, reverse: false },
  // L12 — really thin lines (still the thinnest level, but 75 made survival pure
  // luck-of-the-piece; 95 keeps it brutal without being a coin-flip)
  { noiseAmt: 0.017, noiseAmpl: 500,  speedAdv: 12,   safeWidth: 95,  leftOffset: 100, rightOffset: 900,  hue: 260, reverse: false },
  // L13 — suddenly reverse direction
  { noiseAmt: 0.03,  noiseAmpl: 700,  speedAdv: 11,   safeWidth: 150, leftOffset: 400, rightOffset: 1100, hue: 200, reverse: true },
  // L14 — return to normal direction
  { noiseAmt: 0.03,  noiseAmpl: 600,  speedAdv: 12,   safeWidth: 160, leftOffset: 300, rightOffset: 1000, hue: 160, reverse: false },
];

// Deterministic pseudo-random in [0,1) from an integer seed — used for the
// "endless" levels past the table so each level's shape is stable (unlike the
// original's ofRandom, this survives re-entry without re-rolling every frame).
function hashRand(seed) {
  let x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// Target values for any level index. Past the table, jitter within clamped
// ranges and keep nudging speed up forever (the original "go on forever" branch).
export function levelTarget(level) {
  if (level < LEVELS.length) return LEVELS[level];

  const r = (i) => hashRand(level * 7 + i);
  const speedAdv = Math.min(15 + (level - 12) * 0.5, 26); // creeps up, capped
  const centerPt = 568 + (r(0) * 800 - 400);              // ofGetWidth()/2 ± 400
  const distFromCenter = Math.abs(centerPt - 568);
  let riverWidth = 200 + r(1) * 200 + ((400 - distFromCenter) / 400) * 300 + 200;
  riverWidth = Math.max(400, Math.min(900, riverWidth));
  let leftOffset = Math.max(50, Math.min(500, centerPt - riverWidth / 2));
  let rightOffset = Math.max(700, Math.min(1136, centerPt + riverWidth / 2));

  return {
    noiseAmt: 0.015 + r(2) * 0.06,
    noiseAmpl: 550 + r(3) * 400,
    speedAdv,
    safeWidth: 90 + r(4) * 80,
    leftOffset,
    rightOffset,
    hue: (level * 47) % 360,
    // Reversals recur past the table (the level-13 mind-bender, but forever):
    // first at 17, then every 6 levels. Deterministic so a level is stable.
    reverse: level >= 17 && (level - 17) % 6 === 0,
  };
}

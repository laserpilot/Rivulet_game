// GameLogic — scoring, health, collision, bonus, score→level mapping.
// Port of GameLogic.mm with all three difficulty modes. Frame-rate independent:
// per-frame quantities are scaled by dt60 (= deltaMs / 16.667), time-gated
// quantities by dtSec.

import { pointInPolygon, clamp } from "./util.js";
import { VW } from "./Environment.js";

const FINGER_OFFSET = 55; // half player radius; check the outer edge of each ship
const RISK_RANGE = 70;    // px from the wall within the safe band that counts as a near-miss

// Set-piece "segment" grading (Phase 2). Some pieces (opposite-motion,
// converge/diverge, asymmetric) make it geometrically impossible to keep BOTH
// ships safe the whole way through — so we forgive a slice of in-contact time:
// spending up to SEG_FORGIVE of the segment hitting still grades as PERFECT,
// and the grade ramps linearly to 0 at SEG_TOLERANCE. Keeps hard pieces fair.
const SEG_FORGIVE = 0.12;
const SEG_TOLERANCE = 0.55;

// Exhale super-state: chaining 3 tricks fills the flow meter and opens a brief
// window where the two streams merge into one wide calm channel (the release
// after the tension). Landing more tricks during it refills + extends it.
const SUPER_DURATION = 6; // seconds

// Per-mode tuning, ported from GameLogic.mm resetGame() + updateLevel().
//
// Combo / style multiplier (Phase 2). Tony-Hawk model: while both ships are
// safe the multiplier ONLY climbs — never dips — so staying safe never costs
// you combo. Near-miss (risk) is the headline source: hugging a wall climbs
// fast toward `comboMax`, while safe-center play climbs slowly to a low
// `comboHold` and stops. Banked value persists until you bail — a hit decays it
// steeply toward 1x (never a hard reset); finger-lift / out-of-band decays it
// gently (`comboIdle`). Hard mode climbs faster and caps higher so risky play
// scores disproportionately.
export const MODE_ORDER = ["easy", "normal", "hard"];
export const MODES = {
  easy: {
    label: "EASY", hitPenalty: 0.65, timeBtwnHits: 0.2, fingLiftTime: 3,
    amountForBonus: 700, scoreIncrement: 100, bonusScoreAmount: 10000,
    levelInc: 104000, key: "rivulet.easy.highscore",
    comboHold: 1.6, comboMax: 4, comboGain: 0.020,
    comboHitDecay: 0.86, comboIdle: 0.006, clearBump: 0.4,
  },
  normal: {
    label: "NORMAL", hitPenalty: 2, timeBtwnHits: 0.1, fingLiftTime: 2,
    amountForBonus: 300, scoreIncrement: 100, bonusScoreAmount: 10000,
    levelInc: 52000, key: "rivulet.normal.highscore",
    comboHold: 1.8, comboMax: 6, comboGain: 0.026,
    comboHitDecay: 0.83, comboIdle: 0.009, clearBump: 0.5,
  },
  hard: {
    label: "HARD", hitPenalty: 50, timeBtwnHits: 1.0, fingLiftTime: 2,
    amountForBonus: 300, scoreIncrement: 150, bonusScoreAmount: 10000,
    levelInc: 52000, key: "rivulet.hard.highscore",
    comboHold: 2.0, comboMax: 9, comboGain: 0.034,
    comboHitDecay: 0.80, comboIdle: 0.012, clearBump: 0.6,
  },
};

export class GameLogic {
  constructor() {
    this.mode = "normal";
    this.highScores = {};
    for (const k of MODE_ORDER) this.highScores[k] = Number(localStorage.getItem(MODES[k].key) || 0);
    this.reset();
  }

  setMode(mode) { if (MODES[mode]) this.mode = mode; }
  get highScore() { return this.highScores[this.mode]; }
  get modeLabel() { return MODES[this.mode].label; }

  reset() {
    const m = MODES[this.mode];
    this.runScore = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.level = 0;
    this.scoreIncrement = m.scoreIncrement;
    this.hitPenalty = m.hitPenalty;
    this.timeBtwnHits = m.timeBtwnHits;
    this.fingLiftTime = m.fingLiftTime;
    this.amountForBonus = m.amountForBonus;
    this.bonusScoreAmount = m.bonusScoreAmount;
    this.levelInc = m.levelInc;

    // Combo / style multiplier (Phase 2).
    this.comboHold = m.comboHold;
    this.comboMax = m.comboMax;
    this.comboGain = m.comboGain;
    this.comboHitDecay = m.comboHitDecay;
    this.comboIdle = m.comboIdle;
    this.clearBump = m.clearBump;
    this.multiplier = 1;          // live style multiplier (1 .. comboMax)
    this.maxMultiplier = 1;       // peak reached this run (game-over stat)
    this.styleScore = 0;          // score earned from the multiplier above 1x

    // Trick zones (optional gesture bands). Landing a trick fuels the flow meter;
    // filling it triggers a payoff (the "exhale" super-state lands in pass 2).
    this.superMeter = 0;          // 0..1, fills ~1/3 per landed trick
    this.trickChain = 0;          // consecutive tricks landed
    this.trickBang = false;       // one-frame: a trick just landed
    this.superBang = false;       // one-frame: flow meter just filled
    this.superActive = false;     // exhale super-state running?
    this.superT = 0;              // seconds left in the exhale
    this.pendingClears = 0;       // clean set-piece clears awaiting reward
    this.clearBang = false;       // one-frame event flag (clean clear rewarded)
    this.inSegment = false;       // set by main: currently inside an authored piece
    this.segFrames = 0;           // dt60 accumulated over the current segment
    this.segHitFrames = 0;        // dt60 spent in contact during the current segment
    this.lastSegmentGrade = 0;    // 0..1 cleanliness of the last cleared segment

    this.leftInSafe = false; this.rightInSafe = false;
    this.leftWallHit = true;  this.rightWallHit = true;
    this.leftRisk = 0; this.rightRisk = 0; // 0..1 near-miss proximity to the wall
    this.enemyHit = false;                  // set by main from EnemyField each frame
    this.bonusCounter = 0;
    this.bonusAchievedTotal = 0;

    this.gameOver = false;
    this.isNewHighScore = false;

    // timers / events
    this.hitAccum = 0;
    this.fingLiftAccum = 0;
    this.fingerLiftBang = false; // one-frame event flag
    this.bonusBang = false;      // one-frame event flag (bonus achieved)
  }

  get totalScore() {
    return Math.floor(this.runScore) + this.bonusAchievedTotal * this.bonusScoreAmount;
  }

  // Game-over breakdown: total = survival + style. `styleBonus` is the score
  // earned purely from the multiplier; `survivalScore` is everything else
  // (base accrual + bonuses) the way it would read at a flat 1x.
  get styleBonus() { return Math.floor(this.styleScore); }
  get survivalScore() {
    return Math.floor(this.runScore - this.styleScore) + this.bonusAchievedTotal * this.bonusScoreAmount;
  }
  // Base survival accrual, with the style multiplier's contribution removed.
  // Level progression is driven off THIS (not runScore) so stylish play doesn't
  // ramp difficulty faster than plain survival would.
  get baseScore() { return this.runScore - this.styleScore; }

  // Called by main when the Director clears a set-piece cleanly. Banked and
  // applied in update() so the bump participates in the equilibrium/drag.
  registerClear(n = 1) { this.pendingClears += n; }

  // Called by main when the player lands a trick inside a zone. Tricks live in a
  // SEPARATE economy from the ×STYLE multiplier: they pay flat style points and
  // fuel the flow meter, and are NEVER touched by wall hits — so brushing a wall
  // can't undo trick progress. Filling the meter fires superBang (pass-1 payoff
  // stub; pass 2 turns this into the exhale super-state).
  registerTrick() {
    this.trickChain += 1;
    const reward = this.scoreIncrement * 12;
    this.runScore += reward;
    this.styleScore += reward;
    this.superMeter = clamp(this.superMeter + 1 / 3 + 1e-3, 0, 1);
    this.trickBang = true;
    if (this.superMeter >= 0.999) {
      this.superMeter = 0;
      this.trickChain = 0;
      this.superBang = true;
      this.superActive = true;   // open (or extend) the exhale
      this.superT = SUPER_DURATION;
    }
  }

  get superProgress() { return this.superActive ? clamp(this.superT / SUPER_DURATION, 0, 1) : 0; }

  get bonusProgress() {
    return clamp(this.bonusCounter / this.amountForBonus, 0, 1);
  }

  // 0..1 progress toward the next level (for the HUD progress meter).
  get levelProgress() {
    const inc = this.levelInc;
    const s = this.baseScore;
    if (this.level === 0) {
      const end = Math.max(30000, inc - 24000);
      return clamp(s / end, 0, 1);
    }
    const prev = this.level * inc - 24000;
    return clamp((s - prev) / inc, 0, 1);
  }

  // Update collision flags from the environment geometry. leftPt/rightPt are
  // the ship CENTERS in virtual coords; we test each ship's outer edge.
  checkCollisions(env, leftPt, rightPt) {
    const lSafe = env.getLeftSafe(), lWall = env.getLeftWall();
    const rSafe = env.getRightSafe(), rWall = env.getRightWall();
    if (lSafe.length > 10 && lWall.length > 10) {
      const x = leftPt.x - FINGER_OFFSET, y = leftPt.y;
      this.leftInSafe = pointInPolygon(x, y, lSafe) && !pointInPolygon(x, y, lWall);
      this.leftWallHit = pointInPolygon(x, y, lWall) || x < 0;
      this.leftRisk = this.leftInSafe ? clamp(1 - (x - env.wallXAt("left", y)) / RISK_RANGE, 0, 1) : 0;
    }
    if (rSafe.length > 10 && rWall.length > 10) {
      const x = rightPt.x + FINGER_OFFSET, y = rightPt.y;
      this.rightInSafe = pointInPolygon(x, y, rSafe) && !pointInPolygon(x, y, rWall);
      this.rightWallHit = pointInPolygon(x, y, rWall) || x > VW;
      this.rightRisk = this.rightInSafe ? clamp(1 - (env.wallXAt("right", y) - x) / RISK_RANGE, 0, 1) : 0;
    }
  }

  // dt60: 60fps-normalized delta. fingerCount: active fingers (0-2).
  // inZone: inside a trick zone — combat is suspended (no combo change, no damage)
  // so attempting a trick can never hurt you (the zone is an optional dare).
  update(dt60, fingerCount, inZone = false) {
    this.fingerLiftBang = false;
    this.bonusBang = false;
    this.clearBang = false;
    this.trickBang = false;
    this.superBang = false;
    if (this.gameOver) return;
    const dtSec = dt60 / 60;

    const bothSafe = this.leftInSafe && this.rightInSafe;
    const anyHit = this.leftWallHit || this.rightWallHit || this.enemyHit;

    // --- Combo / style multiplier ----------------------------------------
    // While safe the multiplier ONLY climbs (never dips): each frame it rises
    // toward a target set by how hard you're playing — near-miss risk aims at
    // comboMax, safe-center aims at the low comboHold — and whatever you've
    // banked persists. It only drops on a hit (steep) or finger-lift (gentle).
    if (inZone) {
      // Trick zone: combat frozen. The maneuver pulls ships off the walls, so we
      // neither build nor break the combo here — the zone is a no-stakes dare.
    } else if (anyHit) {
      // Steep decay toward 1x while in contact — never a hard reset, so a
      // quick correction keeps most of the combo; lingering on a wall kills it.
      this.multiplier = 1 + (this.multiplier - 1) * Math.pow(this.comboHitDecay, dt60);
    } else if (bothSafe) {
      const risk = Math.max(this.leftRisk, this.rightRisk);
      const target = this.comboHold + (this.comboMax - this.comboHold) * risk;
      if (this.multiplier < target) {
        // Hugging (high risk) climbs faster than centering (low risk).
        this.multiplier = Math.min(target, this.multiplier + this.comboGain * (0.3 + risk) * dt60);
      }
    } else {
      // Idle (finger lift / between bands): gentle decay so you must keep
      // performing to hold a high multiplier.
      this.multiplier = Math.max(1, this.multiplier - this.comboIdle * dt60);
    }
    // Track how cleanly the current segment is being held (for grading on clear).
    if (this.inSegment) {
      this.segFrames += dt60;
      if (anyHit) this.segHitFrames += dt60;
    }
    // Reward cleared set-pieces with a GRADED bump: clean runs bump hard, messy
    // ones little or nothing, with the forgiveness band so impossible-to-hug
    // pieces still grade well. Drag pulls the bump back over time.
    if (this.pendingClears > 0) {
      const hitFrac = this.segFrames > 0 ? this.segHitFrames / this.segFrames : 0;
      const grade = clamp(1 - Math.max(0, hitFrac - SEG_FORGIVE) / (SEG_TOLERANCE - SEG_FORGIVE), 0, 1);
      this.lastSegmentGrade = grade;
      this.multiplier = clamp(this.multiplier + this.pendingClears * this.clearBump * grade, 1, this.comboMax);
      this.pendingClears = 0;
      this.segFrames = 0;
      this.segHitFrames = 0;
      this.clearBang = true;
    }
    if (this.multiplier > this.maxMultiplier) this.maxMultiplier = this.multiplier;

    // Count down the exhale super-state.
    if (this.superActive) {
      this.superT -= dtSec;
      if (this.superT <= 0) { this.superT = 0; this.superActive = false; }
    }

    // Scoring + bonus meter while safely in both lanes. The multiplier scales
    // the score rate; the portion above 1x is banked as style for the breakdown.
    if (bothSafe && !anyHit && !inZone) {
      const base = this.scoreIncrement * dt60;
      this.runScore += base * this.multiplier;
      this.styleScore += base * (this.multiplier - 1);
      this.bonusCounter += dt60;
      if (this.bonusCounter >= this.amountForBonus) {
        this.bonusAchievedTotal++;
        this.bonusCounter = 0;
        this.bonusBang = true;
      }
      this.bonusCounter = clamp(this.bonusCounter, 0, this.amountForBonus);
    } else {
      this.bonusCounter = clamp(this.bonusCounter - 2 * dt60, 0, this.amountForBonus);
    }

    // Wall-contact health drain, gated by timeBtwnHits. Suspended in-zone.
    if (anyHit && !inZone) {
      this.hitAccum += dtSec;
      if (this.hitAccum >= this.timeBtwnHits) {
        this.hitAccum = 0;
        this.health -= this.hitPenalty;
      }
    } else {
      this.hitAccum = this.timeBtwnHits; // ready to ding immediately on next hit
    }

    // Finger-lift penalty. Suspended in-zone (a pinch keeps both fingers down).
    if (fingerCount < 2 && !inZone) {
      this.fingLiftAccum += dtSec;
      if (this.fingLiftAccum >= this.fingLiftTime) {
        this.fingLiftAccum = 0;
        this.health -= this.hitPenalty;
        this.fingerLiftBang = true;
      }
    } else {
      this.fingLiftAccum = 0;
    }

    this.updateLevel();

    if (this.health <= 0) {
      this.health = 0;
      this.gameOver = true;
      if (this.totalScore > this.highScores[this.mode]) {
        this.highScores[this.mode] = this.totalScore;
        this.isNewHighScore = true;
        localStorage.setItem(MODES[this.mode].key, String(this.totalScore));
      }
    }
  }

  updateLevel() {
    const s = this.baseScore;
    if (s < 30000) {
      this.level = 0;
    } else {
      this.level = Math.floor((s + 24000) / this.levelInc);
    }
  }
}

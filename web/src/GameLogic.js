// GameLogic — scoring, health, collision, bonus, score→level mapping.
// Port of GameLogic.mm with all three difficulty modes. Frame-rate independent:
// per-frame quantities are scaled by dt60 (= deltaMs / 16.667), time-gated
// quantities by dtSec.

import { pointInPolygon, clamp } from "./util.js";
import { VW } from "./Environment.js";

const FINGER_OFFSET = 55; // half player radius; check the outer edge of each ship
const RISK_RANGE = 70;    // px from the wall within the safe band that counts as a near-miss

// Per-mode tuning, ported from GameLogic.mm resetGame() + updateLevel().
export const MODE_ORDER = ["easy", "normal", "hard"];
export const MODES = {
  easy: {
    label: "EASY", hitPenalty: 0.65, timeBtwnHits: 0.2, fingLiftTime: 3,
    amountForBonus: 700, scoreIncrement: 100, bonusScoreAmount: 10000,
    levelInc: 104000, key: "rivulet.easy.highscore",
  },
  normal: {
    label: "NORMAL", hitPenalty: 2, timeBtwnHits: 0.1, fingLiftTime: 2,
    amountForBonus: 300, scoreIncrement: 100, bonusScoreAmount: 10000,
    levelInc: 52000, key: "rivulet.normal.highscore",
  },
  hard: {
    label: "HARD", hitPenalty: 50, timeBtwnHits: 1.0, fingLiftTime: 2,
    amountForBonus: 300, scoreIncrement: 150, bonusScoreAmount: 10000,
    levelInc: 52000, key: "rivulet.hard.highscore",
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

  get bonusProgress() {
    return clamp(this.bonusCounter / this.amountForBonus, 0, 1);
  }

  // 0..1 progress toward the next level (for the HUD progress meter).
  get levelProgress() {
    const inc = this.levelInc;
    if (this.level === 0) {
      const end = Math.max(30000, inc - 24000);
      return clamp(this.runScore / end, 0, 1);
    }
    const prev = this.level * inc - 24000;
    return clamp((this.runScore - prev) / inc, 0, 1);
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
  update(dt60, fingerCount) {
    this.fingerLiftBang = false;
    this.bonusBang = false;
    if (this.gameOver) return;
    const dtSec = dt60 / 60;

    const bothSafe = this.leftInSafe && this.rightInSafe;
    const anyHit = this.leftWallHit || this.rightWallHit || this.enemyHit;

    // Scoring + bonus meter while safely in both lanes.
    if (bothSafe && !anyHit) {
      this.runScore += this.scoreIncrement * dt60;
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

    // Wall-contact health drain, gated by timeBtwnHits.
    if (anyHit) {
      this.hitAccum += dtSec;
      if (this.hitAccum >= this.timeBtwnHits) {
        this.hitAccum = 0;
        this.health -= this.hitPenalty;
      }
    } else {
      this.hitAccum = this.timeBtwnHits; // ready to ding immediately on next hit
    }

    // Finger-lift penalty.
    if (fingerCount < 2) {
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
    if (this.runScore < 30000) {
      this.level = 0;
    } else {
      this.level = Math.floor((this.runScore + 24000) / this.levelInc);
    }
  }
}

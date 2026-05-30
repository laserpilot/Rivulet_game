// GameLogic — scoring, health, collision, bonus, score→level mapping.
// Port of GameLogic.mm, Normal-mode constants only. Frame-rate independent:
// per-frame quantities are scaled by dt60 (= deltaMs / 16.667), time-gated
// quantities by dtSec.

import { pointInPolygon, clamp } from "./util.js";
import { VW } from "./Environment.js";

const FINGER_OFFSET = 55; // half player radius; check the outer edge of each ship
const RISK_RANGE = 70;    // px from the wall within the safe band that counts as a near-miss
const HS_KEY = "rivulet.normal.highscore";

export class GameLogic {
  constructor() {
    this.highScore = Number(localStorage.getItem(HS_KEY) || 0);
    this.reset();
  }

  reset() {
    // Normal-mode values (GameLogic.mm resetGame NORMALMODE).
    this.runScore = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.level = 0;
    this.scoreIncrement = 100;   // points per 60fps-frame while safe
    this.hitPenalty = 2;         // health lost per hit tick
    this.timeBtwnHits = 0.1;     // seconds between hit ticks
    this.fingLiftTime = 2.0;     // seconds of <2 fingers before penalty
    this.amountForBonus = 300;   // frames-in-safe per bonus
    this.bonusScoreAmount = 10000;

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
      if (this.totalScore > this.highScore) {
        this.highScore = this.totalScore;
        this.isNewHighScore = true;
        localStorage.setItem(HS_KEY, String(this.highScore));
      }
    }
  }

  updateLevel() {
    if (this.runScore < 30000) {
      this.level = 0;
    } else {
      this.level = Math.floor((this.runScore + 24000) / 52000);
    }
  }
}

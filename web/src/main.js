// main.js — p5 instance: virtual-canvas transform, state machine, HUD.
// Port of ofApp.mm orchestration. State: START -> COUNTDOWN -> PLAYING -> GAMEOVER.

import { Environment, VW, VH } from "./Environment.js";
import { GameLogic } from "./GameLogic.js";
import { Player } from "./Player.js";
import { Input } from "./Input.js";
import { addCommas } from "./util.js";

const LEAD_OFFSET = 80;     // ships sit above the thumbs (ofApp triDisplace)
const COUNTDOWN_SEC = 3;
const HIDDEN = { x: VW / 2, y: -500 };

const STATE = { START: "START", COUNTDOWN: "COUNTDOWN", PLAYING: "PLAYING", GAMEOVER: "GAMEOVER" };

new p5((p) => {
  let env, logic, player, input;
  let state = STATE.START;
  let countdownT = 0;
  // virtual->screen transform
  let scale = 1, tx = 0, ty = 0;

  p.setup = () => {
    const c = p.createCanvas(p.windowWidth, p.windowHeight);
    c.elt.style.display = "block";
    p.pixelDensity(Math.min(p.displayDensity(), 2));
    env = new Environment(p);
    logic = new GameLogic();
    player = new Player(p);
    input = new Input();
    input.attach(c.elt);
    computeTransform();
    // Prime the noise arrays so the menu shows fully-formed rivers immediately.
    env.setLevel(0);
    for (let i = 0; i < 180; i++) env.update(1);
  };

  p.windowResized = () => {
    p.resizeCanvas(p.windowWidth, p.windowHeight);
    computeTransform();
  };

  function computeTransform() {
    scale = Math.min(p.width / VW, p.height / VH);
    tx = (p.width - VW * scale) / 2;
    ty = (p.height - VH * scale) / 2;
    input.setTransform(scale, tx, ty);
  }

  function leadPt(pt) {
    return pt ? { x: pt.x, y: pt.y - LEAD_OFFSET } : { ...HIDDEN };
  }

  p.draw = () => {
    const dt60 = Math.min(p.deltaTime / 16.667, 6); // 60fps-normalized, clamped

    p.background(0);

    // Portrait? Ask the player to rotate.
    if (p.height > p.width) {
      drawRotateOverlay();
      return;
    }

    // Fingers (already left/right sorted) -> lead-offset ship points.
    const f = input.getFingers();
    const leftPt = leadPt(f.left);
    const rightPt = f.count >= 2 ? leadPt(f.right) : { ...HIDDEN };

    // Environment animates in every state for ambiance.
    if (state === STATE.PLAYING) env.setLevel(logic.level);
    env.update(dt60);

    if (state === STATE.PLAYING) {
      logic.checkCollisions(env, leftPt, rightPt);
      logic.update(dt60, f.count);
      if (logic.gameOver) state = STATE.GAMEOVER;
    } else if (state === STATE.COUNTDOWN) {
      countdownT += dt60 / 60;
      // Track fingers during countdown but no scoring/damage.
      logic.checkCollisions(env, leftPt, rightPt);
      if (countdownT >= COUNTDOWN_SEC) state = STATE.PLAYING;
    }

    // --- render world ---
    p.push();
    p.translate(tx, ty);
    p.scale(scale);
    // Clip-ish: fill virtual bg
    p.noStroke();
    p.fill(0);
    p.rect(0, 0, VW, VH);

    const tint = env.getLevelColor();
    // Only show safe/hit feedback while in-game; the menu shows calm rivers.
    const inGame = state === STATE.PLAYING || state === STATE.COUNTDOWN;
    env.draw(
      inGame && logic.leftInSafe, inGame && logic.rightInSafe,
      inGame && logic.leftWallHit, inGame && logic.rightWallHit
    );

    if (inGame) {
      player.draw(leftPt, rightPt, tint, logic.leftWallHit, logic.rightWallHit);
    }

    drawHUD();
    p.pop();

    // letterbox bars (outside virtual area)
    drawLetterbox();
  };

  // ---------------------------------------------------------------- HUD/screens
  function drawHUD() {
    p.push();
    p.textAlign(p.CENTER, p.TOP);
    p.noStroke();

    if (state === STATE.PLAYING || state === STATE.COUNTDOWN) {
      // Score
      p.fill(255);
      p.textSize(44);
      p.text(addCommas(logic.totalScore), VW / 2, 18);
      // High score
      p.fill(150);
      p.textSize(20);
      p.text("BEST  " + addCommas(logic.highScore), VW / 2, 70);

      // Health bar (top-left)
      const hw = 320, hh = 16, hx = 30, hy = 30;
      p.fill(40);
      p.rect(hx, hy, hw, hh, 8);
      const frac = Math.max(0, logic.health / logic.maxHealth);
      const tint = env.getLevelColor();
      p.fill(tint[0], tint[1], tint[2]);
      p.rect(hx, hy, hw * frac, hh, 8);

      // Bonus meter (top-right)
      const bw = 320, bx = VW - 30 - bw, by = 30;
      p.fill(40);
      p.rect(bx, by, bw, hh, 8);
      p.fill(255, 230, 120);
      p.rect(bx, by, bw * logic.bonusProgress, hh, 8);
      p.fill(150);
      p.textAlign(p.RIGHT, p.TOP);
      p.textSize(16);
      p.text("LVL " + logic.level + "   x" + logic.bonusAchievedTotal, VW - 30, 54);
    }

    if (state === STATE.COUNTDOWN) {
      const n = Math.ceil(COUNTDOWN_SEC - countdownT);
      p.fill(255);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(180);
      p.text(n > 0 ? n : "GO", VW / 2, VH / 2);
    }

    if (state === STATE.START) {
      p.textAlign(p.CENTER, p.CENTER);
      p.fill(255);
      p.textSize(120);
      p.text("RIVULET", VW / 2, VH / 2 - 50);
      p.fill(180);
      p.textSize(34);
      p.text("two fingers — stay in the streams", VW / 2, VH / 2 + 50);
      p.fill(120 + 120 * (0.5 + 0.5 * Math.sin(p.millis() / 350)));
      p.textSize(30);
      p.text("tap to start", VW / 2, VH / 2 + 120);
      if (logic.highScore > 0) {
        p.fill(140);
        p.textSize(22);
        p.text("BEST  " + addCommas(logic.highScore), VW / 2, VH / 2 + 175);
      }
    }

    if (state === STATE.GAMEOVER) {
      p.textAlign(p.CENTER, p.CENTER);
      p.fill(255, 80, 80);
      p.textSize(90);
      p.text("WIPED OUT", VW / 2, VH / 2 - 80);
      p.fill(255);
      p.textSize(56);
      p.text(addCommas(logic.totalScore), VW / 2, VH / 2 + 5);
      if (logic.isNewHighScore) {
        p.fill(255, 230, 120);
        p.textSize(30);
        p.text("NEW BEST!", VW / 2, VH / 2 + 60);
      } else {
        p.fill(150);
        p.textSize(24);
        p.text("BEST  " + addCommas(logic.highScore), VW / 2, VH / 2 + 60);
      }
      p.fill(120 + 120 * (0.5 + 0.5 * Math.sin(p.millis() / 350)));
      p.textSize(28);
      p.text("tap to retry", VW / 2, VH / 2 + 130);
    }
    p.pop();
  }

  function drawLetterbox() {
    p.noStroke();
    p.fill(0);
    if (ty > 0) { p.rect(0, 0, p.width, ty); p.rect(0, p.height - ty, p.width, ty + 1); }
    if (tx > 0) { p.rect(0, 0, tx, p.height); p.rect(p.width - tx, 0, tx + 1, p.height); }
  }

  function drawRotateOverlay() {
    p.push();
    p.fill(255);
    p.textAlign(p.CENTER, p.CENTER);
    p.textSize(Math.min(p.width, p.height) * 0.06);
    p.text("↻  rotate to landscape", p.width / 2, p.height / 2);
    p.pop();
  }

  // ------------------------------------------------------------- tap handling
  let lastTapMs = -1;
  function handleTap() {
    // Debounce: touch + mouse can both fire for one tap on some browsers.
    const now = p.millis();
    if (now - lastTapMs < 300) return;
    lastTapMs = now;

    if (state === STATE.START) {
      logic.reset();
      countdownT = 0;
      env.prevLevel = -1;
      env.setLevel(0);
      state = STATE.COUNTDOWN;
    } else if (state === STATE.GAMEOVER) {
      logic.reset();
      state = STATE.START;
    }
  }

  // p5 fires these for touch and mouse; handleTap is debounced + state-gated.
  p.touchStarted = () => { handleTap(); return false; };
  p.mousePressed = () => { handleTap(); return false; };
});

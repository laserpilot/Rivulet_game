// main.js — p5 instance: virtual-canvas transform, state machine, HUD.
// Port of ofApp.mm orchestration. State: START -> COUNTDOWN -> PLAYING -> GAMEOVER.

import { Environment, VW, VH } from "./Environment.js";
import { GameLogic } from "./GameLogic.js";
import { Player } from "./Player.js";
import { Input } from "./Input.js";
import { ParticleSystem } from "./Particles.js";
import { EnemyField } from "./Enemies.js";
import { Backdrop } from "./Backdrop.js";
import { AudioEngine } from "./Audio.js";
import { addCommas } from "./util.js";

const LEAD_OFFSET = 80;     // ships sit above the thumbs (ofApp triDisplace)
const COUNTDOWN_SEC = 3;
const HIDDEN = { x: VW / 2, y: -500 };

const STATE = { START: "START", COUNTDOWN: "COUNTDOWN", PLAYING: "PLAYING", GAMEOVER: "GAMEOVER" };

new p5((p) => {
  let env, logic, player, input, particles, enemies, backdrop, scanlines, audio;
  // Mute toggle hit-area (virtual coords), shown on START / GAMEOVER.
  const muteBtn = { x: 28, y: VH - 78, w: 230, h: 52 };
  let state = STATE.START;
  let countdownT = 0;
  // virtual->screen transform
  let scale = 1, tx = 0, ty = 0;
  // juice
  let shake = 0;                 // 0..1 screen-shake intensity
  let prevLeftHit = false, prevRightHit = false;
  let prevEnemyL = false, prevEnemyR = false;
  let emberAccum = 0;            // throttles near-miss embers
  // level-transition flair
  let lastLevel = 0, flashV = 0, bannerT = 0, bannerLevel = 0;

  p.setup = () => {
    const c = p.createCanvas(p.windowWidth, p.windowHeight);
    c.elt.style.display = "block";
    p.pixelDensity(Math.min(p.displayDensity(), 2));
    env = new Environment(p);
    logic = new GameLogic();
    player = new Player(p);
    particles = new ParticleSystem(p);
    enemies = new EnemyField(p);
    backdrop = new Backdrop(p);
    scanlines = makeScanlines();
    audio = new AudioEngine();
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
    const tint = env.getLevelColor();
    shake = Math.max(0, shake - 0.05 * dt60);
    flashV = Math.max(0, flashV - 0.05 * dt60);
    bannerT = Math.max(0, bannerT - dt60 / 60);
    particles.update(dt60);
    backdrop.update(dt60);
    // Music warbles while hitting (only meaningful in-game).
    audio.setHit(state === STATE.PLAYING && (logic.leftWallHit || logic.rightWallHit || logic.enemyHit));
    audio.update(dt60);

    if (state === STATE.PLAYING) {
      logic.checkCollisions(env, leftPt, rightPt);

      // Enemies: move, then test each ship against its lane's enemies.
      enemies.setLevel(logic.level);
      enemies.update(dt60, env);
      const ehL = enemies.collide(leftPt, "left");
      const ehR = enemies.collide(rightPt, "right");
      logic.enemyHit = ehL || ehR;

      logic.update(dt60, f.count);

      // Level-up flair.
      if (logic.level > lastLevel) {
        lastLevel = logic.level;
        flashV = 1; bannerT = 1.8; bannerLevel = logic.level;
        shake = Math.min(1.2, shake + 0.4);
        backdrop.surge();
      }

      // --- juice events ---
      if (logic.leftWallHit && !prevLeftHit) triggerHit(leftPt);
      if (logic.rightWallHit && !prevRightHit) triggerHit(rightPt);
      if (ehL && !prevEnemyL) triggerHit(leftPt);
      if (ehR && !prevEnemyR) triggerHit(rightPt);
      prevEnemyL = ehL; prevEnemyR = ehR;
      if (logic.bonusBang) { triggerBonus(leftPt, rightPt); audio.bonus(); }
      if (logic.fingerLiftBang) audio.error();
      emberAccum += dt60;
      if (emberAccum > 2.5 && (logic.leftRisk > 0.6 || logic.rightRisk > 0.6)) {
        emberAccum = 0;
        if (logic.leftRisk > 0.6) emitEmber(leftPt, logic.leftRisk);
        if (logic.rightRisk > 0.6) emitEmber(rightPt, logic.rightRisk);
      }

      if (logic.gameOver) { triggerGameOver(leftPt, rightPt); state = STATE.GAMEOVER; }
    } else if (state === STATE.COUNTDOWN) {
      countdownT += dt60 / 60;
      // Track fingers during countdown but no scoring/damage.
      logic.checkCollisions(env, leftPt, rightPt);
      if (countdownT >= COUNTDOWN_SEC) state = STATE.PLAYING;
    }
    prevLeftHit = logic.leftWallHit; prevRightHit = logic.rightWallHit;

    const inGame = state === STATE.PLAYING || state === STATE.COUNTDOWN;

    // --- render world (shaken) ---
    p.push();
    p.translate(tx, ty);
    p.scale(scale);
    if (shake > 0.001) {
      const m = shake * shake * 26;
      p.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }
    p.noStroke();
    p.fill(0);
    p.rect(0, 0, VW, VH);

    backdrop.draw(tint);

    // Only show safe/hit feedback while in-game; the menu shows calm rivers.
    env.draw(
      inGame && logic.leftInSafe, inGame && logic.rightInSafe,
      inGame && logic.leftWallHit, inGame && logic.rightWallHit
    );

    if (state === STATE.PLAYING) enemies.draw();

    if (inGame) {
      player.draw(
        leftPt, rightPt, tint, logic.leftWallHit, logic.rightWallHit,
        inGame ? logic.leftRisk : 0, inGame ? logic.rightRisk : 0
      );
    }
    particles.draw();
    p.pop();

    // --- overlays + UI (stable, not shaken) ---
    p.push();
    p.translate(tx, ty);
    p.scale(scale);
    // Level-up flash wash.
    if (flashV > 0.001) {
      p.push();
      p.blendMode(p.ADD);
      p.noStroke();
      p.fill(tint[0], tint[1], tint[2], 150 * flashV);
      p.rect(0, 0, VW, VH);
      p.pop();
    }
    drawVignette();
    p.image(scanlines, 0, 0, VW, VH);
    drawHUD();
    if (bannerT > 0.001) drawLevelBanner();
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

    if (state === STATE.START || state === STATE.GAMEOVER) drawMuteButton();
    p.pop();
  }

  function drawMuteButton() {
    const on = audio.isEnabled();
    const cy = muteBtn.y + muteBtn.h / 2;
    const ix = muteBtn.x + 10;
    p.push();
    p.noStroke();
    // speaker body + cone
    p.fill(on ? 235 : 120);
    p.rect(ix, cy - 8, 9, 16, 2);
    p.triangle(ix + 7, cy - 14, ix + 7, cy + 14, ix + 21, cy);
    if (on) {
      p.noFill(); p.stroke(235); p.strokeWeight(2.5);
      p.arc(ix + 18, cy, 16, 26, -Math.PI / 3, Math.PI / 3);
      p.arc(ix + 18, cy, 30, 44, -Math.PI / 3, Math.PI / 3);
    } else {
      p.stroke(150); p.strokeWeight(3);
      p.line(ix + 26, cy - 11, ix + 44, cy + 11);
    }
    p.noStroke();
    p.fill(on ? 210 : 130);
    p.textAlign(p.LEFT, p.CENTER);
    p.textSize(26);
    p.text(on ? "SOUND ON" : "SOUND OFF", muteBtn.x + 64, cy + 1);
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

  // ------------------------------------------------------------------ post-fx
  // Cached scanline overlay (CRT feel) — drawn once into an offscreen buffer.
  function makeScanlines() {
    const g = p.createGraphics(VW, VH);
    g.clear();
    g.stroke(0, 0, 0, 55);
    g.strokeWeight(1);
    for (let y = 0; y < VH; y += 3) g.line(0, y, VW, y);
    return g;
  }

  // Radial vignette via the raw 2D context (respects the active p5 transform).
  function drawVignette() {
    const ctx = p.drawingContext;
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.32, VW / 2, VH / 2, VH * 0.82);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  function drawLevelBanner() {
    const fadeIn = Math.max(0, Math.min(1, (1.8 - bannerT) / 0.15));
    const fadeOut = Math.max(0, Math.min(1, bannerT / 0.6));
    const a = Math.min(fadeIn, fadeOut);
    p.push();
    p.textAlign(p.CENTER, p.CENTER);
    const tint = env.getLevelColor();
    p.fill(tint[0], tint[1], tint[2], 200 * a);
    p.textSize(78);
    p.text("LEVEL " + bannerLevel, VW / 2, VH * 0.26);
    p.fill(255, 255, 255, 255 * a);
    p.textSize(76);
    p.text("LEVEL " + bannerLevel, VW / 2, VH * 0.26);
    p.pop();
  }

  // ----------------------------------------------------------------- juice fx
  function triggerHit(pt) {
    shake = Math.min(1.2, shake + 0.8);
    particles.burst(pt.x, pt.y, { count: 24, color: [255, 70, 50], speed: 10, size: 8, life: 30, drag: 0.9 });
  }
  function triggerBonus(leftPt, rightPt) {
    shake = Math.min(1.2, shake + 0.25);
    for (const pt of [leftPt, rightPt]) {
      particles.burst(pt.x, pt.y, { count: 28, color: [255, 210, 90], speed: 8, size: 7, life: 52, drag: 0.93 });
    }
  }
  function triggerGameOver(leftPt, rightPt) {
    shake = 1.2;
    // Fall back to mid-screen if a ship is hidden (e.g. finger-lift death).
    const pts = [leftPt, rightPt].map((pt) => (pt && pt.y > -100 ? pt : { x: VW / 2, y: VH / 2 }));
    for (const pt of pts) {
      particles.burst(pt.x, pt.y, { count: 40, color: [255, 80, 60], speed: 14, size: 9, life: 48, drag: 0.92 });
    }
  }
  function emitEmber(pt, risk) {
    particles.burst(pt.x, pt.y, { count: 2, color: [255, 200 - 120 * risk, 60], speed: 3, size: 4, life: 22, drag: 0.9 });
  }

  // ------------------------------------------------------------- tap handling
  let lastTapMs = -1;
  function handleTap() {
    // Debounce: touch + mouse can both fire for one tap on some browsers.
    const now = p.millis();
    if (now - lastTapMs < 300) return;
    lastTapMs = now;

    // Resume/init audio on the user gesture (idempotent).
    audio.init();

    // Mute toggle (only shown on START / GAMEOVER) takes the tap.
    if (state === STATE.START || state === STATE.GAMEOVER) {
      const vx = (p.mouseX - tx) / scale, vy = (p.mouseY - ty) / scale;
      if (vx >= muteBtn.x && vx <= muteBtn.x + muteBtn.w && vy >= muteBtn.y && vy <= muteBtn.y + muteBtn.h) {
        audio.toggleMute();
        return;
      }
    }

    if (state === STATE.START) {
      logic.reset();
      enemies.reset();
      prevEnemyL = prevEnemyR = false;
      lastLevel = 0; flashV = 0; bannerT = 0;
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

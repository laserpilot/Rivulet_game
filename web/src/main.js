// main.js — p5 instance: virtual-canvas transform, state machine, HUD.
// Port of ofApp.mm orchestration. State: START -> COUNTDOWN -> PLAYING -> GAMEOVER.

import { Environment, VW, VH, setVirtualWidth } from "./Environment.js";
import { GameLogic, MODES, MODE_ORDER } from "./GameLogic.js";
import { Player } from "./Player.js";
import { Input } from "./Input.js";
import { ParticleSystem } from "./Particles.js";
import { EnemyField } from "./Enemies.js";
import { Backdrop } from "./Backdrop.js";
import { AudioEngine } from "./Audio.js";
import { TrickTracker, trickById, TRICKS, TRICK_LIST } from "./Tricks.js";
import { addCommas } from "./util.js";

const LEAD_OFFSET = 80;     // ships sit above the thumbs (ofApp triDisplace)
const COUNTDOWN_SEC = 3;
const HIDDEN = { x: VW / 2, y: -500 };

const STATE = { START: "START", COUNTDOWN: "COUNTDOWN", PLAYING: "PLAYING", GAMEOVER: "GAMEOVER" };

new p5((p) => {
  let env, logic, player, input, particles, enemies, backdrop, scanlines, audio;
  // Mute toggle hit-area (virtual coords), shown on START / GAMEOVER.
  const muteBtn = { x: 28, y: VH - 78, w: 230, h: 52 };
  // Difficulty selection (START screen).
  let selectedMode = localStorage.getItem("rivulet.mode") || "normal";
  const MODE_BTN = MODE_ORDER.map((m, i) => {
    const w = 220, gap = 26, total = 3 * w + 2 * gap, x0 = VW / 2 - total / 2;
    return { mode: m, x: x0 + i * (w + gap), y: Math.round(VH * 0.5), w, h: 104 };
  });
  let bonusFlashT = 0; // bonus-achieved UI flash (1 -> 0)
  let fontDisplay, fontSolid, fontLight; // Lovelo Line Bold / Black / Line Light
  let state = STATE.START;

  p.preload = () => {
    fontDisplay = p.loadFont("assets/fonts/lovelo-line-bold.otf");
    fontSolid = p.loadFont("assets/fonts/lovelo-black.otf");
    fontLight = p.loadFont("assets/fonts/lovelo-line-light.otf");
  };

  // Apply a loaded font + size, with optional letter-spacing (Canvas2D tracking).
  function setFont(font, size, tracking = 0) {
    if (font) p.textFont(font);
    p.textSize(size);
    p.drawingContext.letterSpacing = tracking + "px";
  }
  function resetTracking() { p.drawingContext.letterSpacing = "0px"; }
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
  // combo / style flair
  let prevClears = 0;            // last-seen env.pieceClears (delta = new clears)
  let prevMultInt = 1;           // last whole multiplier (detects milestone crossings)
  let comboFlashT = 0;           // multiplier-readout pulse (1 -> 0)
  // trick zones
  const tricks = new TrickTracker();
  let timeScale = 1;             // global slow-mo factor (eased toward 0.35 in a zone)
  let prevInZone = false;        // was the play line inside a zone last frame?
  let zoneVis = 0;               // eased 0..1 for the in-zone screen wash
  let zoneActiveNow = false;     // is the play line in a zone this frame? (HUD prompt)
  let curTrickId = 0;            // trick id of the current zone (0 = none)
  let curBand = null;            // on-screen trick band {yTop,yBot,trick} or null
  let prevBandPresent = false;   // band-appeared edge detector
  let telegraphConsumed = false; // has the current band's trick been landed? (hides the label)
  let playLineY = null;          // avg ship y this frame (telegraph "passed" test)
  let flowFlashT = 0;            // white->blue flash when FLOW gains (1 -> 0)
  // Adaptive resolution: this game's heavy Canvas2D drawing can starve the frame
  // (and thus input sampling) on slower GPUs / very high-DPI Android. If sustained
  // FPS is low we step the pixel density down (4x fewer pixels at 2->1), which
  // recovers framerate and touch responsiveness with only a slight softening.
  let renderDensity = 2;
  let perfAccumMs = 0, perfFrames = 0;
  function maybeAdaptQuality() {
    perfAccumMs += p.deltaTime; perfFrames++;
    if (perfFrames < 90) return;            // ~1.5s window
    const fps = 1000 / (perfAccumMs / perfFrames);
    perfAccumMs = 0; perfFrames = 0;
    if (fps < 50 && renderDensity > 1) {
      renderDensity = renderDensity > 1.5 ? 1.5 : 1;
      p.pixelDensity(renderDensity);
      p.resizeCanvas(p.windowWidth, p.windowHeight);
      computeTransform();
    }
  }
  // Style notification zone (top-right, under the multiplier): a short stack of
  // transient labels (segment grades, milestones) that explain the multiplier.
  let notes = [];                // {text, color:[r,g,b], t:1->0, big}
  function pushNote(text, color, big = false) {
    notes.unshift({ text, color: [color[0], color[1], color[2]], t: 1, big });
    if (notes.length > 4) notes.pop();
  }

  p.setup = () => {
    const c = p.createCanvas(p.windowWidth, p.windowHeight);
    c.elt.style.display = "block";
    renderDensity = Math.min(p.displayDensity(), 2);
    p.pixelDensity(renderDensity);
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
    logic.setMode(selectedMode);
    env.setMode(selectedMode);
    enemies.setMode(selectedMode);
    // Prime the noise arrays so the menu shows fully-formed rivers immediately.
    env.setLevel(0);
    for (let i = 0; i < 180; i++) env.update(1);
  };

  p.windowResized = () => {
    p.resizeCanvas(p.windowWidth, p.windowHeight);
    computeTransform();
  };

  function computeTransform() {
    // Widen the virtual canvas to the device aspect (capped) so it fills the
    // screen — no more pillar-box bars eating play space on modern phones. On
    // screens narrower than the 1136:640 floor we still letterbox as before.
    if (p.width > 0 && p.height > 0) setVirtualWidth(VH * (p.width / p.height));
    // Re-center the START mode buttons for the (now possibly wider) canvas — their
    // x was computed once at import against the old width.
    const total = 3 * 220 + 2 * 26, x0 = VW / 2 - total / 2;
    MODE_BTN.forEach((b, i) => { b.x = x0 + i * (220 + 26); });
    scale = Math.min(p.width / VW, p.height / VH);
    tx = (p.width - VW * scale) / 2;
    ty = (p.height - VH * scale) / 2;
    input.setTransform(scale, tx, ty);
  }

  function leadPt(pt) {
    return pt ? { x: pt.x, y: pt.y - LEAD_OFFSET } : { ...HIDDEN };
  }

  p.draw = () => {
    maybeAdaptQuality();
    const rawDt60 = Math.min(p.deltaTime / 16.667, 6); // 60fps-normalized, clamped
    // Slow-mo: ease the world's time-scale toward 0.35 while the play line is in a
    // trick zone (uses last frame's state — a 1-frame lag is imperceptible). Every
    // system consumes this one dt60, so the whole world slows together; fingers
    // (read in real time) stay responsive, giving generous time for the gesture.
    // Once the trick is landed we release back to full speed even if still inside
    // the band, so completing a trick snaps the pacing back up.
    const slowing = prevInZone && state === STATE.PLAYING && !tricks.done;
    const targetTS = slowing ? 0.35 : 1;
    const tsRate = targetTS < timeScale ? 0.18 : 0.45; // ease into slow-mo, snap out of it
    timeScale += (targetTS - timeScale) * Math.min(1, tsRate * rawDt60);
    const dt60 = rawDt60 * timeScale;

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
    env.director.active = state === STATE.PLAYING; // only inject set-pieces in play
    env.update(dt60);
    // New clean set-piece clears since last frame (Director latches into env).
    const newClears = env.pieceClears - prevClears;
    prevClears = env.pieceClears;
    const tint = env.getLevelColor();

    // Trick-zone state at the play line (the average y of the active ships). The
    // band scrolls down with the world; "in zone" = a ship is over a tagged row.
    let playY = null;
    if (leftPt.y > -100) playY = leftPt.y;
    if (rightPt.y > -100) playY = playY == null ? rightPt.y : (playY + rightPt.y) / 2;
    const curTrick = state === STATE.PLAYING && playY != null ? env.zoneAt(playY) : 0;
    const inZone = curTrick > 0;
    zoneActiveNow = inZone;
    curTrickId = curTrick;
    playLineY = playY;
    // Track the on-screen band; reset the "consumed" latch when a fresh band
    // crests the top (so the telegraph hides for a band you've already done, but
    // re-arms for the next one).
    curBand = state === STATE.PLAYING ? env.zoneBandExtent() : null;
    const bandPresent = !!curBand;
    if (bandPresent && !prevBandPresent) telegraphConsumed = false;
    prevBandPresent = bandPresent;
    flowFlashT = Math.max(0, flowFlashT - 0.035 * rawDt60);
    zoneVis += ((inZone ? 1 : 0) - zoneVis) * Math.min(1, 0.2 * rawDt60);
    // Exhale: ease the channel-merge toward the logic super-state.
    env.exhale += ((logic.superActive ? 1 : 0) - env.exhale) * Math.min(1, 0.12 * rawDt60);
    shake = Math.max(0, shake - 0.05 * dt60);
    flashV = Math.max(0, flashV - 0.05 * dt60);
    bannerT = Math.max(0, bannerT - dt60 / 60);
    bonusFlashT = Math.max(0, bonusFlashT - 0.02 * dt60);
    comboFlashT = Math.max(0, comboFlashT - 0.04 * dt60);
    for (const nt of notes) nt.t -= 0.011 * dt60;
    if (notes.length) notes = notes.filter((nt) => nt.t > 0);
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

      // Tell logic whether we're inside an authored set-piece (for segment
      // grading) and bank any clears so update() grades + rewards them.
      logic.inSegment = env.director.inPiece;
      if (newClears > 0) logic.registerClear(newClears);

      // Feed the gesture recognizer (position-based; uses real wall-clock time).
      // rawDiff (stable pointer order) lets it see a left/right swap for switchback.
      const fh = input.sampleHistory(p.millis());
      const raw = input.getRawPointers();
      const rawDiff = raw.length >= 2 ? raw[0].x - raw[1].x : null;
      tricks.update(inZone, curTrick, { count: fh.count, sep: fh.sep, rawDiff });

      logic.update(dt60, f.count, inZone);

      // Trick landed: pay it out + juice (registerTrick after update so its
      // one-frame flags survive to the reads just below).
      if (tricks.justSucceeded) {
        logic.registerTrick();
        comboFlashT = 1;
        flowFlashT = 1;
        telegraphConsumed = true;
        shake = Math.min(1.2, shake + 0.2);
        const tk = trickById(tricks.trickId);
        pushNote((tk ? tk.label : "TRICK") + "!", tint, true);
        audio.bonus();
        for (const pt of [leftPt, rightPt]) {
          if (pt.y > -100) particles.burst(pt.x, pt.y, { count: 22, color: tint, speed: 8, size: 7, life: 46, drag: 0.92 });
        }
      }
      if (logic.superBang) {
        pushNote("✦ EXHALE ✦", [170, 235, 255], true);
        shake = Math.min(1.2, shake + 0.4);
        backdrop.surge();
        particles.burst(VW / 2, VH * 0.46, { count: 48, color: [170, 235, 255], speed: 13, size: 8, life: 58, drag: 0.93 });
      }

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
      if (logic.bonusBang) {
        triggerBonus(leftPt, rightPt); audio.bonus(); bonusFlashT = 1;
        pushNote("BONUS +" + addCommas(logic.bonusScoreAmount), [255, 225, 140], true);
      }
      if (logic.fingerLiftBang) audio.error();

      // --- combo / style flair ---
      // Clean clears post a graded notification (this is what makes the
      // multiplier legible — you see the segment you just earned).
      if (logic.clearBang) {
        const g = logic.lastSegmentGrade;
        const label = g >= 0.92 ? "PERFECT SEGMENT" : g >= 0.6 ? "CLEAN SEGMENT"
          : g > 0.15 ? "SEGMENT CLEAR" : "SEGMENT";
        pushNote(label, tint, g >= 0.92);
        if (g > 0.15) { triggerClear(leftPt, rightPt, tint); comboFlashT = 1; }
      }
      const mInt = Math.floor(logic.multiplier);
      if (mInt > prevMultInt && mInt >= 2) { // crossed a whole multiplier upward
        comboFlashT = 1;
        pushNote("x" + mInt + " COMBO", tint, true);
        const rx = VW - 90;
        particles.burst(rx, 70, { count: 16, color: tint, speed: 7, size: 6, life: 40, drag: 0.92 });
      }
      prevMultInt = mInt;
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
    prevInZone = inZone;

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

    if (state === STATE.PLAYING) { drawZoneBand(); enemies.draw(); }

    if (inGame) {
      player.draw(
        leftPt, rightPt, tint, logic.leftWallHit, logic.rightWallHit,
        logic.leftRisk, logic.rightRisk,
        logic.health / logic.maxHealth, logic.leftInSafe, logic.rightInSafe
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
    // Exhale bloom — a soft sustained wash while the super-state runs, breathing.
    // In the final stretch it blinks so you feel the exhale ending without having
    // to watch the meter.
    if (env.exhale > 0.01) {
      const sp = logic.superProgress; // 1 -> 0 over the window
      let amp = 0.6 + 0.4 * Math.sin(p.millis() * 0.004);
      if (logic.superActive && sp > 0 && sp < 0.32) {
        const blink = 0.5 + 0.5 * Math.sin(p.millis() * 0.03);
        amp *= 0.35 + 0.65 * blink;
      }
      p.push();
      p.blendMode(p.ADD);
      p.noStroke();
      p.fill(120, 210, 255, 64 * env.exhale * amp);
      p.rect(0, 0, VW, VH);
      p.pop();
    }
    drawVignette();
    p.image(scanlines, 0, 0, VW, VH);
    // In-zone screen wash — a soft luminance inversion that eases in while you're
    // inside a trick zone, reinforcing the slow-mo "different rules now" cue.
    if (zoneVis > 0.01) {
      p.push();
      p.blendMode(p.DIFFERENCE);
      p.noStroke();
      p.fill(150 * zoneVis);
      p.rect(0, 0, VW, VH);
      p.pop();
      p.blendMode(p.BLEND);
    }
    if (state === STATE.PLAYING) drawTrickTelegraph();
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
    if (fontSolid) p.textFont(fontSolid); // Lovelo Black base for HUD/labels

    if (state === STATE.PLAYING || state === STATE.COUNTDOWN) {
      const tint = env.getLevelColor();
      const t = p.millis();

      // === Center: score + a thin, unobtrusive level line (keep the play
      //     sightline clear). =================================================
      p.textAlign(p.CENTER, p.TOP);
      p.fill(235);
      setFont(fontSolid, 38, 3);
      p.text(addCommas(logic.totalScore), VW / 2, 8);
      resetTracking();
      const llW = 240, llH = 5, llX = VW / 2 - llW / 2, llY = 58;
      p.fill(40); p.rect(llX, llY, llW, llH, 3);
      p.fill(tint[0], tint[1], tint[2]); p.rect(llX, llY, llW * logic.levelProgress, llH, 3);
      setFont(fontSolid, 12, 1);
      p.fill(120); p.textAlign(p.RIGHT, p.CENTER);
      p.text(logic.level, llX - 8, llY + llH / 2);
      p.textAlign(p.LEFT, p.CENTER);
      p.text(logic.level + 1, llX + llW + 8, llY + llH / 2);
      resetTracking();

      // === Left: HEALTH — your life, the only stat on this side. =============
      const hw = 270, hh = 16, hx = 30, hy = 34;
      const frac = Math.max(0, logic.health / logic.maxHealth);
      const hc = frac < 0.3 ? [255, 70, 70] : tint;
      p.textAlign(p.LEFT, p.BOTTOM); p.fill(150); setFont(fontSolid, 14, 1);
      p.text("HEALTH", hx, hy - 4); resetTracking();
      p.fill(35); p.rect(hx, hy, hw, hh, 8);
      p.fill(hc[0], hc[1], hc[2]); p.rect(hx, hy, hw * frac, hh, 8);

      // FLOW meter — 3 pips fed by landed tricks. While the exhale super-state
      // runs, the row becomes a single draining EXHALE bar. Left, under HEALTH.
      const fpN = 3, fpw = 78, fph = 12, fgap = 10, fx = hx, fy = 78;
      const fullW = fpN * fpw + (fpN - 1) * fgap;
      if (logic.superActive) {
        const ending = logic.superProgress < 0.32;
        const blink = ending ? 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.03)) : 1;
        const br = (0.7 + 0.3 * Math.sin(t * 0.012)) * blink;
        p.textAlign(p.LEFT, p.BOTTOM); p.fill(150, 235, 255, 255 * br); setFont(fontSolid, 13, 2);
        p.text(ending ? "✦ EXHALE ENDING" : "✦ EXHALE", fx, fy - 4); resetTracking();
        p.fill(35); p.rect(fx, fy, fullW, fph, 5);
        p.fill(140, 225, 255, 255 * blink); p.rect(fx, fy, fullW * logic.superProgress, fph, 5);
      } else {
        p.textAlign(p.LEFT, p.BOTTOM); p.fill(150 + 105 * flowFlashT, 210 + 45 * flowFlashT, 235 + 20 * flowFlashT); setFont(fontSolid, 13, 1);
        p.text("FLOW", fx, fy - 4); resetTracking();
        // Fill flashes WHITE on a gain and fades back to blue, with a brief pop.
        const fr = 150 + (255 - 150) * flowFlashT;
        const fg = 220 + (255 - 220) * flowFlashT;
        const fb = 245;
        let fpx = fx;
        for (let i = 0; i < fpN; i++) {
          const ff = Math.max(0, Math.min(1, logic.superMeter * fpN - i));
          p.fill(35); p.rect(fpx, fy, fpw, fph, 5);
          if (ff > 0) {
            const grow = 1 + 0.5 * flowFlashT * ff; // newest pip pops slightly
            p.fill(fr, fg, fb);
            p.rect(fpx, fy - (fph * (grow - 1)) / 2, fpw * ff, fph * grow, 5);
          }
          fpx += fpw + fgap;
        }
      }

      // === Right: SCORE BOOSTERS — the two things that grow your score, side
      //     by side. STYLE multiplier (scales the score rate) on top, the
      //     survival BONUS meter (flat +lumps over time) right beneath it. =====
      const rx = VW - 30; // right edge for right-aligned text
      const mult = logic.multiplier;
      const num = "x" + mult.toFixed(1);
      const norm = logic.comboMax > 1 ? (mult - 1) / (logic.comboMax - 1) : 0; // 0..1 vs mode cap
      // HEAT on an ABSOLUTE scale so it reads the same in every mode: ~1x is cool
      // and average, 2x is hot, 3x+ is exceptional. Drives whiteness + a growing
      // chromatic-aberration jitter so a high multiplier looks like it's on fire.
      const heat = Math.min(1, Math.max(0, (mult - 1) / 2.4));
      const flash = comboFlashT;
      const cw = Math.min(1, heat + 0.5 * flash); // core whiteness
      const mc = [
        tint[0] + (255 - tint[0]) * cw,
        tint[1] + (255 - tint[1]) * cw,
        tint[2] + (255 - tint[2]) * cw,
      ];
      const mSize = (40 + 12 * norm) * (1 + 0.14 * flash);
      const mAlpha = mult < 1.05 ? 110 : 255;
      p.textAlign(p.RIGHT, p.TOP);
      // Chromatic-aberration fringe — R/G/B split with per-frame jitter that grows
      // with heat (spikes on a flash). Only the FRINGE jitters; the core stays
      // crisp and readable. Drawn additively behind the core.
      const hot = Math.max(heat, flash * 0.6);
      if (hot > 0.05) {
        const ca = 2 + hot * 7;
        const jx = (Math.random() * 2 - 1) * hot * 3;
        const jy = (Math.random() * 2 - 1) * hot * 2.2;
        p.push();
        p.blendMode(p.ADD);
        setFont(fontDisplay, mSize, 3);
        p.fill(255, 45, 75, 200 * hot); p.text(num, rx - ca + jx, 6 + jy);
        p.fill(60, 255, 150, 110 * hot); p.text(num, rx + jx * 0.5, 6 - jy);
        p.fill(55, 135, 255, 200 * hot); p.text(num, rx + ca + jx, 6 - jy);
        p.pop();
      }
      if (heat > 0.02 || flash > 0.01) { // soft glow underlay
        p.push();
        p.blendMode(p.ADD);
        setFont(fontDisplay, mSize, 3);
        p.fill(mc[0], mc[1], mc[2], (40 + 120 * heat) * (0.4 + 0.6 * flash) + 40 * heat);
        p.text(num, rx, 6);
        p.pop();
      }
      setFont(fontDisplay, mSize, 3);
      p.fill(mc[0], mc[1], mc[2], mAlpha);
      p.text(num, rx, 6);
      resetTracking();
      // Caption — tucked just under the number (was floating low over the bonus).
      p.textAlign(p.RIGHT, p.TOP); setFont(fontSolid, 12, 2);
      p.fill(mc[0], mc[1], mc[2], 165);
      p.text("STYLE × SCORE", rx, 60);
      resetTracking();

      // Bonus meter (survival lumps) — pulled up under the caption with a clear gap.
      const bw = 230, bh = 14, bx = rx - bw, by = 98;
      const prog = logic.bonusProgress;
      p.textAlign(p.RIGHT, p.BOTTOM); p.fill(255, 225, 140); setFont(fontSolid, 13, 1);
      p.text("BONUS  x" + logic.bonusAchievedTotal, rx, by - 4); resetTracking();
      p.fill(35); p.rect(bx, by, bw, bh, 7);
      const fc = bonusFlashT > 0 ? 255 * (0.5 + 0.5 * Math.sin(t * 0.05)) : 0;
      p.fill(255, 225 + fc * 0.12, 140 + fc * 0.45); p.rect(bx, by, bw * prog, bh, 7);
      if (prog > 0.8) {
        p.fill(255, 240, 170, 90 * (0.5 + 0.5 * Math.sin(t * 0.02)));
        p.rect(bx, by, bw * prog, bh, 7);
      }

      // Live source indicator — shows WHAT is feeding the multiplier right now.
      const risk = Math.max(logic.leftRisk, logic.rightRisk);
      const building = logic.leftInSafe && logic.rightInSafe &&
        !(logic.leftWallHit || logic.rightWallHit || logic.enemyHit);
      if (building && risk > 0.4) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 0.012);
        p.textAlign(p.RIGHT, p.TOP); setFont(fontSolid, 17, 2);
        p.fill(tint[0], tint[1], tint[2], 255 * pulse);
        p.text("▲ NEAR MISS", rx, 120);
        resetTracking();
      }

      // Notification stack (segment grades, milestones, bonus lumps) — newest
      // on top, fades. One place for every "your score went up" event.
      let ny = 148;
      for (const nt of notes) {
        const a = Math.min(1, nt.t * 1.6);
        p.textAlign(p.RIGHT, p.TOP);
        setFont(fontSolid, nt.big ? 26 : 20, 2);
        p.fill(nt.color[0], nt.color[1], nt.color[2], 255 * a);
        p.text(nt.text, rx - (1 - nt.t) * 16, ny);
        resetTracking();
        ny += nt.big ? 34 : 28;
      }

    }

    if (state === STATE.COUNTDOWN) {
      const n = Math.ceil(COUNTDOWN_SEC - countdownT);
      p.fill(255);
      p.textAlign(p.CENTER, p.CENTER);
      setFont(fontDisplay, 200);
      p.text(n > 0 ? n : "GO", VW / 2, VH / 2);
      resetTracking();
    }

    if (state === STATE.START) {
      p.textAlign(p.CENTER, p.CENTER);
      const tint = env.getLevelColor();
      // Title — Lovelo Line Bold, tracked, with a soft level-hue echo behind.
      setFont(fontDisplay, 132, 14);
      p.fill(tint[0], tint[1], tint[2], 90);
      p.text("RIVULET", VW / 2 + 3, VH * 0.25 + 3);
      p.fill(255);
      p.text("RIVULET", VW / 2, VH * 0.25);
      resetTracking();
      setFont(fontLight, 28, 6);
      p.fill(170);
      p.text("TWO FINGERS · STAY IN THE STREAMS", VW / 2, VH * 0.385);
      resetTracking();

      // Difficulty buttons.
      for (const b of MODE_BTN) drawModeButton(b);

      // Gesture legend (animated two-dot diagrams).
      drawGestureLegend();

      setFont(fontSolid, 24, 4);
      p.fill(120 + 120 * (0.5 + 0.5 * Math.sin(p.millis() / 350)));
      p.text("TAP ANYWHERE TO START", VW / 2, VH * 0.92);
      resetTracking();
    }

    if (state === STATE.GAMEOVER) {
      p.textAlign(p.CENTER, p.CENTER);
      setFont(fontDisplay, 96, 8);
      p.fill(255, 80, 80);
      p.text("WIPED OUT", VW / 2, VH * 0.24);
      resetTracking();
      // Blended total, then the survival + style breakdown the multiplier earned.
      setFont(fontSolid, 64, 4);
      p.fill(255);
      p.text(addCommas(logic.totalScore), VW / 2, VH * 0.42);
      resetTracking();
      const goTint = env.getLevelColor();
      setFont(fontSolid, 22, 2);
      p.fill(170);
      p.text("SURVIVAL  " + addCommas(logic.survivalScore), VW / 2 - 200, VH * 0.525);
      p.fill(goTint[0], goTint[1], goTint[2]);
      p.text("STYLE  +" + addCommas(logic.styleBonus), VW / 2 + 200, VH * 0.525);
      p.fill(130);
      p.text("PEAK COMBO  x" + logic.maxMultiplier.toFixed(1), VW / 2, VH * 0.585);
      resetTracking();
      if (logic.isNewHighScore) {
        setFont(fontSolid, 30, 6);
        p.fill(255, 230, 120);
        p.text("NEW BEST!", VW / 2, VH * 0.66);
      } else {
        setFont(fontSolid, 24, 3);
        p.fill(150);
        p.text(logic.modeLabel + " BEST  " + addCommas(logic.highScore), VW / 2, VH * 0.66);
      }
      resetTracking();
      setFont(fontSolid, 26, 4);
      p.fill(120 + 120 * (0.5 + 0.5 * Math.sin(p.millis() / 350)));
      p.text("TAP TO RETRY", VW / 2, VH * 0.75);
      resetTracking();
    }

    if (state === STATE.START || state === STATE.GAMEOVER) drawMuteButton();
    resetTracking();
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
    setFont(fontSolid, 22, 2);
    p.text(on ? "SOUND ON" : "SOUND OFF", muteBtn.x + 64, cy + 1);
    resetTracking();
    p.pop();
  }

  function drawModeButton(b) {
    const sel = b.mode === selectedMode;
    const tint = env.getLevelColor();
    const best = logic.highScores[b.mode] || 0;
    p.push();
    p.noStroke();
    p.fill(sel ? p.color(tint[0], tint[1], tint[2], 45) : p.color(255, 12));
    p.rect(b.x, b.y, b.w, b.h, 14);
    p.noFill();
    if (sel) { p.stroke(tint[0], tint[1], tint[2]); p.strokeWeight(3); }
    else { p.stroke(255, 55); p.strokeWeight(1.5); }
    p.rect(b.x, b.y, b.w, b.h, 14);
    p.noStroke();
    p.textAlign(p.CENTER, p.CENTER);
    p.fill(sel ? 255 : 190);
    setFont(fontDisplay, 34, 4);
    p.text(MODES[b.mode].label, b.x + b.w / 2, b.y + 40);
    resetTracking();
    p.fill(sel ? 220 : 120);
    setFont(fontSolid, 17, 2);
    p.text(best > 0 ? "BEST  " + addCommas(best) : "—", b.x + b.w / 2, b.y + b.h - 28);
    resetTracking();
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

  // The scrolling trick band — a translucent inverted slab, washed and edge-lit in
  // the required trick's signature COLOR so each gesture reads at a glance. Drawn
  // in the world pass so it scrolls with the scene.
  function drawZoneBand() {
    const ext = curBand;
    if (!ext) return;
    const h = ext.yBot - ext.yTop;
    if (h < 1) return;
    const tk = trickById(ext.trick);
    const c = tk ? tk.color : [200, 220, 255];
    p.push();
    p.blendMode(p.DIFFERENCE);
    p.noStroke();
    p.fill(205);
    p.rect(0, ext.yTop, VW, h);
    p.pop();
    p.push();
    p.blendMode(p.ADD);
    p.noStroke();
    p.fill(c[0], c[1], c[2], 26); // soft color wash over the band body
    p.rect(0, ext.yTop, VW, h);
    p.stroke(c[0], c[1], c[2]);
    p.strokeWeight(4);
    p.line(0, ext.yTop, VW, ext.yTop);
    p.line(0, ext.yBot, VW, ext.yBot);
    p.pop();
    p.blendMode(p.BLEND);
  }

  // Animated two-dot diagram that *performs* a gesture in a loop, so the motion is
  // legible at a glance (especially switchback). Used on the approaching band and
  // in the START-screen legend. halfW = max dot offset from cx.
  function drawGestureDiagram(trickId, cx, cy, halfW, alpha = 1) {
    const tk = trickById(trickId);
    if (!tk) return;
    const c = tk.color;
    const t = (p.millis() % 1600) / 1600;            // 0..1 loop
    const ph = 0.5 - 0.5 * Math.cos(2 * Math.PI * t); // single converge pulse 0->1->0
    const ph2 = 0.5 - 0.5 * Math.cos(4 * Math.PI * t); // double pulse
    const sMax = halfW, sMin = halfW * 0.16;
    let xL, xR, yL = cy, yR = cy;
    if (trickId === TRICKS.PINCH.id) { const s = sMax - (sMax - sMin) * ph; xL = cx - s; xR = cx + s; }
    else if (trickId === TRICKS.SPREAD.id) { const s = sMin + (sMax - sMin) * ph; xL = cx - s; xR = cx + s; }
    else if (trickId === TRICKS.DOUBLE.id) { const s = sMax - (sMax - sMin) * ph2; xL = cx - s; xR = cx + s; }
    else if (trickId === TRICKS.SWITCHBACK.id) { const s = sMax * Math.cos(2 * Math.PI * t); xL = cx - s; xR = cx + s; yL = cy - halfW * 0.16; yR = cy + halfW * 0.16; }
    else { xL = cx - sMax; xR = cx + sMax; }
    const r = Math.max(4, halfW * 0.2);
    p.push();
    p.blendMode(p.ADD);
    p.stroke(c[0], c[1], c[2], 55 * alpha); p.strokeWeight(2);
    p.line(xL, yL, xR, yR);
    p.noStroke();
    for (const [x, y] of [[xL, yL], [xR, yR]]) {
      p.fill(c[0], c[1], c[2], 80 * alpha); p.circle(x, y, r * 2.4);
      p.fill(255, 255, 255, 235 * alpha); p.circle(x, y, r);
    }
    p.pop();
    p.blendMode(p.BLEND);
  }

  // START-screen gesture legend — the four tricks, each with its live diagram,
  // color-coded name, so players learn the vocabulary before playing.
  function drawGestureLegend() {
    const n = TRICK_LIST.length;
    const cellW = 248, totalW = n * cellW, x0 = VW / 2 - totalW / 2;
    const cy = VH * 0.78;
    p.textAlign(p.CENTER, p.CENTER);
    p.fill(150); setFont(fontSolid, 15, 3);
    p.text("THE TRICKS — PERFORM THESE IN THE GLOWING ZONES", VW / 2, VH * 0.69); resetTracking();
    for (let i = 0; i < n; i++) {
      const tk = TRICK_LIST[i];
      const cx = x0 + i * cellW + cellW / 2;
      drawGestureDiagram(tk.id, cx, cy, 42, 1);
      p.fill(tk.color[0], tk.color[1], tk.color[2]);
      setFont(fontSolid, 17, 2);
      p.text(tk.label, cx, cy + 40);
      resetTracking();
    }
  }

  // Trick telegraph — the required gesture's name rides just ahead of the band's
  // leading edge as it descends, so you read it on approach (well before it
  // reaches your thumbs), then it brightens with progress and confirms on success.
  // Clamped into the upper-middle so it never sits between the thumbs.
  function drawTrickTelegraph() {
    const band = curBand;
    if (!band) return;
    const tk = trickById(band.trick);
    if (!tk) return;
    const active = zoneActiveNow; // player is inside this band
    // Hide once the band has been completed (and you've left it) or has scrolled
    // past the play line without being done — it's no longer "upcoming".
    if (telegraphConsumed && !active) return;
    if (!active && playLineY != null && band.yBot > playLineY + 20) return;

    const ly = Math.max(VH * 0.20, Math.min(VH * 0.44, band.yBot - 24));
    const c = tk.color;
    p.push();
    p.textAlign(p.CENTER, p.CENTER);
    if (active && telegraphConsumed) {
      setFont(fontDisplay, 48, 8);
      p.fill(150, 245, 180, 255);
      p.text("✔ NICE", VW / 2, ly);
    } else {
      const pr = active ? tricks.progress : 0;
      const pulse = active ? (0.55 + 0.45 * pr) : (0.55 + 0.35 * Math.sin(p.millis() * 0.006));
      // Animated diagram above, color-coded label below.
      drawGestureDiagram(tk.id, VW / 2, ly - 6, 50, pulse);
      setFont(fontSolid, 22, 3);
      // White as you approach the trigger, settling into the trick's color.
      const w = active ? pr : 0;
      p.fill(c[0] + (255 - c[0]) * w, c[1] + (255 - c[1]) * w, c[2] + (255 - c[2]) * w, 255 * pulse);
      p.text(tk.label, VW / 2, ly + 40);
    }
    resetTracking();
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
    setFont(fontDisplay, 80, 10);
    p.fill(tint[0], tint[1], tint[2], 200 * a);
    p.text("LEVEL " + bannerLevel, VW / 2, VH * 0.26);
    p.fill(255, 255, 255, 255 * a);
    p.text("LEVEL " + bannerLevel, VW / 2, VH * 0.26);
    resetTracking();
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
  function triggerClear(leftPt, rightPt, tint) {
    shake = Math.min(1.2, shake + 0.15);
    for (const pt of [leftPt, rightPt]) {
      if (!pt || pt.y < -100) continue;
      particles.burst(pt.x, pt.y, { count: 20, color: tint, speed: 9, size: 7, life: 46, drag: 0.92 });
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

    const vx = (p.mouseX - tx) / scale, vy = (p.mouseY - ty) / scale;
    const inRect = (r) => vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h;

    // Mute toggle (shown on START / GAMEOVER) takes the tap.
    if ((state === STATE.START || state === STATE.GAMEOVER) && inRect(muteBtn)) {
      audio.toggleMute();
      return;
    }

    // Difficulty selection on START takes the tap (doesn't start the game).
    if (state === STATE.START) {
      for (const b of MODE_BTN) {
        if (inRect(b)) {
          selectedMode = b.mode;
          localStorage.setItem("rivulet.mode", b.mode);
          logic.setMode(b.mode);
          env.setMode(b.mode);
          return;
        }
      }
    }

    if (state === STATE.START) {
      logic.setMode(selectedMode);
      env.setMode(selectedMode);
      logic.reset();
      enemies.reset();
      enemies.setMode(selectedMode);
      prevEnemyL = prevEnemyR = false;
      lastLevel = 0; flashV = 0; bannerT = 0; bonusFlashT = 0;
      comboFlashT = 0; notes = []; prevMultInt = 1; prevClears = env.pieceClears;
      countdownT = 0;
      tricks.reset(); env.resetZones(); env.exhale = 0;
      prevInZone = false; timeScale = 1; zoneVis = 0; zoneActiveNow = false; curTrickId = 0;
      curBand = null; prevBandPresent = false; telegraphConsumed = false; flowFlashT = 0;
      env.prevLevel = -1;
      env.setLevel(0);
      env.director.reset();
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

# Rivulet

**▶ [Play it in your browser](https://laserpilot.github.io/Rivulet_game/)** — best on a phone, held in landscape with two thumbs.

A two-finger, landscape endless runner — a homage to *Super Hexagon* and other
brutally difficult games. Keep a fingertip inside each of two narrow, wandering
"safe streams" while the rivers escalate. Touch a wall or lift a finger and your
health drains; survive and you score.

The streams are **semi-procedural**: stretches of Perlin-noise "gates" act as
connective tissue between authored, learnable **set-pieces** (rhythmic patterns
where the two hands move together, in opposition, or asymmetrically) — the model
that makes the game masterable rather than just a reaction test.

Originally built in 2016 with [openFrameworks](https://openframeworks.cc/) for
iOS. This repo is its **web port** (p5.js), which is the active focus.

## Layout

```
web/      → the web port (p5.js) — active project
legacy/   → the original 2016 openFrameworks / iOS source + assets (reference)
```

## Run the web game

Serve the `web/` directory over HTTP (ES modules require it) and open it in a
browser. Landscape orientation, two fingers.

```sh
cd web
python3 -m http.server 8000
# then open http://localhost:8000
```

On desktop, use the browser dev tools' device toolbar with touch emulation.
The real feel test is a phone on the same network hitting your machine's LAN URL.

## Web port — architecture

p5.js (instance mode), rendered in a fixed 1136×640 virtual coordinate space
that scales to fit any screen. Mirrors the original's four systems:

| File | Role |
|------|------|
| `web/src/Environment.js` | The two streams, safe bands, scroll buffers (carry per-row lane fractions), containment math, mode modifiers, neon rendering |
| `web/src/Director.js`    | Sequences the scroll: noise **gate** ↔ authored **set-piece**, with seam blending and per-level tier unlocks |
| `web/src/setpieces.js`   | Authored set-piece library (together / opposite / asymmetric moves), authored in `(center, width)` or raw lane fractions |
| `web/src/GameLogic.js`   | Scoring, health, finger-lift penalty, collision, bonus, difficulty modes, level progress, high scores (localStorage) |
| `web/src/Player.js`      | The two triangle "ships" (tips outward) + health-bundle connector + trails + near-miss flare |
| `web/src/Enemies.js`     | In-lane obstacles you steer around (suppressed during set-pieces; per-mode frequency) |
| `web/src/Particles.js`   | Pooled additive particle system (hit/bonus/near-miss) |
| `web/src/Backdrop.js`    | Parallax depth field + ambient hue wash |
| `web/src/Audio.js`       | Web Audio music with hit-distortion warble, SFX, mute |
| `web/src/Input.js`       | Two-pointer touch tracking → virtual coordinates |
| `web/src/main.js`        | Virtual-canvas transform, state machine, HUD, screen-shake, post-fx, Lovelo typography |
| `web/src/levels.js`      | Level data table (noise/speed/width/hue) + endless escalation |
| `web/src/util.js`        | Signed noise, point-in-polygon, easing tween, formatting |

All rate-based logic is delta-time normalized to a 60 fps baseline, so the game
plays the same on 60 Hz and 120 Hz displays.

### How the streams are generated

The scroll buffers store a **lane fraction** (0..1) per row for each side. Each
scroll-step, the `Director` feeds the head one new sample — either the noise
**gate** (`Environment.gateSample`, the original look) or the next value of an
authored **set-piece**. `Environment` turns fractions into wall geometry via
containment math that *guarantees* the walls stay on-screen and never overlap
(a minimum center channel always remains), so set-pieces can be authored freely.

## Status

Playable and feature-rich:

- Semi-procedural streams: **noise gates + authored set-pieces** (the depth pass).
- **Difficulty modes** (Easy / Normal / Hard) with per-mode high scores.
- **Enemies** — obstacles that ride a lane (kept out of set-pieces).
- **Bonus** meter + per-level progress meter.
- **Juice** — screen shake, particles, ship trails, near-miss flares, level-up flair.
- **Audio** — looping music that warbles on hits, SFX, persistent mute.
- **Visual** — parallax backdrop, ambient hue, vignette + scanlines, Lovelo type.

**In progress (`explore/set-pieces` branch):** the set-piece engine + move
vocabulary; tuning by playtest.

**Not yet built:** Phase 2 — **style/combo scoring** (reward clean piece-clears
and near-misses with a multiplier); Phase 3 — **curated practice mode** (learn
individual pieces with instant retry); enemy-formation set-pieces; online
leaderboard; desktop controls.

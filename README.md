# Rivulet

A two-finger, landscape endless runner — a homage to *Super Hexagon* and other
brutally difficult games. Keep a fingertip inside each of two narrow, wandering
"safe streams" while the rivers escalate forever. Touch a wall or lift a finger
and your health drains; survive and you score.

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
| `web/src/Environment.js` | The two procedural noise rivers, safe bands, per-level escalation, neon rendering, mode difficulty modifiers |
| `web/src/GameLogic.js`   | Scoring, health, finger-lift penalty, collision, bonus, difficulty modes, level progress, high scores (localStorage) |
| `web/src/Player.js`      | The two glowing triangle "ships" + motion trails + near-miss flare |
| `web/src/Enemies.js`     | In-lane obstacles you steer a finger around |
| `web/src/Particles.js`   | Pooled additive particle system (hit/bonus/near-miss) |
| `web/src/Backdrop.js`    | Parallax depth field + ambient hue wash |
| `web/src/Audio.js`       | Web Audio music with hit-distortion warble, SFX, mute |
| `web/src/Input.js`       | Two-pointer touch tracking → virtual coordinates |
| `web/src/main.js`        | Virtual-canvas transform, state machine, HUD, screen-shake, post-fx |
| `web/src/levels.js`      | Level data table + endless escalation |
| `web/src/util.js`        | Signed noise, point-in-polygon, easing tween, formatting |

All rate-based logic is delta-time normalized to a 60 fps baseline, so the game
plays the same on 60 Hz and 120 Hz displays.

## Status

Playable and feature-rich:

- Two escalating procedural rivers, two-finger control, scoring, health, game-over.
- **Difficulty modes** (Easy / Normal / Hard) with per-mode high scores.
- **Enemies** — obstacles that ride a lane and force you to steer around them.
- **Bonus** meter + per-level progress meter.
- **Juice** — screen shake, particles, ship trails, near-miss flares, level-up flair.
- **Audio** — looping music that warbles on hits, SFX, persistent mute.
- **Visual** — parallax backdrop, ambient hue, vignette + scanline post-fx.

**Not yet built:** more obstacle variety, online leaderboard, desktop controls,
and a typographic/UI design pass.

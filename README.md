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
| `web/src/Environment.js` | The two procedural noise rivers, safe bands, per-level escalation, neon rendering |
| `web/src/GameLogic.js`   | Scoring, health, finger-lift penalty, collision, game-over, high score (localStorage) |
| `web/src/Player.js`      | The two glowing triangle "ships" |
| `web/src/Input.js`       | Two-pointer touch tracking → virtual coordinates |
| `web/src/main.js`        | Virtual-canvas transform, state machine, HUD |
| `web/src/levels.js`      | Level data table + endless escalation |
| `web/src/util.js`        | Signed noise, point-in-polygon, easing tween, formatting |

All rate-based logic is delta-time normalized to a 60 fps baseline, so the game
plays the same on 60 Hz and 120 Hz displays.

## Status

MVP core loop is playable: one mode (Normal), the two escalating rivers,
two-finger control, scoring, health, and game-over.

**Not yet ported:** Easy/Hard modes, bonus-meter polish, music + hit-distortion
audio, online leaderboard, desktop controls.

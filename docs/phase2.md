# Rivulet — Phase 2: Style / Combo Scoring

> Brief for picking this up in a fresh session. Active branch: `explore/set-pieces`.

## Context

Rivulet is a two-finger endless runner (2016 openFrameworks/iOS game, ported to
p5.js in `web/`). Repo root has `web/` (active) and `legacy/` (original
reference). The game is feature-complete: 3 difficulty modes, enemies, juice,
audio, post-fx, Lovelo typography. Recent depth work made the streams
**semi-procedural** — Perlin-noise "gates" connect authored **set-pieces**
(rhythmic patterns; hands move *together*, in *opposition* via converge/diverge,
or *asymmetrically*). Read `README.md` and
`web/src/{Director,setpieces,GameLogic,main}.js` first.

## The problem Phase 2 solves

The game plateaus: once you can survive, there's no expressive skill ceiling.
**Survival is the only goal, so "getting better" has no number.** Phase 2 adds a
**style/combo layer** so *barely surviving stylishly* beats *playing safe* —
mastery becomes a visible, chase-able score, independent of just lasting longer.
This is the Tony-Hawk / SSX trick: the multiplier is the real game.

## What to build

A **combo multiplier** that builds from skillful play and resets (or decays
hard) on a wall/enemy hit:

- **Sources that grow it:** clean **set-piece clears** (the Director already
  emits `pieceJustCleared`), sustained **near-misses** (`leftRisk`/`rightRisk`
  are already computed in `GameLogic.checkCollisions` — hugging the wall while
  staying safe = style), **dead-center precision** holds, and long **no-hit
  streaks**.
- **What kills it:** any wall or enemy hit drops the multiplier (full reset, or
  steep decay — tune by feel).
- **Scoring:** fold the multiplier into the score rate (or a parallel "style
  score"). Keep the existing `runScore` / `bonus` intact; the multiplier
  *scales* it.
- **HUD:** a prominent multiplier readout + juice on milestones (reuse the
  bonus-flash / popup pattern already in `main.js` `drawHUD`, and the particle
  bursts in `Particles.js`).

## Where it plugs in (most plumbing already exists)

- `GameLogic.update()` — add `combo` / `multiplier` state + the build/reset
  rules. Near-miss risk and `bonusBang` are already there.
- `Director.pieceJustCleared` — already signals a completed set-piece; reward it.
- `main.js` — trigger style popups / particles; draw the multiplier in the HUD.
- No geometry / Director architecture changes needed.

## Design decisions to make first (ask the user)

1. **Hit penalty:** full combo reset (punishing, Hexagon-ish) vs steep decay
   (forgiving). Affects how risk-tolerant play feels.
2. **Style emphasis:** should near-miss / risk be the *dominant* multiplier
   source (rewards living dangerously) or just one of several?
3. **Score model:** one blended score, or a separate "style score" shown
   alongside the survival score?
4. **Per-mode:** does Hard reward style more aggressively? Per-mode high scores
   already exist (`MODES` in `GameLogic.js`).

## Recommendation

- **Steep decay, not hard reset** — keeps runs from feeling instantly ruined and
  encourages recovery (more addictive).
- **Near-miss as the headline source** — it directly rewards the precision the
  set-pieces demand, and the plumbing (`leftRisk` / `rightRisk`) is already live.
- **One blended score** with the multiplier shown big — simplest to read; "your
  number went up" is the hook.
- Ship it small first (multiplier from near-miss + clean clears + streak, decay
  on hit, HUD readout), playtest the *feel* of chasing it, then tune weights.

## After Phase 2

- **Phase 3 — curated practice mode:** pick a set-piece, instant-retry to learn
  it (the "curated" half of endless + curated).
- **Enemy-formation set-pieces:** designed enemy patterns (gauntlet with one
  gap, pincer) as a piece type — the Director can script `EnemyField` formations.
- **Third/fourth-touch power (idea):** use an extra finger as an active ability
  for getting through the hardest passages — either a **shield** that tanks a
  bump/enemy without breaking the combo, or a **time-dilation** slow-mo that
  buys reaction time on tight *continuous* sweeps. Open questions: charge/cooldown
  vs a limited resource; should using it cost style (so purists avoid it)? It
  pairs naturally with the Phase 2 multiplier — e.g. shielding *preserves* combo,
  dilation lets you hold near-miss longer. Needs `Input` to surface a 3rd/4th
  pointer (currently sorted to left/right only).
- Online leaderboard; desktop control scheme.

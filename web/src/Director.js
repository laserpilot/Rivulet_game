// Director — sequences the scroll as: noise GATE <-> authored set-PIECE, with a
// short blend at each seam so walls don't teleport. Pieces unlock by level and
// are picked from a deterministic per-run shuffle. The gate reproduces the
// original noise look exactly via env.gateSample().

import { PIECES, maxTier } from "./setpieces.js";

const BLEND = 40;         // samples to ease across a gate<->piece seam (smoothstepped)
const INITIAL_GATE = 220; // samples of noise before the first piece of a run
const ZONE_LEN = 80;      // preferred trick-band length, in samples (the gesture window)
const ZONE_MIN = 40;      // minimum band that still gives a usable window
const ZONE_MARGIN = 16;   // keep the band just off each gate seam
const ZONE_TRICKS = [1, 2, 3, 4]; // trick ids cycled across gates (see Tricks.js TRICKS)

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Director {
  constructor() { this.zoneScale = 1; this.reset(); }

  // Per-mode trick-band size multiplier (easy = full/forgiving, normal/hard =
  // tighter window). Set by Environment.setMode; NOT cleared by reset().
  setZoneScale(s) { this.zoneScale = s; }

  reset(seed) {
    this.rng = mulberry32(((seed ?? Math.random() * 1e9)) | 0);
    this.state = "gate";
    this.gateLeft = INITIAL_GATE;
    this.piece = null;
    this.pieceIdx = 0;
    this.level = 0;
    this.active = false;            // only inject pieces while actually playing
    this.prev = { fracL: 0.5, fracR: 0.5 };
    this.blendLeft = 0;
    this.currentPieceName = null;   // for debug / future scoring
    this.pieceJustCleared = false;  // one-call signal (Phase 2 combo hook)
    this.inPiece = false;           // true while a set-piece is on screen (segment grading)

    // Trick zones (optional gesture bands placed inside gates). headZone is the
    // tag value (0 = none) for the sample produced this call; the rest schedule
    // one band per gate that's long enough.
    this.headZone = 0;
    this.gateLen = INITIAL_GATE;
    this.zoneStart = -1;            // sample position within the gate where the band starts
    this.zoneEnd = -1;              // ...and ends (exclusive); -1 = no band this gate
    this.zoneTrick = 0;            // trick id this band requires
    this._zoneSeq = 0;            // cycles ZONE_TRICKS so each trick shows in turn
    this._scheduleZone(INITIAL_GATE);
  }

  setLevel(level) { this.level = level; }

  // Decide whether (and where) a trick band sits inside a gate of `len` samples.
  // The band ADAPTS to the gate (shrinks toward ZONE_MIN) so zones keep appearing
  // even at high levels where gates get short — a fixed length would vanish there.
  _scheduleZone(len) {
    this.gateLen = len;
    const zl = Math.min(ZONE_LEN * this.zoneScale, len - 2 * ZONE_MARGIN);
    if (zl >= ZONE_MIN * this.zoneScale) {
      this.zoneStart = ((len - zl) / 2) | 0;
      this.zoneEnd = this.zoneStart + zl;
      this.zoneTrick = ZONE_TRICKS[this._zoneSeq % ZONE_TRICKS.length];
      this._zoneSeq++;
    } else {
      this.zoneStart = -1; this.zoneEnd = -1;
    }
  }

  _gateLen() {
    const base = 260 - this.level * 11;        // long gates early, shorter later
    const v = Math.max(80, Math.min(280, base));
    return Math.round(v * (0.7 + 0.6 * this.rng()));
  }

  _pickPiece(env) {
    let tier = maxTier(this.level);
    // Width-aware: a narrow playable band + a hard piece = unfair luck-of-the-draw.
    // Cap the piece tier down as the effective band gets thin, so thin stretches
    // (level 12, thin endless rolls, hard mode) lean toward readable pieces.
    const W = env.safeWidth * env.modeWidthMul;
    if (W < 90) tier = Math.min(tier, 2);        // very thin: symmetric/together only
    else if (W < 115) tier = Math.min(tier, 3);  // thin: no hard polyrhythms (tier 4)
    const pool = PIECES.filter((pc) => pc.tier <= tier);
    if (!pool.length) return null;
    return pool[(this.rng() * pool.length) | 0];
  }

  // One head sample: {fracL, fracR}.
  next(env) {
    this.pieceJustCleared = false;
    this.headZone = 0;
    // We're navigating a piece whenever the active state is "piece" (the
    // clearing sample below is still part of the piece it completes).
    this.inPiece = this.active && this.state === "piece";
    let raw;

    if (!this.active) {
      raw = env.gateSample();
    } else if (this.state === "gate") {
      if (this.gateLeft > 0) {
        this.gateLeft--;
        raw = env.gateSample();
        // Emit the trick band when this gate sample falls inside the window.
        if (this.zoneEnd > 0) {
          const pos = this.gateLen - this.gateLeft; // 1..gateLen across the gate
          if (pos >= this.zoneStart && pos < this.zoneEnd) this.headZone = this.zoneTrick;
        }
      } else {
        const piece = this._pickPiece(env);
        if (!piece) {
          const gl = this._gateLen();
          this.gateLeft = gl;
          this._scheduleZone(gl);
          raw = env.gateSample();
        } else {
          this.state = "piece";
          this.piece = piece;
          this.currentPieceName = piece.name;
          this.blendLeft = BLEND;
          raw = piece.fn(0, 0);
          this.pieceIdx = 1;
        }
      }
    } else { // piece
      const len = this.piece.length;
      const s = this.pieceIdx;
      const phase = len <= 1 ? 0 : s / (len - 1);
      raw = this.piece.fn(phase, s);
      this.pieceIdx++;
      if (this.pieceIdx >= len) {
        this.state = "gate";
        const gl = this._gateLen();
        this.gateLeft = gl;
        this._scheduleZone(gl);
        this.piece = null;
        this.currentPieceName = null;
        this.blendLeft = BLEND;
        this.pieceJustCleared = true;
      }
    }

    // Pieces may author in (center, width); convert to gate fractions.
    if (raw.center !== undefined) raw = env.fracFromCenterWidth(raw.center, raw.width);

    // Seam blend — smoothstep so the wall eases out at BOTH ends (no kink).
    if (this.blendLeft > 0 && this.active) {
      let k = 1 - this.blendLeft / BLEND;
      k = k * k * (3 - 2 * k);
      raw = {
        fracL: this.prev.fracL + (raw.fracL - this.prev.fracL) * k,
        fracR: this.prev.fracR + (raw.fracR - this.prev.fracR) * k,
      };
      this.blendLeft--;
    }
    this.prev = { fracL: raw.fracL, fracR: raw.fracR };
    return raw;
  }
}

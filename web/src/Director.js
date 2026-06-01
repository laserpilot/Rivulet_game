// Director — sequences the scroll as: noise GATE <-> authored set-PIECE, with a
// short blend at each seam so walls don't teleport. Pieces unlock by level and
// are picked from a deterministic per-run shuffle. The gate reproduces the
// original noise look exactly via env.gateSample().

import { PIECES, maxTier } from "./setpieces.js";

const BLEND = 40;         // samples to ease across a gate<->piece seam (smoothstepped)
const INITIAL_GATE = 220; // samples of noise before the first piece of a run

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Director {
  constructor() { this.reset(); }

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
  }

  setLevel(level) { this.level = level; }

  _gateLen() {
    const base = 260 - this.level * 11;        // long gates early, shorter later
    const v = Math.max(80, Math.min(280, base));
    return Math.round(v * (0.7 + 0.6 * this.rng()));
  }

  _pickPiece() {
    const tier = maxTier(this.level);
    const pool = PIECES.filter((pc) => pc.tier <= tier);
    if (!pool.length) return null;
    return pool[(this.rng() * pool.length) | 0];
  }

  // One head sample: {fracL, fracR}.
  next(env) {
    this.pieceJustCleared = false;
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
      } else {
        const piece = this._pickPiece();
        if (!piece) {
          this.gateLeft = this._gateLen();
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
        this.gateLeft = this._gateLen();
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

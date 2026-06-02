// Tricks — gesture recognizers for trick zones.
//
// Recognizers are POSITION-based (thresholds on finger separation / x-order),
// never velocity-based, so the in-zone slow-mo can't break detection. The tracker
// runs only while the player is inside a zone, and only recognizes the ONE trick
// that zone is tagged with — so normal play never triggers a "trick" by accident.
//
// Closure/spread are measured RELATIVE to the widest/narrowest seen in the zone,
// so detection is grip- and hand-size independent.

import { clamp } from "./util.js";

// Each trick has a signature COLOR so the band + telegraph read at a glance.
export const TRICKS = {
  PINCH:      { id: 1, label: "PINCH",        hint: "▷  PINCH  ◁",        color: [120, 220, 255] }, // cyan
  SPREAD:     { id: 2, label: "SPREAD",       hint: "◁  SPREAD  ▷",       color: [150, 240, 170] }, // green
  DOUBLE:     { id: 3, label: "DOUBLE PINCH", hint: "▷▷ PINCH ×2 ◁◁",     color: [255, 200, 110] }, // amber
  SWITCHBACK: { id: 4, label: "SWITCHBACK",   hint: "⤬  CROSS & BACK  ⤬", color: [230, 140, 255] }, // magenta
};
export const TRICK_LIST = [TRICKS.PINCH, TRICKS.SPREAD, TRICKS.DOUBLE, TRICKS.SWITCHBACK];
export const TRICK_IDS = TRICK_LIST.map((t) => t.id);
export function trickById(id) { return TRICK_LIST.find((t) => t.id === id) || null; }

// Tunables (virtual px, VW=1136).
const MIN_SPREAD = 240;  // must have reached at least this wide to pinch from
const CLOSE_DELTA = 150; // bring fingers together by this much (relative pinch)
const HARD_CLOSE = 150;  // ...or reach this absolute closeness (small-hand fallback)
const SPREAD_DELTA = 175; // push fingers apart by this much from their narrowest
const REOPEN_GAP = 50;   // double-pinch: how far back open before the 2nd pinch counts

export class TrickTracker {
  constructor() { this.reset(); }

  reset() {
    this._inPrev = false;
    this.trickId = 0;
    this.done = false;
    this.justSucceeded = false;
    this.progress = 0;     // 0..1 toward triggering (live feedback)
    this._s = {};
  }

  _enterZone(trickId) {
    this.trickId = trickId;
    this.done = false;
    this.progress = 0;
    this._s = { maxSep: 0, minSep: 1e9, phase: 0, sign0: 0, crossed: false };
  }

  _win() { this.done = true; this.justSucceeded = true; this.progress = 1; }

  // Call once per frame. active: inside a zone. trickId: the zone's required trick.
  // d: { count, sep, rawDiff } — sep = right.x-left.x (sorted), rawDiff = x of the
  // first pointer minus the second by stable id (for switchback), or null.
  update(active, trickId, d) {
    this.justSucceeded = false;
    if (!active) { this._inPrev = false; this.progress = 0; return; }
    if (!this._inPrev || trickId !== this.trickId) this._enterZone(trickId);
    this._inPrev = true;
    if (this.done) return;

    const s = this._s;
    if (d.count >= 2 && d.sep >= 0) {
      if (d.sep > s.maxSep) s.maxSep = d.sep;
      if (d.sep < s.minSep) s.minSep = d.sep;
    }
    switch (trickId) {
      case TRICKS.PINCH.id: this._pinch(d, s); break;
      case TRICKS.SPREAD.id: this._spread(d, s); break;
      case TRICKS.DOUBLE.id: this._double(d, s); break;
      case TRICKS.SWITCHBACK.id: this._switchback(d, s); break;
    }
  }

  _pinch(d, s) {
    if (d.count < 2 || d.sep < 0 || s.maxSep < MIN_SPREAD) return;
    const closedBy = s.maxSep - d.sep;
    this.progress = clamp(closedBy / CLOSE_DELTA, 0, 1);
    if (closedBy >= CLOSE_DELTA || d.sep <= HARD_CLOSE) this._win();
  }

  _spread(d, s) {
    if (d.count < 2 || d.sep < 0) return;
    const openedBy = d.sep - s.minSep;
    this.progress = clamp(openedBy / SPREAD_DELTA, 0, 1);
    if (openedBy >= SPREAD_DELTA) this._win();
  }

  // Pinch, reopen, pinch again. Phases: 0 = need 1st close, 1 = need reopen,
  // 2 = need 2nd close. Thresholds track the running widest (maxSep).
  _double(d, s) {
    if (d.count < 2 || d.sep < 0 || s.maxSep < MIN_SPREAD) return;
    const closeLvl = s.maxSep - CLOSE_DELTA;
    const openLvl = s.maxSep - REOPEN_GAP;
    if (s.phase === 0) {
      this.progress = clamp((s.maxSep - d.sep) / CLOSE_DELTA, 0, 1) * 0.5;
      if (d.sep <= closeLvl) s.phase = 1;
    } else if (s.phase === 1) {
      this.progress = 0.5;
      if (d.sep >= openLvl) s.phase = 2;
    } else {
      this.progress = 0.5 + clamp((s.maxSep - d.sep) / CLOSE_DELTA, 0, 1) * 0.5;
      if (d.sep <= closeLvl) this._win();
    }
  }

  // Cross the two fingers (their x-order swaps) then return to the original side.
  // Uses STABLE pointer identity (rawDiff), since the sorted left/right pair hides
  // the swap. Ergonomically demanding on a phone — the marquee hard trick.
  _switchback(d, s) {
    if (d.count < 2 || d.rawDiff == null) return;
    const sign = Math.sign(d.rawDiff);
    if (sign === 0) return;
    if (s.sign0 === 0) { s.sign0 = sign; return; }
    if (!s.crossed) {
      this.progress = 0.3;
      if (sign === -s.sign0) { s.crossed = true; this.progress = 0.65; }
    } else if (sign === s.sign0) {
      this._win();
    }
  }
}

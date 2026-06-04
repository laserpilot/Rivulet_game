// Input — tracks up to two active pointers (touch or mouse) and converts them
// from screen/CSS pixels into the 1136x640 virtual coordinate space.
// Port of the touch handling in ofApp.mm (finger sort + <2-finger penalty path).

export class Input {
  constructor() {
    this.pointers = new Map(); // pointerId -> {x, y} in CSS px relative to canvas
    // Transform from virtual->screen that main applies: screen = virtual*scale + (tx,ty)
    this.scale = 1; this.tx = 0; this.ty = 0;
    // Short finger-state history for gesture recognition (trick zones). Stamped
    // with real wall-clock time so slow-mo never distorts it.
    this.hist = [];
    this.histMax = 48;
  }

  attach(canvasEl) {
    this.el = canvasEl;
    canvasEl.style.touchAction = "none";
    const set = (e) => {
      const r = canvasEl.getBoundingClientRect();
      this.pointers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    const clear = (e) => this.pointers.delete(e.pointerId);
    // {passive:false} + preventDefault on move is important on Android Chrome:
    // otherwise the browser may treat the (esp. second) touch as a pan/zoom gesture
    // and throttle/delay its pointermove events, so the second finger "lags".
    canvasEl.addEventListener("pointerdown", (e) => { set(e); e.preventDefault(); }, { passive: false });
    canvasEl.addEventListener("pointermove", (e) => { if (this.pointers.has(e.pointerId)) { set(e); e.preventDefault(); } }, { passive: false });
    canvasEl.addEventListener("pointerup", clear);
    canvasEl.addEventListener("pointercancel", clear);
    canvasEl.addEventListener("pointerleave", clear);
    // Suppress context menu / long-press menu on mobile.
    canvasEl.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  setTransform(scale, tx, ty) {
    this.scale = scale; this.tx = tx; this.ty = ty;
  }

  _toVirtual(pt) {
    return { x: (pt.x - this.tx) / this.scale, y: (pt.y - this.ty) / this.scale };
  }

  // Returns { count, left, right } in virtual coords. left = smaller x.
  // When fewer than 2 pointers are down, the missing finger(s) are null.
  getFingers() {
    const pts = [...this.pointers.values()].slice(0, 2).map((p) => this._toVirtual(p));
    if (pts.length === 0) return { count: 0, left: null, right: null };
    if (pts.length === 1) return { count: 1, left: pts[0], right: null };
    pts.sort((a, b) => a.x - b.x);
    return { count: 2, left: pts[0], right: pts[1] };
  }

  // Up to two pointers in STABLE identity order (sorted by pointerId), in virtual
  // coords. Unlike getFingers() these are NOT x-sorted, so a left/right swap is
  // visible — needed to detect the switchback (cross-and-return) trick.
  getRawPointers() {
    const ids = [...this.pointers.keys()].sort((a, b) => a - b).slice(0, 2);
    return ids.map((id) => this._toVirtual(this.pointers.get(id)));
  }

  // Push one frame of finger state into the history ring. `t` is wall-clock ms
  // (p.millis()). Returns {count, sep} (sep = finger separation, -1 if <2 down).
  sampleHistory(t) {
    const f = this.getFingers();
    const sep = f.count >= 2 ? f.right.x - f.left.x : -1;
    this.hist.push({ t, count: f.count, sep });
    if (this.hist.length > this.histMax) this.hist.shift();
    return { count: f.count, sep };
  }
}

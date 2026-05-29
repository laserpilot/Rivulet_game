// Input — tracks up to two active pointers (touch or mouse) and converts them
// from screen/CSS pixels into the 1136x640 virtual coordinate space.
// Port of the touch handling in ofApp.mm (finger sort + <2-finger penalty path).

export class Input {
  constructor() {
    this.pointers = new Map(); // pointerId -> {x, y} in CSS px relative to canvas
    // Transform from virtual->screen that main applies: screen = virtual*scale + (tx,ty)
    this.scale = 1; this.tx = 0; this.ty = 0;
  }

  attach(canvasEl) {
    this.el = canvasEl;
    canvasEl.style.touchAction = "none";
    const set = (e) => {
      const r = canvasEl.getBoundingClientRect();
      this.pointers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    const clear = (e) => this.pointers.delete(e.pointerId);
    canvasEl.addEventListener("pointerdown", (e) => { set(e); e.preventDefault(); });
    canvasEl.addEventListener("pointermove", (e) => { if (this.pointers.has(e.pointerId)) set(e); });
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

}

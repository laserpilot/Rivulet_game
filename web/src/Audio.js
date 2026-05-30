// Audio — raw Web Audio engine. Two looping music tracks (chords + melody)
// that warble (pitch + volume glitch) on wall/enemy hits, one-shot SFX for
// bonus and finger-lift, and a persistent mute. Mirrors the original ofApp
// behaviour (music speed/volume randomized while hitting a wall).
//
// AudioContext must be created/resumed from a user gesture — call init() on tap.

const BASE = "assets/audio/";
const MUTE_KEY = "rivulet.muted";

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.enabled = localStorage.getItem(MUTE_KEY) !== "1";
    this.hitState = false;
    this.warbleRate = 1;
    this.warbleGain = 1;
    this.music = [];
    this.bonusBufs = null;
    this.errorBufs = null;
  }

  // Idempotent; must run inside a user gesture. Safe to call on every tap.
  async init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 1 : 0;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.9;
      this.musicBus.connect(this.master);

      const load = async (name) => {
        const res = await fetch(BASE + name);
        const arr = await res.arrayBuffer();
        return await this.ctx.decodeAudioData(arr);
      };
      const [chords, melody, b1, b2, b3, e1, e2] = await Promise.all([
        load("Chords.mp3"), load("Melody.mp3"),
        load("BonusSound1.mp3"), load("BonusSound2.mp3"), load("BonusSound3.mp3"),
        load("ErrorSound1.mp3"), load("ErrorSound2.mp3"),
      ]);
      this.bonusBufs = [b1, b2, b3];
      this.errorBufs = [e1, e2];

      // Start both looping tracks through their own gain (for the warble).
      this.music = [chords, melody].map((buf) => {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = this.ctx.createGain();
        g.gain.value = 1;
        src.connect(g);
        g.connect(this.musicBus);
        src.start();
        return { src, g };
      });
      this.ready = true;
    } catch (e) {
      // Audio is non-essential; never let it break the game.
      console.warn("Audio init failed:", e);
      this.ready = false;
    }
  }

  setHit(isHit) { this.hitState = isHit; }

  // Per-frame: glitch the music while hitting, ease back to normal otherwise.
  update(dt60) {
    if (!this.ready) return;
    if (this.hitState) {
      this.warbleRate = 0.5 + Math.random() * 1.3;   // 0.5..1.8 (no reverse on the web)
      this.warbleGain = 0.3 + Math.random() * 0.7;   // 0.3..1.0
    } else {
      const k = Math.min(1, 0.2 * dt60);
      this.warbleRate += (1 - this.warbleRate) * k;
      this.warbleGain += (1 - this.warbleGain) * k;
    }
    const t = this.ctx.currentTime;
    for (const m of this.music) {
      m.src.playbackRate.setTargetAtTime(this.warbleRate, t, 0.008);
      m.g.gain.setTargetAtTime(this.warbleGain, t, 0.008);
    }
  }

  _oneShot(buf, vol) {
    if (!this.ready || !this.enabled || !buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.master);
    src.start();
  }
  bonus() { if (this.bonusBufs) this._oneShot(this.bonusBufs[(Math.random() * 3) | 0], 0.7); }
  error() { if (this.errorBufs) this._oneShot(this.errorBufs[(Math.random() * 2) | 0], 0.7); }

  toggleMute() {
    this.enabled = !this.enabled;
    localStorage.setItem(MUTE_KEY, this.enabled ? "0" : "1");
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.enabled ? 1 : 0, this.ctx.currentTime, 0.02);
    }
    return this.enabled;
  }
  isEnabled() { return this.enabled; }
}

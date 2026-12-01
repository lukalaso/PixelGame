const MUTE_KEY = 'quizbattle.muted.v1';

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch (_) {
      this.muted = false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch (_) {
      // Ignore storage failures
    }
    if (!this.muted) this.play('click');
    return this.muted;
  }

  _ensureCtx() {
    if (this.muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _jitter(freq, pct = 0.06) {
    return freq * (1 + (Math.random() * 2 - 1) * pct);
  }

  _tone(freq, dur, { type = 'triangle', gain = 0.06, delay = 0, slide = null } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  play(kind) {
    if (this.muted) return;
    switch (kind) {
      case 'step':
        this._tone(this._jitter(145, 0.1), 0.032, { type: 'triangle', gain: 0.014, slide: 95 });
        break;
      case 'grass':
        this._tone(this._jitter(260, 0.12), 0.036, { type: 'sine', gain: 0.011, slide: 185 });
        break;
      case 'click':
        this._tone(this._jitter(520, 0.05), 0.05, { gain: 0.04, slide: 620 });
        break;
      case 'sit':
        this._tone(392, 0.07, { gain: 0.05 });
        this._tone(523.25, 0.09, { delay: 0.06, gain: 0.05 });
        break;
      case 'stand':
        this._tone(440, 0.06, { gain: 0.04, slide: 330 });
        break;
      case 'door':
        this._tone(220, 0.09, { type: 'triangle', gain: 0.045, slide: 310 });
        this._tone(340, 0.11, { type: 'sine', delay: 0.08, gain: 0.035, slide: 260 });
        break;
      case 'question':
        this._tone(587.33, 0.08, { gain: 0.045 });
        break;
      case 'lock':
        this._tone(this._jitter(480, 0.04), 0.06, { type: 'sine', gain: 0.05, slide: 640 });
        break;
      case 'correct':
        this._tone(523.25, 0.08, { gain: 0.06 });
        this._tone(659.25, 0.08, { delay: 0.07, gain: 0.06 });
        this._tone(783.99, 0.14, { delay: 0.14, gain: 0.06 });
        break;
      case 'wrong':
        this._tone(240, 0.12, { type: 'sawtooth', gain: 0.038, slide: 165 });
        break;
      case 'win':
        this._tone(523.25, 0.09, { gain: 0.06 });
        this._tone(659.25, 0.09, { delay: 0.09, gain: 0.06 });
        this._tone(783.99, 0.09, { delay: 0.18, gain: 0.06 });
        this._tone(1046.5, 0.24, { delay: 0.27, gain: 0.07 });
        break;
      case 'loss':
        this._tone(330, 0.12, { gain: 0.05 });
        this._tone(261.63, 0.22, { delay: 0.13, gain: 0.05 });
        break;
      default:
        break;
    }
  }
}

export const Sfx = new SoundFX();

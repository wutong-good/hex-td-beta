// 零依赖 Web Audio 塔防打击感音效合成器
class TdAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone({ freq = 440, end = null, type = 'sine', dur = 0.1, gain = 0.06, delay = 0 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click() { this.tone({ freq: 620, end: 460, type: 'triangle', dur: 0.05, gain: 0.045 }); }
  build() { this.tone({ freq: 380, end: 760, type: 'triangle', dur: 0.12, gain: 0.07 }); }
  merge() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.16, gain: 0.07, delay: i * 0.055 }));
  }
  hexOpen() {
    [330, 440, 554, 659, 880].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.25, gain: 0.055, delay: i * 0.05 }));
  }
  zap() { this.tone({ freq: 1100, end: 360, type: 'sawtooth', dur: 0.07, gain: 0.035 }); }
  boom() { this.tone({ freq: 150, end: 36, type: 'sawtooth', dur: 0.22, gain: 0.08 }); }
  react() { this.tone({ freq: 920, end: 1560, type: 'triangle', dur: 0.14, gain: 0.075 }); }
  boss() {
    this.tone({ freq: 140, end: 70, type: 'sawtooth', dur: 0.35, gain: 0.1 });
    this.tone({ freq: 120, end: 55, type: 'sawtooth', dur: 0.4, gain: 0.1, delay: 0.25 });
  }
  hurt() { this.tone({ freq: 210, end: 80, type: 'sawtooth', dur: 0.2, gain: 0.09 }); }
  coin() { this.tone({ freq: 980, end: 1320, type: 'sine', dur: 0.08, gain: 0.045 }); }
}

export const sfx = new TdAudio();

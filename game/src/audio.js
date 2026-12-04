// All sound is synthesised with WebAudio — no audio files, no network.
// A soft engine hum while thrusting, a sonar ping for a scan, a chime
// when a discovery lands, and a low thud for a hit.

export function makeAudio() {
  const audio = {
    ctx: null,
    muted: false,
    hum: null, // {osc, gain} for the engine hum
  };

  function ensure() {
    if (!audio.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audio.ctx = new AC();
      } catch {
        audio.ctx = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ctx = ensure();
    if (!ctx || audio.muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.05);
  }

  return {
    get muted() { return audio.muted; },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.muted) this.stopHum();
      return audio.muted;
    },
    unlock() { ensure(); },
    ping() { tone(880, 0.7, 'sine', 0.12, 440); tone(1320, 0.5, 'sine', 0.05, 660); },
    chime() {
      tone(523.25, 0.5, 'sine', 0.14);
      setTimeout(() => tone(659.25, 0.5, 'sine', 0.14), 110);
      setTimeout(() => tone(783.99, 0.9, 'sine', 0.16), 220);
    },
    thud() { tone(90, 0.35, 'triangle', 0.25, 45); },
    coin() { tone(988, 0.18, 'square', 0.05, 1319); },
    fanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => tone(f, 0.7, 'triangle', 0.12), i * 140);
      });
    },
    startHum() {
      const ctx = ensure();
      if (!ctx || audio.muted || audio.hum) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ctx.currentTime);
      gain.gain.setValueAtTime(0.0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.15);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, ctx.currentTime);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      audio.hum = { osc, gain };
    },
    stopHum() {
      if (!audio.hum) return;
      try {
        audio.hum.gain.gain.linearRampToValueAtTime(0.0, audio.ctx.currentTime + 0.1);
        audio.hum.osc.stop(audio.ctx.currentTime + 0.15);
      } catch { /* already stopped */ }
      audio.hum = null;
    },
  };
}

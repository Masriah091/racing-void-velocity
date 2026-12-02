// Void Velocity — synthesized sound: no audio files, everything is built from
// WebAudio oscillators at runtime. Engine hum follows speed; gates chime,
// boost sweeps up, the countdown beeps.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  /** Call on the first user gesture; browsers block audio before that. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function blip(freq, seconds, type, volume, when = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    /** Engine hum pitch and volume follow the speed ratio 0..1. */
    engine(speedRatio, running) {
      if (!ensure() || muted) return;
      const target = running ? 0.03 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.1);
    },
    countdownBeep(final) {
      blip(final ? 880 : 440, 0.18, 'square', 0.12);
    },
    gate(combo) {
      const base = 620 + Math.min(combo, 8) * 60;
      blip(base, 0.22, 'sine', 0.16);
      blip(base * 1.5, 0.3, 'sine', 0.1, 0.06);
    },
    miss() {
      blip(160, 0.35, 'sawtooth', 0.12);
    },
    boost() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(1200, t + 0.4);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    },
    finish() {
      blip(523, 0.2, 'sine', 0.15);
      blip(659, 0.2, 'sine', 0.15, 0.15);
      blip(784, 0.4, 'sine', 0.16, 0.3);
    },
  };
}

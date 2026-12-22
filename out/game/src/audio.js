// Tiny sound effects on WebAudio, made from oscillators only: no audio files,
// no network. The context starts on the first user gesture, so a screenshot
// run (no gesture) stays silent. Every call is guarded: no sound, no crash.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Let a user gesture unlock sound. Call from any key or pointer handler. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + (when || 0);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
      amp.gain.setValueAtTime(gain || 0.08, start);
      amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock,
    count(final) {
      tone(final ? 880 : 440, 0.12, 'square', 0.07);
    },
    go() {
      tone(880, 0.28, 'square', 0.09, 0, 1320);
    },
    pickup() {
      tone(660, 0.07, 'sine', 0.08, 0, 990);
    },
    boost() {
      tone(220, 0.35, 'sawtooth', 0.06, 0, 880);
    },
    hit() {
      tone(140, 0.18, 'triangle', 0.12, 0, 60);
    },
    lap() {
      tone(523, 0.1, 'square', 0.07);
      tone(784, 0.16, 'square', 0.07, 0.1);
    },
    finish() {
      tone(523, 0.12, 'square', 0.08);
      tone(659, 0.12, 'square', 0.08, 0.12);
      tone(784, 0.12, 'square', 0.08, 0.24);
      tone(1047, 0.3, 'square', 0.09, 0.36);
    },
  };
}

/** Equal-tempered pitch helpers. A4 = MIDI 69 = 440 Hz. */

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

/** Signed cents: positive when `hz` is sharper than `refMidi`. */
export function centsError(hz: number, refMidi: number): number {
  return (hzToMidi(hz) - refMidi) * 100;
}

export const IN_TUNE_CENTS = 30;

export function tuningWord(cents: number): "높여요" | "낮춰요" | "맞아요" {
  if (cents > IN_TUNE_CENTS) return "낮춰요";
  if (cents < -IN_TUNE_CENTS) return "높여요";
  return "맞아요";
}

/**
 * YIN pitch detector. Returns Hz, or 0 when the frame is silence or unpitched.
 * Self-contained so it can be copied into an AudioWorklet via Function#toString.
 */
export function detectPitch(buf: Float32Array, sampleRate: number): number {
  const n = buf.length;
  if (n < 64 || sampleRate < 8000) return 0;

  let energy = 0;
  for (let i = 0; i < n; i++) energy += buf[i] * buf[i];
  const rms = Math.sqrt(energy / n);
  if (rms < 0.012) return 0;

  const tauMin = Math.max(2, Math.floor(sampleRate / 900));
  const tauMax = Math.min(Math.floor(sampleRate / 70), (n >> 1) - 1);
  if (tauMax <= tauMin) return 0;

  const yin = new Float32Array(tauMax + 1);
  const window = n - tauMax;
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < window; i++) {
      const d = buf[i] - buf[i + tau];
      sum += d * d;
    }
    yin[tau] = sum;
  }

  let running = 0;
  yin[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += yin[tau];
    yin[tau] = running > 0 ? (yin[tau] * tau) / running : 1;
  }

  const threshold = 0.15;
  let found = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if (yin[tau] < threshold) {
      while (tau + 1 <= tauMax && yin[tau + 1] < yin[tau]) tau++;
      found = tau;
      break;
    }
  }
  if (found < 0 || yin[found] > 0.28) return 0;

  const s0 = found > 0 ? yin[found - 1] : yin[found];
  const s1 = yin[found];
  const s2 = found < tauMax ? yin[found + 1] : yin[found];
  const denom = 2 * s1 - s2 - s0;
  let tau = found;
  if (denom !== 0) tau = found + (s2 - s0) / (2 * denom);
  if (tau < tauMin) return 0;

  const hz = sampleRate / tau;
  if (hz < 70 || hz > 950) return 0;
  return hz;
}

export type EchoEstimate = {
  lag: number;
  gain: number;
  coherence: number;
};

/**
 * Find a delayed copy of `refHist` inside `mic`.
 * The end of `refHist` is simultaneous with the end of `mic`.
 * Self-contained so an AudioWorklet can reuse it.
 */
export function estimateEcho(
  mic: Float32Array,
  refHist: Float32Array,
  maxLag: number,
): EchoEstimate {
  const n = mic.length;
  const offset = refHist.length - n;
  if (n < 32 || offset < 0) return { lag: 0, gain: 0, coherence: 0 };

  let micEnergy = 0;
  for (let i = 0; i < n; i++) micEnergy += mic[i] * mic[i];
  if (micEnergy < 1e-8) return { lag: 0, gain: 0, coherence: 0 };

  const limit = Math.min(maxLag, offset);
  const lagStep = limit > 600 ? 4 : 1;
  const sampleStep = n > 1200 ? 2 : 1;
  let bestScore = 0;
  let bestLag = 0;

  const scoreLag = (lag: number, step: number) => {
    let dot = 0;
    let refEnergy = 0;
    for (let i = 0; i < n; i += step) {
      const refIndex = offset + i - lag;
      const ref = refIndex >= 0 && refIndex < refHist.length ? refHist[refIndex] : 0;
      dot += mic[i] * ref;
      refEnergy += ref * ref;
    }
    if (step > 1) {
      dot *= step;
      refEnergy *= step;
    }
    return { score: refEnergy > 1e-8 ? (dot * dot) / refEnergy : 0, dot, refEnergy };
  };

  for (let lag = 0; lag <= limit; lag += lagStep) {
    const scored = scoreLag(lag, sampleStep);
    if (scored.score > bestScore) {
      bestScore = scored.score;
      bestLag = lag;
    }
  }

  const refine = lagStep > 1 ? lagStep : 0;
  for (let lag = Math.max(0, bestLag - refine); lag <= Math.min(limit, bestLag + refine); lag++) {
    const scored = scoreLag(lag, 1);
    if (scored.score > bestScore) {
      bestScore = scored.score;
      bestLag = lag;
    }
  }

  const full = scoreLag(bestLag, 1);
  let gain = full.refEnergy > 1e-6 ? full.dot / full.refEnergy : 0;
  if (gain < -1.5) gain = -1.5;
  if (gain > 2.2) gain = 2.2;
  const coherence =
    micEnergy > 1e-8 && full.refEnergy > 1e-8
      ? Math.abs(full.dot) / Math.sqrt(micEnergy * full.refEnergy)
      : 0;
  if (full.refEnergy < micEnergy * 0.04) return { lag: bestLag, gain: 0, coherence };
  return { lag: bestLag, gain, coherence };
}

export function cancelEcho(
  mic: Float32Array,
  refHist: Float32Array,
  lag: number,
  gain: number,
): Float32Array {
  const out = new Float32Array(mic.length);
  const offset = refHist.length - mic.length;
  for (let i = 0; i < mic.length; i++) {
    const refIndex = offset + i - lag;
    const ref = refIndex >= 0 && refIndex < refHist.length ? refHist[refIndex] : 0;
    out[i] = mic[i] - gain * ref;
  }
  return out;
}

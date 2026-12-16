import { describe, expect, it } from "vitest";
import { cancelEcho, estimateEcho } from "./echo";
import { detectPitch } from "./pitch";

describe("echo cancellation", () => {
  it("removes a delayed copy of the song and keeps a different voice", () => {
    const sampleRate = 16000;
    const n = 4096;
    const maxLag = 400;
    const refHist = new Float32Array(n + maxLag);
    for (let i = 0; i < refHist.length; i++) {
      refHist[i] = 0.5 * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
    }
    const lag = 180;
    const mic = new Float32Array(n);
    const offset = refHist.length - n;
    for (let i = 0; i < n; i++) {
      const song = refHist[offset + i - lag] ?? 0;
      const voice = 0.35 * Math.sin((2 * Math.PI * 330 * i) / sampleRate);
      mic[i] = song * 0.9 + voice;
    }

    const estimate = estimateEcho(mic, refHist, maxLag);
    expect(estimate.lag).toBeGreaterThan(170);
    expect(estimate.lag).toBeLessThan(190);
    const cleaned = cancelEcho(mic, refHist, estimate.lag, estimate.gain);
    const hz = detectPitch(cleaned, sampleRate);
    expect(hz).toBeGreaterThan(310);
    expect(hz).toBeLessThan(350);
  });

  it("does not invent the song pitch when only the speaker is heard", () => {
    const sampleRate = 16000;
    const n = 4096;
    const maxLag = 400;
    const refHist = new Float32Array(n + maxLag);
    for (let i = 0; i < refHist.length; i++) {
      refHist[i] = 0.6 * Math.sin((2 * Math.PI * 196 * i) / sampleRate);
    }
    const lag = 90;
    const mic = new Float32Array(n);
    const offset = refHist.length - n;
    for (let i = 0; i < n; i++) mic[i] = 0.8 * (refHist[offset + i - lag] ?? 0);
    const estimate = estimateEcho(mic, refHist, maxLag);
    const cleaned = cancelEcho(mic, refHist, estimate.lag, estimate.gain);
    let energy = 0;
    for (let i = 0; i < cleaned.length; i++) energy += cleaned[i] * cleaned[i];
    expect(Math.sqrt(energy / cleaned.length)).toBeLessThan(0.02);
    expect(detectPitch(cleaned, sampleRate)).toBe(0);
  });
});

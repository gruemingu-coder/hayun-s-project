import { describe, expect, it } from "vitest";
import { detectPitch, midiToHz } from "./pitch";
import { renderSinging } from "./singing";

describe("sung melody", () => {
  it("renders a voiced note at the written pitch, not a beep-length click", () => {
    const sampleRate = 22050;
    const audio = renderSinging(
      [{ midi: 67, startBeat: 0, durationBeats: 2, lyric: "아" }],
      60,
      sampleRate,
    );
    expect(audio.length).toBeGreaterThan(sampleRate);
    let energy = 0;
    let peak = 0;
    for (let i = 0; i < audio.length; i++) {
      energy += audio[i] * audio[i];
      const abs = Math.abs(audio[i]);
      if (abs > peak) peak = abs;
    }
    expect(Math.sqrt(energy / audio.length)).toBeGreaterThan(0.02);
    expect(peak).toBeGreaterThan(0.2);
    const frame = audio.slice(Math.floor(sampleRate * 0.25), Math.floor(sampleRate * 0.25) + 2048);
    const hz = detectPitch(frame, sampleRate);
    expect(hz).toBeGreaterThan(midiToHz(67) * 0.94);
    expect(hz).toBeLessThan(midiToHz(67) * 1.06);
  });
});

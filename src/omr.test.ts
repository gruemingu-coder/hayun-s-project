import { describe, expect, it } from "vitest";
import { detectFromPixels } from "./omr";

describe("treble staff detection", () => {
  it("reads filled noteheads on a single staff", () => {
    const width = 820;
    const height = 260;
    const pixels = new Uint8ClampedArray(width * height * 4);
    pixels.fill(255);

    const lineYs = [80, 100, 120, 140, 160];
    for (const y of lineYs) {
      for (let dy = 0; dy < 2; dy++) {
        for (let x = 36; x < 780; x++) ink(pixels, width, x, y + dy);
      }
    }

    const heads: Array<[number, number]> = [
      [120, 160],
      [210, 140],
      [300, 110],
      [390, 100],
      [480, 140],
    ];
    for (const [x, y] of heads) {
      fillEllipse(pixels, width, height, x, y, 9, 7);
      for (let dy = -22; dy <= 8; dy++) ink(pixels, width, x + 8, y + dy);
    }

    const result = detectFromPixels(pixels, width, height);
    expect(result.notes.map((note) => note.midi)).toEqual([64, 67, 72, 74, 67]);
    expect(result.notes.every((note) => note.durationBeats === 1)).toBe(true);
    expect(result.confidence).toBe("ok");
  });

  it("stays weak and empty when there is no staff", () => {
    const pixels = new Uint8ClampedArray(200 * 80 * 4);
    pixels.fill(255);
    const result = detectFromPixels(pixels, 200, 80);
    expect(result.notes).toEqual([]);
    expect(result.confidence).toBe("weak");
    expect(result.message).toContain("오선");
  });
});

function ink(pixels: Uint8ClampedArray, width: number, x: number, y: number) {
  const i = (Math.round(y) * width + Math.round(x)) * 4;
  if (i < 0 || i >= pixels.length) return;
  pixels[i] = 0;
  pixels[i + 1] = 0;
  pixels[i + 2] = 0;
  pixels[i + 3] = 255;
}

function fillEllipse(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) ink(pixels, width, x, y);
    }
  }
}

import type { Note } from "./melody";

export type OmrResult = {
  notes: Note[];
  confidence: "ok" | "weak";
  message: string;
};

const WEAK_STAFF =
  "오선을 찾지 못했습니다. 음표를 직접 넣어 저장할 수 있습니다.";
const WEAK_NOTES =
  "악보 인식이 뚜렷하지 않습니다. 음표를 직접 고쳐 저장할 수 있습니다.";
const OK_NOTES = "인식한 음표를 확인하고, 틀린 곳은 고쳐 저장하세요.";

/** Client-side treble-clef melody guess. Nothing is uploaded. */
export function detectFromPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): OmrResult {
  if (width < 40 || height < 40) {
    return { notes: [], confidence: "weak", message: WEAK_STAFF };
  }

  const lum = new Uint8Array(width * height);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
    const y = Math.round(
      pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114,
    );
    lum[i] = y;
    hist[y]++;
  }
  const threshold = otsu(hist, lum.length);
  const darkAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return lum[y * width + x] <= threshold;
  };

  const proj = new Float64Array(height);
  const stride = width > 900 ? 2 : 1;
  for (let y = 0; y < height; y++) {
    let dark = 0;
    for (let x = 0; x < width; x += stride) if (darkAt(x, y)) dark++;
    proj[y] = dark;
  }
  const minRun = ((width / stride) * 0.42);
  const lines: number[] = [];
  for (let y = 0; y < height; y++) {
    if (proj[y] < minRun) continue;
    let weight = 0;
    let mass = 0;
    const y0 = y;
    while (y < height && proj[y] >= minRun * 0.65) {
      weight += y * proj[y];
      mass += proj[y];
      y++;
    }
    if (y - y0 <= 8 && mass > 0) lines.push(weight / mass);
  }

  let best: { index: number; spacing: number } | null = null;
  let bestCv = 1;
  for (let i = 0; i + 4 < lines.length; i++) {
    const gaps = [1, 2, 3, 4].map((k) => lines[i + k] - lines[i + k - 1]);
    const mean = (gaps[0] + gaps[1] + gaps[2] + gaps[3]) / 4;
    if (mean < 5 || mean > 90) continue;
    let variance = 0;
    for (const gap of gaps) variance += (gap - mean) ** 2;
    const cv = Math.sqrt(variance / 4) / mean;
    if (cv < bestCv) {
      bestCv = cv;
      best = { index: i, spacing: mean };
    }
  }

  if (!best || bestCv > 0.22) {
    return { notes: [], confidence: "weak", message: WEAK_STAFF };
  }

  const staff = lines.slice(best.index, best.index + 5);
  const spacing = best.spacing;
  const bottom = staff[4];
  const rx = spacing * 0.52;
  const ry = spacing * 0.4;

  let left = width;
  let right = 0;
  const bottomY = Math.round(bottom);
  for (let x = 0; x < width; x++) {
    if (darkAt(x, bottomY) || darkAt(x, bottomY - 1) || darkAt(x, bottomY + 1)) {
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  if (right <= left) {
    left = 0;
    right = width;
  }
  const noteLeft = left + spacing * 2.2;

  type Hit = { x: number; step: number; score: number };
  const hits: Hit[] = [];
  const xStep = Math.max(1, Math.round(spacing / 8));
  for (let x = noteLeft; x <= right - rx; x += xStep) {
    for (let step = -6; step <= 16; step++) {
      const cy = bottom - step * (spacing / 2);
      if (cy < ry || cy > height - ry) continue;
      const score = ellipseScore(darkAt, x, cy, rx, ry);
      if (score >= 0.58) hits.push({ x, step, score });
    }
  }

  hits.sort((a, b) => b.score - a.score);
  const kept: Hit[] = [];
  for (const hit of hits) {
    const near = kept.some(
      (other) =>
        Math.abs(other.x - hit.x) < spacing * 0.85 &&
        Math.abs(other.step - hit.step) <= 1,
    );
    if (!near) kept.push(hit);
  }
  kept.sort((a, b) => a.x - b.x);

  if (!kept.length) {
    return { notes: [], confidence: "weak", message: WEAK_NOTES };
  }

  const gaps: number[] = [];
  for (let i = 1; i < kept.length; i++) gaps.push(kept[i].x - kept[i - 1].x);
  const median = gaps.length ? medianOf(gaps) : spacing * 2;
  const notes: Note[] = [];
  let beat = 0;
  for (let i = 0; i < kept.length; i++) {
    const gap = i < kept.length - 1 ? kept[i + 1].x - kept[i].x : median;
    const durationBeats = quantizeBeat(gap / Math.max(median, 1));
    notes.push({
      midi: midiFromTrebleStep(Math.round(kept[i].step)),
      startBeat: Math.round(beat * 1000) / 1000,
      durationBeats,
    });
    beat += durationBeats;
  }

  const gapCv = gaps.length > 2 ? coeffVar(gaps) : 0;
  const weak = kept.length < 3 || gapCv > 0.7 || bestCv > 0.12;
  return {
    notes,
    confidence: weak ? "weak" : "ok",
    message: weak ? WEAK_NOTES : OK_NOTES,
  };
}

export async function detectImage(
  file: File,
): Promise<OmrResult & { previewUrl: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1100 / Math.max(1, bitmap.width));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    return {
      notes: [],
      confidence: "weak",
      message: WEAK_STAFF,
      previewUrl: URL.createObjectURL(file),
    };
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, width, height);
  const straight = detectFromPixels(image.data, width, height);
  const best =
    straight.confidence === "ok" && straight.notes.length >= 4
      ? straight
      : bestOfAngles(image.data, width, height, straight);
  return {
    ...best,
    previewUrl: URL.createObjectURL(file),
  };
}

function bestOfAngles(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  straight: OmrResult,
): OmrResult {
  let best = straight;
  for (const degrees of [-6, -3, 3, 6]) {
    const turned = rotatePixels(pixels, width, height, degrees);
    const found = detectFromPixels(turned.data, turned.width, turned.height);
    if (scoreSheet(found) > scoreSheet(best)) best = found;
  }
  return best;
}

function scoreSheet(result: OmrResult): number {
  return result.notes.length * (result.confidence === "ok" ? 3 : 1);
}

function rotatePixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  degrees: number,
): { data: Uint8ClampedArray; width: number; height: number } {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = width / 2;
  const cy = height / 2;
  const corners = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ].map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  });
  const minX = Math.min(...corners.map((point) => point[0]));
  const maxX = Math.max(...corners.map((point) => point[0]));
  const minY = Math.min(...corners.map((point) => point[1]));
  const maxY = Math.max(...corners.map((point) => point[1]));
  const outW = Math.max(1, Math.ceil(maxX - minX));
  const outH = Math.max(1, Math.ceil(maxY - minY));
  const data = new Uint8ClampedArray(outW * outH * 4);
  data.fill(255);
  for (let y = 0; y < outH; y += 1) {
    for (let x = 0; x < outW; x += 1) {
      const sx0 = x + minX - cx;
      const sy0 = y + minY - cy;
      const sx = Math.round(cx + sx0 * cos + sy0 * sin);
      const sy = Math.round(cy - sx0 * sin + sy0 * cos);
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
      const from = (sy * width + sx) * 4;
      const to = (y * outW + x) * 4;
      data[to] = pixels[from];
      data[to + 1] = pixels[from + 1];
      data[to + 2] = pixels[from + 2];
      data[to + 3] = 255;
    }
  }
  return { data, width: outW, height: outH };
}

function ellipseScore(
  darkAt: (x: number, y: number) => boolean,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): number {
  let dark = 0;
  let total = 0;
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      total++;
      if (darkAt(x, y)) dark++;
    }
  }
  return total ? dark / total : 0;
}

function midiFromTrebleStep(step: number): number {
  const pcs = [4, 5, 7, 9, 11, 0, 2];
  const oct = Math.floor(step / 7);
  const idx = ((step % 7) + 7) % 7;
  let semi = pcs[idx] - 4;
  if (semi < 0) semi += 12;
  return 64 + oct * 12 + semi;
}

function quantizeBeat(raw: number): number {
  const choices = [0.5, 1, 1.5, 2, 3, 4];
  let best = 1;
  let err = Infinity;
  const value = Math.max(0.25, raw);
  for (const choice of choices) {
    const e = Math.abs(Math.log(value / choice));
    if (e < err) {
      err = e;
      best = choice;
    }
  }
  return best;
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 1;
}

function coeffVar(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  if (mean <= 0) return 1;
  let variance = 0;
  for (const value of values) variance += (value - mean) ** 2;
  return Math.sqrt(variance / values.length) / mean;
}

function otsu(hist: Uint32Array, total: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let weightB = 0;
  let best = 0;
  let threshold = 128;
  for (let i = 0; i < 256; i++) {
    weightB += hist[i];
    if (!weightB) continue;
    const weightF = total - weightB;
    if (!weightF) break;
    sumB += i * hist[i];
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;
    const between = weightB * weightF * (meanB - meanF) ** 2;
    if (between > best) {
      best = between;
      threshold = i;
    }
  }
  return threshold;
}

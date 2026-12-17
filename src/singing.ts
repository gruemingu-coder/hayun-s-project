import { midiToHz } from "./pitch";
import { songEnd, type Note } from "./melody";

type Vowel = "a" | "eo" | "e" | "i" | "o" | "u" | "eu";

const FORMANTS: Record<Vowel, Array<[number, number, number]>> = {
  a: [
    [800, 80, 1],
    [1200, 90, 0.55],
    [2600, 140, 0.28],
  ],
  eo: [
    [550, 70, 1],
    [1100, 90, 0.5],
    [2500, 140, 0.25],
  ],
  e: [
    [450, 60, 0.85],
    [1900, 100, 0.7],
    [2600, 140, 0.3],
  ],
  i: [
    [320, 50, 0.7],
    [2200, 90, 0.85],
    [3100, 150, 0.35],
  ],
  o: [
    [500, 60, 1],
    [900, 70, 0.45],
    [2500, 140, 0.22],
  ],
  u: [
    [350, 50, 1],
    [750, 70, 0.35],
    [2400, 140, 0.16],
  ],
  eu: [
    [400, 55, 0.9],
    [1400, 90, 0.4],
    [2600, 140, 0.2],
  ],
};

/** Sung vocal of the public-domain melody. Pitch stays on the written notes. */
export function renderSinging(notes: Note[], bpm: number, sampleRate: number): Float32Array {
  const bps = bpm / 60;
  const seconds = songEnd(notes) / bps + 0.3;
  const out = new Float32Array(Math.max(1, Math.ceil(seconds * sampleRate)));
  let previous = notes[0]?.midi ?? 60;
  for (const note of notes) {
    const start = Math.floor((note.startBeat / bps) * sampleRate);
    const length = Math.max(1, Math.floor((note.durationBeats / bps) * sampleRate));
    writeNote(out, start, length, previous, note.midi, sampleRate, vowelOf(note.lyric), onsetOf(note.lyric));
    previous = note.midi;
  }
  normalize(out, 0.8);
  return out;
}

function writeNote(
  out: Float32Array,
  start: number,
  length: number,
  fromMidi: number,
  midi: number,
  sampleRate: number,
  vowel: Vowel,
  onset: boolean,
) {
  const filters = FORMANTS[vowel].map(([freq, bw, amp]) => ({
    ...resonator(freq, bw, sampleRate),
    amp,
    y1: 0,
    y2: 0,
  }));
  const glide = Math.min(length * 0.12, Math.floor(sampleRate * 0.06));
  let cycle = 0;
  for (let i = 0; i < length; i++) {
    const at = start + i;
    if (at < 0 || at >= out.length) continue;
    const glideT = glide > 0 ? Math.min(1, i / glide) : 1;
    const midiNow = fromMidi + (midi - fromMidi) * glideT;
    const sung = i / sampleRate;
    const vibrato = sung > 0.14 ? Math.sin(2 * Math.PI * 5.3 * sung) * 0.011 : 0;
    const hz = midiToHz(midiNow) * (1 + vibrato);
    const period = sampleRate / hz;
    cycle += 1;
    if (cycle >= period) cycle -= period;
    const open = 0.46;
    const t = cycle / period;
    let source = 0;
    if (t < open) {
      const x = t / open;
      source = Math.sin(Math.PI * x) * (0.65 + 0.35 * x);
    }
    source += (hash(at) - 0.5) * 0.035;
    if (onset && i < sampleRate * 0.018) {
      source += (hash(at + 17) - 0.5) * (1 - i / (sampleRate * 0.018)) * 0.55;
    }
    let mixed = 0;
    for (const filter of filters) {
      const y = filter.b0 * source - filter.a1 * filter.y1 - filter.a2 * filter.y2;
      filter.y2 = filter.y1;
      filter.y1 = y;
      mixed += y * filter.amp;
    }
    const angle = (2 * Math.PI * cycle) / period;
    const hummed =
      Math.sin(angle) * 0.62 + Math.sin(angle * 2) * 0.28 + Math.sin(angle * 3) * 0.12;
    const env = envelope(i, length, sampleRate);
    out[at] += (mixed * 0.45 + hummed) * env;
  }
}

function envelope(i: number, length: number, sampleRate: number): number {
  const attack = Math.min(length * 0.18, sampleRate * 0.04);
  const release = Math.min(length * 0.22, sampleRate * 0.07);
  let gain = 1;
  if (i < attack) gain = i / Math.max(1, attack);
  else if (i > length - release) gain = (length - i) / Math.max(1, release);
  return gain * gain;
}

function resonator(freq: number, bandwidth: number, sampleRate: number) {
  const radius = Math.exp((-Math.PI * bandwidth) / sampleRate);
  const theta = (2 * Math.PI * freq) / sampleRate;
  return {
    a1: -2 * radius * Math.cos(theta),
    a2: radius * radius,
    b0: 1 - radius,
  };
}

function vowelOf(lyric?: string): Vowel {
  const text = lyric ?? "";
  for (const char of text) {
    const code = char.charCodeAt(0) - 0xac00;
    if (code >= 0 && code <= 11171) {
      const jung = Math.floor((code % 588) / 28);
      if (jung === 20 || jung === 16) return "i";
      if (jung === 18 || jung === 19) return "eu";
      if (jung === 8 || jung === 9 || jung === 10 || jung === 11 || jung === 12) return "o";
      if (jung === 13 || jung === 14 || jung === 15 || jung === 17) return "u";
      if (jung === 4 || jung === 6) return "eo";
      if (jung === 1 || jung === 3 || jung === 5 || jung === 7) return "e";
      return "a";
    }
  }
  const latin = text.toLowerCase();
  if (/[iíì]/.test(latin)) return "i";
  if (/[uúùw]/.test(latin)) return "u";
  if (/[oóò]/.test(latin)) return "o";
  if (/[eéè]/.test(latin)) return "e";
  return "a";
}

function onsetOf(lyric?: string): boolean {
  const text = (lyric ?? "").trim();
  if (!text) return true;
  const code = text.charCodeAt(0) - 0xac00;
  if (code >= 0 && code <= 11171) return Math.floor(code / 588) !== 11;
  return !/^[aeiou]/i.test(text);
}

function normalize(buffer: Float32Array, peak: number) {
  let max = 0;
  for (let i = 0; i < buffer.length; i++) {
    const abs = buffer[i] < 0 ? -buffer[i] : buffer[i];
    if (abs > max) max = abs;
  }
  if (max < 1e-6) return;
  const gain = peak / max;
  for (let i = 0; i < buffer.length; i++) buffer[i] *= gain;
}

function hash(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

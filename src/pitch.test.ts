import { describe, expect, it } from "vitest";
import { centsError, detectPitch, hzToMidi, midiToHz } from "./pitch";
import { BUILTIN_SONGS } from "./songs";

describe("Hz ↔ MIDI and cents", () => {
  it("maps A4 to 440 Hz", () => {
    expect(midiToHz(69)).toBeCloseTo(440, 6);
    expect(hzToMidi(440)).toBeCloseTo(69, 6);
  });

  it("maps C4 to MIDI 60", () => {
    expect(hzToMidi(midiToHz(60))).toBeCloseTo(60, 6);
    expect(midiToHz(60)).toBeCloseTo(261.625565, 3);
  });

  it("reports zero cents when the voice matches the reference", () => {
    expect(centsError(midiToHz(69), 69)).toBeCloseTo(0, 6);
    expect(centsError(440, 69)).toBeCloseTo(0, 6);
  });

  it("reports about +30 cents when the voice is that much sharp", () => {
    const sharp = 440 * 2 ** (30 / 1200);
    expect(centsError(sharp, 69)).toBeCloseTo(30, 4);
  });

  it("reports about -30 cents when the voice is that much flat", () => {
    const flat = midiToHz(64) * 2 ** (-30 / 1200);
    expect(centsError(flat, 64)).toBeCloseTo(-30, 4);
  });

  it("keeps an octave at 1200 cents", () => {
    expect(centsError(880, 69)).toBeCloseTo(1200, 3);
  });
});

describe("YIN detector", () => {
  it("finds a 440 Hz sine and ignores silence", () => {
    const sr = 44100;
    const buf = new Float32Array(2048);
    for (let i = 0; i < buf.length; i++) {
      buf[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / sr);
    }
    const hz = detectPitch(buf, sr);
    expect(hz).toBeGreaterThan(430);
    expect(hz).toBeLessThan(450);
    expect(centsError(hz, 69)).toBeGreaterThan(-30);
    expect(centsError(hz, 69)).toBeLessThan(30);
    expect(detectPitch(new Float32Array(2048), sr)).toBe(0);
  });

  it("finds a lower singing pitch", () => {
    const sr = 48000;
    const target = 196; // G3
    const buf = new Float32Array(2048);
    for (let i = 0; i < buf.length; i++) {
      buf[i] = 0.35 * Math.sin((2 * Math.PI * target * i) / sr);
    }
    expect(detectPitch(buf, sr)).toBeCloseTo(target, 0);
  });
});

describe("built-in songs", () => {
  it("includes at least 20 public-domain melodies with real notes", () => {
    expect(BUILTIN_SONGS.length).toBeGreaterThanOrEqual(20);
    const titles = new Set<string>();
    for (const song of BUILTIN_SONGS) {
      expect(titles.has(song.title)).toBe(false);
      titles.add(song.title);
      expect(song.notes.length).toBeGreaterThan(8);
      expect(song.bpm).toBeGreaterThan(40);
      let end = 0;
      for (const note of song.notes) {
        expect(note.midi).toBeGreaterThanOrEqual(43);
        expect(note.midi).toBeLessThanOrEqual(88);
        expect(note.durationBeats).toBeGreaterThan(0);
        expect(note.startBeat).toBeGreaterThanOrEqual(0);
        end = Math.max(end, note.startBeat + note.durationBeats);
      }
      expect(end).toBeGreaterThan(8);
    }
  });
});

import { describe, expect, it } from "vitest";
import { parseMidi } from "./midi";

describe("midi import", () => {
  it("reads one melody note and a default tempo", () => {
    const song = parseMidi(minimalMidi());
    expect(song.notes).toHaveLength(1);
    expect(song.notes[0].midi).toBe(60);
    expect(song.notes[0].startBeat).toBe(0);
    expect(song.notes[0].durationBeats).toBeCloseTo(1, 3);
    expect(song.bpm).toBe(96);
  });

  it("keeps the top note when a chord is stacked", () => {
    const song = parseMidi(chordMidi());
    expect(song.notes.map((note) => note.midi)).toEqual([67]);
  });
});

function minimalMidi(): Uint8Array {
  const track = [
    0x00, 0x90, 0x3c, 0x40,
    0x83, 0x60, 0x80, 0x3c, 0x00,
    0x00, 0xff, 0x2f, 0x00,
  ];
  return file([track]);
}

function chordMidi(): Uint8Array {
  const track = [
    0x00, 0x90, 0x3c, 0x40,
    0x00, 0x90, 0x43, 0x40,
    0x83, 0x60, 0x80, 0x3c, 0x00,
    0x00, 0x80, 0x43, 0x00,
    0x00, 0xff, 0x2f, 0x00,
  ];
  return file([track]);
}

function file(tracks: number[][]): Uint8Array {
  const chunks: number[] = [
    ..."MThd".split("").map((ch) => ch.charCodeAt(0)),
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00,
    0x00, tracks.length,
    0x01, 0xe0,
  ];
  for (const track of tracks) {
    chunks.push(..."MTrk".split("").map((ch) => ch.charCodeAt(0)));
    const length = track.length;
    chunks.push((length >>> 24) & 0xff, (length >>> 16) & 0xff, (length >>> 8) & 0xff, length & 0xff);
    chunks.push(...track);
  }
  return Uint8Array.from(chunks);
}

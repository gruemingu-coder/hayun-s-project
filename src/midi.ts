import type { Note } from "./melody";

export type MidiSong = {
  notes: Note[];
  bpm: number;
};

type RawNote = { startTick: number; endTick: number; midi: number };

/** One monophonic melody from a Standard MIDI File. Local only. */
export function parseMidi(bytes: Uint8Array): MidiSong {
  if (bytes.length < 14) throw new Error("MIDI 파일이 너무 짧습니다.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readText(bytes, 0, 4) !== "MThd") throw new Error("MIDI 헤더가 없습니다.");
  const format = view.getUint16(8);
  const trackCount = view.getUint16(10);
  const division = view.getInt16(12);
  if (format === 2) throw new Error("이 MIDI 형식은 지원하지 않습니다.");
  if (division <= 0) throw new Error("박자 분할을 읽지 못했습니다.");

  let offset = 14;
  const tracks: RawNote[][] = [];
  const tempos: number[] = [];

  for (let t = 0; t < trackCount && offset + 8 <= bytes.length; t++) {
    if (readText(bytes, offset, 4) !== "MTrk") break;
    const length = view.getUint32(offset + 4);
    const start = offset + 8;
    const end = Math.min(bytes.length, start + length);
    const parsed = parseTrack(bytes, start, end);
    tracks.push(parsed.notes);
    tempos.push(...parsed.tempos);
    offset = end;
  }

  let best: RawNote[] = [];
  for (const track of tracks) {
    const melody = toMelody(track);
    if (melody.length > best.length) best = melody;
  }
  if (!best.length) throw new Error("멜로디 음표를 찾지 못했습니다.");

  const notes: Note[] = best.map((note) => ({
    midi: note.midi,
    startBeat: round(note.startTick / division),
    durationBeats: Math.max(0.25, round((note.endTick - note.startTick) / division)),
  }));

  const bpm = tempos.length ? Math.round(60_000_000 / tempos[0]) : 96;
  return {
    notes,
    bpm: Math.min(200, Math.max(40, bpm)),
  };
}

function parseTrack(bytes: Uint8Array, start: number, end: number): {
  notes: RawNote[];
  tempos: number[];
} {
  const notes: RawNote[] = [];
  const tempos: number[] = [];
  const open = new Map<string, number>();
  let pos = start;
  let tick = 0;
  let status = 0;

  while (pos < end) {
    const delta = vlq(bytes, pos);
    pos = delta.next;
    tick += delta.value;
    if (pos >= end) break;
    let byte = bytes[pos];

    if (byte === 0xff) {
      const type = bytes[pos + 1];
      const len = vlq(bytes, pos + 2);
      pos = len.next;
      if (type === 0x51 && len.value === 3 && pos + 3 <= end) {
        const us = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
        if (us > 0) tempos.push(us);
      }
      pos += len.value;
      status = 0;
      continue;
    }

    if (byte === 0xf0 || byte === 0xf7) {
      const len = vlq(bytes, pos + 1);
      pos = len.next + len.value;
      status = 0;
      continue;
    }

    if (byte & 0x80) {
      status = byte;
      pos++;
    }
    if (!status || pos >= end) break;
    const kind = status & 0xf0;
    const channel = status & 0x0f;

    if (kind === 0x90 || kind === 0x80) {
      const note = bytes[pos++];
      const vel = bytes[pos++];
      if (channel === 9) continue;
      const key = `${channel}:${note}`;
      const on = kind === 0x90 && vel > 0;
      if (on) {
        open.set(key, tick);
      } else {
        const began = open.get(key);
        if (began !== undefined && tick > began) {
          notes.push({ startTick: began, endTick: tick, midi: note });
          open.delete(key);
        }
      }
    } else if (kind === 0xc0 || kind === 0xd0) {
      pos += 1;
    } else if (kind === 0xa0 || kind === 0xb0 || kind === 0xe0) {
      pos += 2;
    } else {
      break;
    }
  }

  return { notes, tempos };
}

function toMelody(notes: RawNote[]): RawNote[] {
  const sorted = [...notes].sort(
    (a, b) => a.startTick - b.startTick || b.midi - a.midi,
  );
  const melody: RawNote[] = [];
  for (const note of sorted) {
    const last = melody[melody.length - 1];
    if (!last || note.startTick >= last.endTick - 2) {
      melody.push({ ...note });
      continue;
    }
    if (note.midi > last.midi && note.startTick - last.startTick <= 2) {
      melody[melody.length - 1] = { ...note };
    }
  }
  return melody;
}

function vlq(bytes: Uint8Array, offset: number): { value: number; next: number } {
  let value = 0;
  let next = offset;
  for (let i = 0; i < 5 && next < bytes.length; i++) {
    const byte = bytes[next++];
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return { value, next };
  }
  return { value, next };
}

function readText(bytes: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i++) text += String.fromCharCode(bytes[offset + i] ?? 0);
  return text;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

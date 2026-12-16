export type Note = {
  midi: number;
  startBeat: number;
  durationBeats: number;
  lyric?: string;
};

export type Category = "folk" | "children" | "classic";

export type Mode = "major" | "minor";

export type Song = {
  id: string;
  title: string;
  category: Category;
  bpm: number;
  beatsPerBar: number;
  tonic: number;
  mode: Mode;
  notes: Note[];
};

export type Chord = {
  startBeat: number;
  durationBeats: number;
  root: number;
  quality: "maj" | "min";
};

const PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const TOKEN =
  /^([A-G])([#b]?)(\d)(?:\*(\d+(?:\.\d+)?)|\/(\d+))?(?::([^|]+))?$/;

/** "G4:아 G4/2 E4*1.5 | r*2" → notes. Bar lines are spacing only. */
export function parseLead(input: string): Note[] {
  const notes: Note[] = [];
  let beat = 0;
  const tokens = input.replace(/\|/g, " ").split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (token.startsWith("r")) {
      const rest = /^r(?:\*(\d+(?:\.\d+)?)|\/(\d+))?$/.exec(token);
      if (!rest) throw new Error(`잘못된 쉼표: ${token}`);
      const dur = rest[1] ? Number(rest[1]) : rest[2] ? 1 / Number(rest[2]) : 1;
      beat += dur;
      continue;
    }
    const m = TOKEN.exec(token);
    if (!m) throw new Error(`잘못된 음표: ${token}`);
    let semi = PC[m[1]];
    if (m[2] === "#") semi += 1;
    if (m[2] === "b") semi -= 1;
    const midi = (Number(m[3]) + 1) * 12 + semi;
    const dur = m[4] ? Number(m[4]) : m[5] ? 1 / Number(m[5]) : 1;
    const lyric = m[6]?.trim();
    notes.push({
      midi,
      startBeat: roundBeat(beat),
      durationBeats: dur,
      lyric: lyric || undefined,
    });
    beat += dur;
  }
  return notes;
}

function roundBeat(beat: number): number {
  return Math.round(beat * 1000) / 1000;
}

export function songEnd(notes: Note[]): number {
  let end = 0;
  for (const note of notes) end = Math.max(end, note.startBeat + note.durationBeats);
  return end;
}

export function noteAt(notes: Note[], beat: number): Note | null {
  for (let i = notes.length - 1; i >= 0; i--) {
    const note = notes[i];
    if (beat >= note.startBeat && beat < note.startBeat + note.durationBeats - 1e-6) {
      return note;
    }
  }
  return null;
}

export function makeSong(
  song: Omit<Song, "notes"> & { lead: string },
): Song {
  const { lead, ...rest } = song;
  return { ...rest, notes: parseLead(lead) };
}

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

/** One diatonic chord per bar, biased toward I, IV, and V. */
export function harmonize(song: Pick<Song, "notes" | "tonic" | "mode" | "beatsPerBar">): Chord[] {
  const scale = song.mode === "major" ? MAJOR_SCALE : MINOR_SCALE;
  const quality: Array<"maj" | "min"> =
    song.mode === "major"
      ? ["maj", "min", "min", "maj", "maj", "min", "maj"]
      : ["min", "min", "maj", "min", "min", "maj", "maj"];
  const prefer = song.mode === "major" ? [0, 3, 4, 5] : [0, 3, 4, 5];
  const end = songEnd(song.notes);
  const bars = Math.max(1, Math.ceil(end / song.beatsPerBar - 1e-6));
  const chords: Chord[] = [];

  for (let bar = 0; bar < bars; bar++) {
    const start = bar * song.beatsPerBar;
    const pcs = new Set<number>();
    for (const note of song.notes) {
      const mid = note.startBeat + note.durationBeats * 0.35;
      if (mid >= start && mid < start + song.beatsPerBar) {
        pcs.add(((note.midi % 12) - song.tonic + 12) % 12);
      }
    }
    let best = 0;
    let bestScore = -1;
    for (let degree = 0; degree < 7; degree++) {
      if (song.mode === "major" && degree === 6) continue;
      if (song.mode === "minor" && degree === 1) continue;
      const root = scale[degree];
      const third = scale[(degree + 2) % 7];
      const fifth = scale[(degree + 4) % 7];
      let score = prefer.includes(degree) ? 2 : 0;
      for (const pc of pcs) {
        if (pc === root) score += 3;
        else if (pc === third || pc === fifth) score += 2;
      }
      if (chords.length) {
        const prev = (chords[chords.length - 1].root - song.tonic + 12) % 12;
        const motion = (root - prev + 12) % 12;
        if (motion === 5 || motion === 7) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = degree;
      }
    }
    chords.push({
      startBeat: start,
      durationBeats: song.beatsPerBar,
      root: (song.tonic + scale[best]) % 12,
      quality: quality[best],
    });
  }
  return chords;
}

export function chordTones(root: number, quality: "maj" | "min"): number[] {
  const third = quality === "maj" ? 4 : 3;
  return [root, (root + third) % 12, (root + 7) % 12];
}

export function guessKey(notes: Note[]): { tonic: number; mode: Mode } {
  if (!notes.length) return { tonic: 0, mode: "major" };
  const tonic = ((notes[notes.length - 1].midi % 12) + 12) % 12;
  let minor = 0;
  let major = 0;
  for (const note of notes) {
    const degree = (note.midi - tonic + 120) % 12;
    if (degree === 3) minor++;
    if (degree === 4) major++;
  }
  return { tonic, mode: minor > major ? "minor" : "major" };
}

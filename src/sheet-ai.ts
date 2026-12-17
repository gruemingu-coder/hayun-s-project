import { guessKey, type Note } from "./melody";

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export type ReadSheet = {
  notes: Note[];
  bpm: number;
  beatsPerBar: number;
  tonic: number;
  mode: "major" | "minor";
};

/** On-device neural sheet reader. The photo is not uploaded. */
export async function readSheetWithAi(
  file: Blob,
  onProgress?: (message: string) => void,
): Promise<ReadSheet | null> {
  onProgress?.("AI가 악보를 읽고 있습니다…");
  const { scanToMusicXml } = await import("scoredit");
  const root = new URL(import.meta.env.BASE_URL, window.location.href);
  const model = (name: string) => new URL(name, root).href;
  const result = await scanToMusicXml(file, {
    models: {
      symbols: model("omr/symbols.onnx"),
      classifiers: model("omr/classifiers.json"),
    },
    tiles: "strips",
    threads: 1,
    session: { executionProviders: ["wasm"] },
    progress: (update) => {
      if (!update.total) return;
      onProgress?.(`AI가 악보를 읽고 있습니다… ${update.done}/${update.total}`);
    },
  });
  return notesFromMusicXml(result.xml);
}

export function notesFromMusicXml(xml: string): ReadSheet | null {
  const divisions = numberTag(xml, "divisions") || 1;
  const beats = numberTag(xml, "beats") || 4;
  const beatType = numberTag(xml, "beat-type") || 4;
  const tempoMatch = xml.match(/tempo="([\d.]+)"/) ?? xml.match(/<per-minute>([\d.]+)<\/per-minute>/);
  const bpm = Math.min(200, Math.max(40, Math.round(Number(tempoMatch?.[1] ?? 96) || 96)));
  const beatsPerBar = Math.min(12, Math.max(2, Math.round(beats * (4 / beatType)) || 4));
  const notes: Note[] = [];
  let beat = 0;
  const noteRe = /<note\b[^>]*>([\s\S]*?)<\/note>/g;
  let match: RegExpExecArray | null;
  while ((match = noteRe.exec(xml))) {
    const body = match[1];
    const quarters = (numberTag(body, "duration") || 0) / divisions;
    const duration = quarters > 0 ? Math.round(quarters * 1000) / 1000 : 1;
    if (/<rest\b/.test(body)) {
      if (!/<chord\b/.test(body)) beat += duration;
      continue;
    }
    const step = body.match(/<step>([A-G])<\/step>/)?.[1];
    if (!step) continue;
    const octave = numberTag(body, "octave") || 4;
    const alter = numberTag(body, "alter") || 0;
    const midi = (octave + 1) * 12 + (STEP[step] ?? 0) + alter;
    if (/<chord\b/.test(body)) {
      const last = notes[notes.length - 1];
      if (last && midi > last.midi) last.midi = midi;
      continue;
    }
    notes.push({
      midi,
      startBeat: Math.round(beat * 1000) / 1000,
      durationBeats: duration,
    });
    beat += duration;
  }
  if (!notes.length) return null;
  const key = guessKey(notes);
  return { notes, bpm, beatsPerBar, tonic: key.tonic, mode: key.mode };
}

function numberTag(xml: string, tag: string): number {
  const found = xml.match(new RegExp(`<${tag}>(-?[\\d.]+)</${tag}>`));
  return found ? Number(found[1]) : 0;
}

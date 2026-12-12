import { useCallback, useEffect, useRef, useState } from "react";
import type { Mode, Note } from "./melody";
import { songEnd } from "./melody";
import { previewMelody } from "./engine";
import { Stage } from "./stage";
import type { StoredSong } from "./db";

export type Draft = {
  title: string;
  bpm: number;
  beatsPerBar: number;
  notes: Note[];
  photoUrl?: string;
  warning?: string;
};

type Props = {
  draft: Draft;
  onBack: () => void;
  onSave: (song: StoredSong) => void;
};

export function Editor({ draft, onBack, onSave }: Props) {
  const [title, setTitle] = useState(draft.title);
  const [bpm, setBpm] = useState(draft.bpm);
  const [beatsPerBar, setBeatsPerBar] = useState(draft.beatsPerBar);
  const [notes, setNotes] = useState<Note[]>(draft.notes);
  const [selected, setSelected] = useState<number | null>(draft.notes.length ? 0 : null);
  const stopPreview = useRef<(() => void) | null>(null);

  useEffect(() => () => stopPreview.current?.(), []);

  const getBeat = useCallback(() => 0, []);
  const getVoice = useCallback(() => [], []);
  const guess = guessKey(notes);

  function shiftAfter(index: number, delta: number, next: Note[]): Note[] {
    const start = next[index]?.startBeat ?? 0;
    return next.map((note, i) =>
      i !== index && note.startBeat >= start
        ? { ...note, startBeat: Math.max(0, round(note.startBeat + delta)) }
        : note,
    );
  }

  function changeDuration(dir: number) {
    if (selected == null) return;
    const sizes = [0.5, 1, 1.5, 2, 3, 4];
    setNotes((current) => {
      const note = current[selected];
      if (!note) return current;
      const at = sizes.findIndex((size) => Math.abs(size - note.durationBeats) < 0.01);
      const nextSize = sizes[Math.max(0, Math.min(sizes.length - 1, (at < 0 ? 1 : at) + dir))];
      const delta = nextSize - note.durationBeats;
      const copy = current.map((item, i) =>
        i === selected ? { ...item, durationBeats: nextSize } : item,
      );
      return shiftAfter(selected, delta, copy);
    });
  }

  function addNote() {
    setNotes((current) => {
      const midi = current.length ? current[current.length - 1].midi : 60;
      const start = songEnd(current);
      const next = [...current, { midi, startBeat: start, durationBeats: 1 }];
      setSelected(next.length - 1);
      return next;
    });
  }

  function removeNote() {
    if (selected == null) return;
    setNotes((current) => {
      const note = current[selected];
      if (!note) return current;
      const delta = -note.durationBeats;
      const next = current.filter((_, index) => index !== selected);
      const shifted = next.map((item) =>
        item.startBeat > note.startBeat
          ? { ...item, startBeat: Math.max(0, round(item.startBeat + delta)) }
          : item,
      );
      setSelected(shifted.length ? Math.min(selected, shifted.length - 1) : null);
      return shifted;
    });
  }

  async function listen() {
    stopPreview.current?.();
    stopPreview.current = await previewMelody({ notes, bpm });
  }

  function save() {
    const name = title.trim();
    if (!name || !notes.length) return;
    onSave({
      id: crypto.randomUUID(),
      title: name,
      bpm,
      beatsPerBar,
      tonic: guess.tonic,
      mode: guess.mode,
      notes,
      createdAt: Date.now(),
    });
  }

  return (
    <div className="editor">
      <header className="bar">
        <button className="text-btn" onClick={onBack}>
          목록
        </button>
        <h1>음표 확인</h1>
        <button className="primary slim" onClick={save} disabled={!title.trim() || !notes.length}>
          저장
        </button>
      </header>

      {draft.warning && <p className="warn banner">{draft.warning}</p>}
      {draft.photoUrl && (
        <img className="sheet" src={draft.photoUrl} alt="가져온 악보" />
      )}

      <div className="fields">
        <label>
          제목
          <input value={title} maxLength={40} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          BPM
          <input
            type="number"
            min={40}
            max={200}
            value={bpm}
            onChange={(event) => setBpm(clamp(Number(event.target.value) || 96, 40, 200))}
          />
        </label>
        <label>
          한 마디
          <select
            value={beatsPerBar}
            onChange={(event) => setBeatsPerBar(Number(event.target.value))}
          >
            <option value={2}>2박</option>
            <option value={3}>3박</option>
            <option value={4}>4박</option>
            <option value={6}>6박</option>
          </select>
        </label>
      </div>

      <Stage
        notes={notes}
        tonic={guess.tonic}
        beatsPerBar={beatsPerBar}
        playing={false}
        editable
        selected={selected}
        getBeat={getBeat}
        getVoice={getVoice}
        onSelect={setSelected}
        onMidi={(index, midi) =>
          setNotes((current) =>
            current.map((note, i) => (i === index ? { ...note, midi } : note)),
          )
        }
      />

      <footer className="dock tools">
        <button className="toggle" onClick={() => nudge(-1)} disabled={selected == null}>
          반음 ↓
        </button>
        <button className="toggle" onClick={() => nudge(1)} disabled={selected == null}>
          반음 ↑
        </button>
        <button className="toggle" onClick={() => changeDuration(-1)} disabled={selected == null}>
          짧게
        </button>
        <button className="toggle" onClick={() => changeDuration(1)} disabled={selected == null}>
          길게
        </button>
        <button className="toggle" onClick={addNote}>
          음표 추가
        </button>
        <button className="toggle" onClick={removeNote} disabled={selected == null}>
          지우기
        </button>
        <button className="toggle" onClick={() => void listen()} disabled={!notes.length}>
          들어보기
        </button>
      </footer>
    </div>
  );

  function nudge(step: number) {
    if (selected == null) return;
    setNotes((current) =>
      current.map((note, index) =>
        index === selected ? { ...note, midi: clamp(note.midi + step, 48, 84) } : note,
      ),
    );
  }
}

function guessKey(notes: Note[]): { tonic: number; mode: Mode } {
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

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

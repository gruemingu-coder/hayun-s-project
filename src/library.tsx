import { useMemo, useState } from "react";
import { songEnd, type Category, type Note, type Song } from "./melody";
import { CATEGORY_LABEL } from "./songs";
import type { StoredSong } from "./db";

const ORDER: Category[] = ["folk", "children", "classic"];

type Props = {
  builtin: Song[];
  mine: StoredSong[];
  onOpen: (song: Song) => void;
  onDelete: (id: string) => void;
  onImage: (file: File) => void;
  onMidi: (file: File) => void;
};

export function Library({ builtin, mine, onOpen, onDelete, onImage, onMidi }: Props) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => builtin.filter((song) => !q || song.title.toLowerCase().includes(q)),
    [builtin, q],
  );
  const myFiltered = mine.filter((song) => !q || song.title.toLowerCase().includes(q));

  return (
    <div className="library">
      <header className="mast">
        <p className="eyebrow">노래 연습</p>
        <h1>음정</h1>
        <p className="lede">
          스피커로 노래를 틀고, 그 위에 목소리를 겹칩니다. 맞으면 두 줄이 빛납니다.
        </p>
      </header>

      <label className="search">
        <span className="sr">곡 찾기</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="곡 찾기"
          enterKeyHint="search"
        />
      </label>

      <div className="add-row">
        <label className="file-btn">
          AI 악보
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onImage(file);
            }}
          />
        </label>
        <label className="file-btn">
          MIDI
          <input
            type="file"
            accept=".mid,.midi,audio/midi"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onMidi(file);
            }}
          />
        </label>
      </div>

      {ORDER.map((category) => {
        const songs = filtered.filter((song) => song.category === category);
        if (!songs.length) return null;
        return (
          <section key={category} className="group">
            <h2>{CATEGORY_LABEL[category]}</h2>
            <div className="cards">
              {songs.map((song) => (
                <article key={song.id} className="card">
                  <button className="card-main" onClick={() => onOpen(song)}>
                    <Spark notes={song.notes} />
                    <span className="card-title">{song.title}</span>
                    <span className="card-meta">
                      {song.beatsPerBar}박 · {song.bpm}
                    </span>
                  </button>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      {(myFiltered.length > 0 || !q) && (
      <section className="group">
        <h2>내가 추가한 곡</h2>
        {myFiltered.length === 0 ? (
          <p className="empty">아직 직접 넣은 곡이 없습니다.</p>
        ) : (
          <div className="cards">
            {myFiltered.map((song) => (
              <article key={song.id} className="card mine">
                <button className="card-main" onClick={() => onOpen(storedToSong(song))}>
                  <Spark notes={song.notes} />
                  <span className="card-title">{song.title}</span>
                  <span className="card-meta">
                    {song.beatsPerBar}박 · {song.bpm}
                  </span>
                </button>
                <button
                  className="text-btn"
                  onClick={() => {
                    if (window.confirm(`“${song.title}”을 지울까요?`)) onDelete(song.id);
                  }}
                >
                  지우기
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );
}

function storedToSong(song: StoredSong): Song {
  return {
    id: song.id,
    title: song.title,
    category: "classic",
    bpm: song.bpm,
    beatsPerBar: song.beatsPerBar,
    tonic: song.tonic,
    mode: song.mode,
    notes: song.notes,
  };
}

function Spark({ notes }: { notes: Note[] }) {
  const slice = notes.slice(0, 40);
  if (!slice.length) return null;
  const min = Math.min(...slice.map((note) => note.midi));
  const max = Math.max(...slice.map((note) => note.midi));
  const end = Math.max(1, songEnd(slice));
  const span = Math.max(1, max - min);
  let d = "";
  slice.forEach((note, index) => {
    const x1 = (note.startBeat / end) * 128;
    const x2 = ((note.startBeat + note.durationBeats) / end) * 128;
    const y = 30 - ((note.midi - min) / span) * 22 - 4;
    const prev = slice[index - 1];
    const gap = prev ? note.startBeat - (prev.startBeat + prev.durationBeats) : 9;
    d += `${index === 0 || gap > 0.2 ? "M" : "L"}${x1.toFixed(1)} ${y.toFixed(1)} L${x2.toFixed(1)} ${y.toFixed(1)} `;
  });
  return (
    <svg className="spark" viewBox="0 0 128 32" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export { storedToSong };

import { useCallback, useEffect, useState } from "react";
import { Library } from "./library";
import { Practice } from "./practice";
import { Editor, type Draft } from "./editor";
import { BUILTIN_SONGS } from "./songs";
import { deleteUserSong, listUserSongs, saveUserSong, type StoredSong } from "./db";
import { detectImage } from "./omr";
import { parseMidi } from "./midi";
import type { Song } from "./melody";

type View =
  | { name: "library" }
  | { name: "practice"; song: Song }
  | { name: "editor"; draft: Draft };

export function App() {
  const sim = new URLSearchParams(window.location.search).has("sim");
  const [view, setView] = useState<View>({ name: "library" });
  const [mine, setMine] = useState<StoredSong[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setMine(await listUserSongs());
    } catch {
      setBanner("이 브라우저에 곡을 저장하지 못했습니다.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function openImage(file: File) {
    setBanner(null);
    try {
      const found = await detectImage(file);
      setView({
        name: "editor",
        draft: {
          title: file.name.replace(/\.[^.]+$/, "") || "새 곡",
          bpm: 96,
          beatsPerBar: 4,
          notes: found.notes.length
            ? found.notes
            : [{ midi: 64, startBeat: 0, durationBeats: 1 }],
          photoUrl: found.previewUrl,
          warning: found.confidence === "weak" ? found.message : found.message,
        },
      });
    } catch {
      setBanner("사진을 열지 못했습니다.");
    }
  }

  async function openMidi(file: File) {
    setBanner(null);
    try {
      const parsed = parseMidi(new Uint8Array(await file.arrayBuffer()));
      setView({
        name: "editor",
        draft: {
          title: file.name.replace(/\.[^.]+$/, "") || "새 곡",
          bpm: parsed.bpm,
          beatsPerBar: 4,
          notes: parsed.notes,
          warning: "멜로디 트랙을 골랐습니다. 음정과 길이를 확인한 뒤 저장하세요.",
        },
      });
    } catch (error) {
      setBanner(error instanceof Error ? error.message : "MIDI를 읽지 못했습니다.");
    }
  }

  if (view.name === "practice") {
    return <Practice song={view.song} sim={sim} onBack={() => setView({ name: "library" })} />;
  }

  if (view.name === "editor") {
    return (
      <Editor
        draft={view.draft}
        onBack={() => {
          if (view.draft.photoUrl) URL.revokeObjectURL(view.draft.photoUrl);
          setView({ name: "library" });
        }}
        onSave={(song) => {
          void saveUserSong(song).then(refresh);
          if (view.draft.photoUrl) URL.revokeObjectURL(view.draft.photoUrl);
          setView({ name: "library" });
        }}
      />
    );
  }

  return (
    <>
      {banner && <p className="warn banner">{banner}</p>}
      <Library
        builtin={BUILTIN_SONGS}
        mine={mine}
        onOpen={(song) => setView({ name: "practice", song })}
        onDelete={(id) => {
          void deleteUserSong(id).then(refresh);
        }}
        onImage={(file) => void openImage(file)}
        onMidi={(file) => void openMidi(file)}
      />
    </>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Library, storedToSong } from "./library";
import { Practice } from "./practice";
import { BUILTIN_SONGS } from "./songs";
import { deleteUserSong, listUserSongs, saveUserSong, type StoredSong } from "./db";
import { detectImage } from "./omr";
import { readSheetWithAi } from "./sheet-ai";
import { parseMidi } from "./midi";
import { guessKey, type Song } from "./melody";

type View = { name: "library" } | { name: "practice"; song: Song };

export function App() {
  const sim = new URLSearchParams(window.location.search).has("sim");
  const [view, setView] = useState<View>({ name: "library" });
  const [mine, setMine] = useState<StoredSong[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function keep(song: StoredSong) {
    await saveUserSong(song);
    await refresh();
    setBanner(null);
    setView({ name: "practice", song: storedToSong(song) });
  }

  async function openImage(file: File) {
    if (busy) return;
    setBusy(true);
    setBanner("AI가 악보를 읽고 있습니다…");
    try {
      const title = file.name.replace(/\.[^.]+$/, "").trim() || "올린 악보";
      let read: Awaited<ReturnType<typeof readSheetWithAi>> = null;
      try {
        read = await readSheetWithAi(file, setBanner);
      } catch {
        read = null;
      }
      if (!read?.notes.length) {
        const found = await detectImage(file);
        URL.revokeObjectURL(found.previewUrl);
        if (!found.notes.length) {
          setBanner("악보에서 음표를 찾지 못했습니다. 높은음자리 한 줄이 잘 보이게 다시 올려 주세요.");
          return;
        }
        const key = guessKey(found.notes);
        read = {
          notes: found.notes,
          bpm: 96,
          beatsPerBar: 4,
          tonic: key.tonic,
          mode: key.mode,
        };
      }
      await keep({
        id: crypto.randomUUID(),
        title,
        bpm: read.bpm,
        beatsPerBar: read.beatsPerBar,
        tonic: read.tonic,
        mode: read.mode,
        notes: read.notes,
        createdAt: Date.now(),
      });
    } catch {
      setBanner("사진을 열지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function openMidi(file: File) {
    if (busy) return;
    setBusy(true);
    setBanner(null);
    try {
      const parsed = parseMidi(new Uint8Array(await file.arrayBuffer()));
      const key = guessKey(parsed.notes);
      const title = file.name.replace(/\.[^.]+$/, "").trim() || "올린 멜로디";
      await keep({
        id: crypto.randomUUID(),
        title,
        bpm: parsed.bpm,
        beatsPerBar: 4,
        tonic: key.tonic,
        mode: key.mode,
        notes: parsed.notes,
        createdAt: Date.now(),
      });
    } catch (error) {
      setBanner(error instanceof Error ? error.message : "MIDI를 읽지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  if (view.name === "practice") {
    return <Practice song={view.song} sim={sim} onBack={() => setView({ name: "library" })} />;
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

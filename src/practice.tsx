import { useCallback, useRef, useState } from "react";
import type { Song } from "./melody";
import { startSession, type Clock, type VoicePoint } from "./engine";
import { Stage } from "./stage";

type Props = {
  song: Song;
  sim: boolean;
  onBack: () => void;
};

export function Practice({ song, sim, onBack }: Props) {
  const clock = useRef<Clock>({ beat: 0, phase: "count" });
  const voice = useRef<VoicePoint[]>([]);
  const session = useRef<{ stop: () => void } | null>(null);
  const [tempo, setTempo] = useState(1);
  const [melody, setMelody] = useState(false);
  const [live, setLive] = useState(false);
  const [arming, setArming] = useState(false);
  const [done, setDone] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);

  const getBeat = useCallback(() => clock.current.beat, []);
  const getVoice = useCallback(() => voice.current, []);

  async function start() {
    if (arming || live) return;
    session.current?.stop();
    voice.current = [];
    clock.current = { beat: -song.beatsPerBar, phase: "count" };
    setDone(false);
    setMicNote(null);
    setArming(true);
    session.current = await startSession({
      song,
      tempo,
      melody,
      sim,
      clock: clock.current,
      voice: voice.current,
      onMicError: (message) => setMicNote(message),
      onDone: () => {
        setLive(false);
        setDone(true);
      },
    });
    setArming(false);
    setLive(true);
  }

  function stop() {
    session.current?.stop();
    session.current = null;
    clock.current.beat = 0;
    setLive(false);
  }

  const shownBpm = Math.round(song.bpm * tempo);

  return (
    <div className="practice">
      <header className="bar">
        <button className="text-btn" onClick={() => { stop(); onBack(); }}>
          목록
        </button>
        <h1>{song.title}</h1>
        <span className="bpm">{shownBpm}</span>
      </header>

      <Stage
        notes={song.notes}
        tonic={song.tonic}
        beatsPerBar={song.beatsPerBar}
        playing={live}
        selected={null}
        getBeat={getBeat}
        getVoice={getVoice}
      />

      {sim && <p className="sim-chip">시험 목소리 · 낮게, 맞음, 높게</p>}

      <footer className="dock">
        <p className="warn">
          {micNote && (
            <>
              {micNote}
              <br />
            </>
          )}
          <strong>이어폰을 써 주세요.</strong>
          스피커로 들으면 반주가 마이크로 새어 음정이 흔들립니다. 목소리는 이 기기를 벗어나지 않습니다.
        </p>
        <div className="tempo">
          <span>느리게</span>
          <input
            type="range"
            min={0.85}
            max={1.15}
            step={0.01}
            value={tempo}
            disabled={live || arming}
            aria-label="빠르기"
            onChange={(event) => setTempo(Number(event.target.value))}
          />
          <span>빠르게</span>
        </div>
        <div className="dock-actions">
          <button
            className={melody ? "toggle on" : "toggle"}
            aria-pressed={melody}
            disabled={live || arming}
            onClick={() => setMelody((value) => !value)}
          >
            멜로디 듣기
          </button>
          {live ? (
            <button className="primary" onClick={stop}>
              멈추기
            </button>
          ) : (
            <button className="primary" onClick={() => void start()} disabled={arming}>
              {arming ? "준비" : done ? "다시" : "시작"}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

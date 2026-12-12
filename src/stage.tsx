import { useEffect, useRef } from "react";
import { noteAt, songEnd, type Note } from "./melody";
import { tuningWord } from "./pitch";
import type { VoicePoint } from "./engine";

const SOLFEGE = ["도", "도#", "레", "레#", "미", "파", "파#", "솔", "솔#", "라", "라#", "시"];
const COUNT = ["", "하나", "둘", "셋", "넷", "다섯", "여섯"];

type Scale = {
  xOf: (beat: number) => number;
  yOf: (midi: number) => number;
  pxPerSemi: number;
  playheadX: number;
};

type Props = {
  notes: Note[];
  tonic: number;
  beatsPerBar: number;
  playing: boolean;
  editable?: boolean;
  selected: number | null;
  getBeat: () => number;
  getVoice: () => VoicePoint[];
  onSelect?: (index: number | null) => void;
  onMidi?: (index: number, midi: number) => void;
};

export function Stage({
  notes,
  tonic,
  beatsPerBar,
  playing,
  editable = false,
  selected,
  getBeat,
  getVoice,
  onSelect,
  onMidi,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef<Scale | null>(null);
  const dragRef = useRef<{ index: number; midi: number; y: number } | null>(null);
  const wordRef = useRef<"높여요" | "낮춰요" | "맞아요" | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let alive = true;

    const draw = () => {
    const parentW = canvas.parentElement?.clientWidth ?? canvas.clientWidth;
    const scoreBeats = Math.max(4, songEnd(notes) + 2.4);
    const editableW = Math.max(parentW, 96 + scoreBeats * 52);
    if (editable) canvas.style.width = `${editableW}px`;
    const cssW = editable ? editableW : canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW < 8 || cssH < 8) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const bw = Math.round(cssW * dpr);
      const bh = Math.round(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const beat = playing ? getBeat() : 0;
      if (!playing) wordRef.current = null;
      const scale = layout(notes, tonic, cssW, cssH, beat, editable);
      scaleRef.current = scale;
      paint(
        ctx,
        cssW,
        cssH,
        notes,
        tonic,
        beatsPerBar,
        beat,
        playing ? getVoice() : [],
        scale,
        editable,
        selected,
      );
      const caption = captionRef.current;
      const count = countRef.current;
      if (count) {
        const label = editable ? null : countText(beat, beatsPerBar);
        count.textContent = label ?? "";
        count.hidden = !label;
      }
      if (caption) {
        const hint =
          !playing || editable ? null : hintAt(notes, getVoice(), beat, scale, wordRef);
        if (!hint) caption.hidden = true;
        else {
          caption.hidden = false;
          caption.textContent = hint.word;
          caption.dataset.tune = hint.tune;
          caption.style.left = `${hint.x}px`;
          caption.style.top = `${hint.y}px`;
        }
      }
    };

    const loop = () => {
      if (!alive) return;
      draw();
      frame = requestAnimationFrame(loop);
    };

    draw();
    if (playing) frame = requestAnimationFrame(loop);
    const observer = new ResizeObserver(() => draw());
    observer.observe(canvas);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [notes, tonic, beatsPerBar, playing, editable, selected, getBeat, getVoice]);

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!editable || !onSelect || !onMidi) return;
    const scale = scaleRef.current;
    const canvas = canvasRef.current;
    if (!scale || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const index = hitNote(notes, scale, x, y);
    onSelect(index);
    if (index == null) return;
    dragRef.current = { index, midi: notes[index].midi, y };
    canvas.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    const scale = scaleRef.current;
    if (!drag || !scale || !onMidi) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const midi = clamp(Math.round(drag.midi - (y - drag.y) / scale.pxPerSemi), 48, 84);
    if (midi !== notes[drag.index]?.midi) onMidi(drag.index, midi);
  }

  function pointerUp() {
    dragRef.current = null;
  }

  return (
    <div className={editable ? "stage-scroll" : "stage-wrap"}>
      <canvas
        ref={canvasRef}
        className="stage"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
      />
      <div ref={countRef} className="count-in" hidden />
      <div ref={captionRef} className="gap-caption" hidden />
    </div>
  );
}

function layout(
  notes: Note[],
  tonic: number,
  width: number,
  height: number,
  beat: number,
  editable: boolean,
): Scale {
  let min = tonic + 60;
  let max = tonic + 60;
  if (notes.length) {
    min = Math.min(...notes.map((note) => note.midi));
    max = Math.max(...notes.map((note) => note.midi));
  }
  let lo = min - 2.4;
  let hi = max + 2.4;
  const top = 36;
  const bottom = height - 28;
  const usable = Math.max(80, bottom - top);
  // Keep half a semitone obvious, without stretching a wide song off the stage.
  const pxPerSemi = Math.min(64, usable / (hi - lo));
  const span = usable / pxPerSemi;
  const mid = (lo + hi) / 2;
  lo = mid - span / 2;
  hi = mid + span / 2;
  const yOf = (midi: number) => bottom - (midi - lo) * pxPerSemi;
  if (editable) {
    const beats = Math.max(4, songEnd(notes) + 2.4);
    const pxPerBeat = Math.max(36, (width - 88) / beats);
    return {
      xOf: (value) => 44 + value * pxPerBeat,
      yOf,
      pxPerSemi,
      playheadX: 44,
    };
  }
  const playheadX = Math.max(72, Math.min(width * 0.28, 220));
  const pxPerBeat = Math.max(46, Math.min(86, (width - playheadX) / 7.5));
  return {
    xOf: (value) => playheadX + (value - beat) * pxPerBeat,
    yOf,
    pxPerSemi,
    playheadX,
  };
}

function paint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  notes: Note[],
  tonic: number,
  beatsPerBar: number,
  beat: number,
  voice: VoicePoint[],
  scale: Scale,
  editable: boolean,
  selected: number | null,
) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#12161c");
  sky.addColorStop(1, "#0b0d10");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  let midiTop = 127;
  while (scale.yOf(midiTop) < 18) midiTop--;
  let midiBottom = 0;
  while (scale.yOf(midiBottom) > height - 8 && midiBottom < 127) midiBottom++;

  ctx.font = "11px 'IBM Plex Sans KR', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let lastLabelY = -99;
  for (let midi = Math.ceil(midiBottom); midi <= midiTop; midi++) {
    const y = scale.yOf(midi);
    if (y < 14 || y > height - 10) continue;
    const pc = ((midi % 12) + 12) % 12;
    const natural = ![1, 3, 6, 8, 10].includes(pc);
    const isTonic = pc === ((tonic % 12) + 12) % 12;
    if (!natural && !isTonic) continue;
    ctx.strokeStyle = isTonic ? "rgba(240, 193, 75, 0.28)" : "rgba(243, 236, 223, 0.06)";
    ctx.lineWidth = isTonic ? 1.25 : 1;
    ctx.beginPath();
    ctx.moveTo(editable ? 0 : 32, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    if ((natural || isTonic) && Math.abs(y - lastLabelY) >= 16) {
      ctx.fillStyle = isTonic ? "rgba(240, 193, 75, 0.8)" : "rgba(163, 152, 134, 0.72)";
      ctx.fillText(SOLFEGE[pc], 8, y);
      lastLabelY = y;
    }
  }

  if (!editable) {
    const left = beat - 8;
    const right = beat + 16;
    for (let bar = Math.floor(left / beatsPerBar); bar * beatsPerBar < right; bar++) {
      const x = scale.xOf(bar * beatsPerBar);
      if (x < 30 || x > width) continue;
      ctx.strokeStyle = "rgba(243, 236, 223, 0.05)";
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x, height - 12);
      ctx.stroke();
    }
  }

  ctx.save();
  if (!editable) {
    ctx.beginPath();
    ctx.rect(36, 0, width - 36, height);
    ctx.clip();
  }
  drawReference(ctx, notes, scale, editable ? -10 : beat - 8, editable ? 9999 : beat + 16);
  if (!editable) drawVoice(ctx, notes, voice, scale, beat);
  ctx.restore();

  for (const note of notes) {
    if (!note.lyric || !/[\uac00-\ud7af]/.test(note.lyric)) continue;
    const x = scale.xOf(note.startBeat);
    if (!editable && (x < 20 || x > width - 8)) continue;
    ctx.font = "12px 'IBM Plex Sans KR', sans-serif";
    ctx.fillStyle = "rgba(243, 236, 223, 0.45)";
    ctx.textAlign = "center";
    ctx.fillText(note.lyric, x + 8, scale.yOf(note.midi) + 16);
  }

  if (editable) {
    notes.forEach((note, index) => {
      const x1 = scale.xOf(note.startBeat);
      const x2 = scale.xOf(note.startBeat + note.durationBeats);
      const y = scale.yOf(note.midi);
      const on = index === selected;
      ctx.beginPath();
      ctx.fillStyle = on ? "#3ee0c5" : "#f0c14b";
      ctx.arc((x1 + x2) / 2, y, on ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    ctx.strokeStyle = "rgba(243, 236, 223, 0.88)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(scale.playheadX, 10);
    ctx.lineTo(scale.playheadX, height - 10);
    ctx.stroke();
    ctx.fillStyle = "#f3ecdf";
    ctx.beginPath();
    ctx.moveTo(scale.playheadX - 5, 10);
    ctx.lineTo(scale.playheadX + 5, 10);
    ctx.lineTo(scale.playheadX, 18);
    ctx.fill();
  }
}

function drawReference(
  ctx: CanvasRenderingContext2D,
  notes: Note[],
  scale: Scale,
  beat0: number,
  beat1: number,
) {
  ctx.save();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#f0c14b";
  ctx.shadowColor = "rgba(240, 193, 75, 0.55)";
  ctx.shadowBlur = 6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  let open = false;
  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const end = note.startBeat + note.durationBeats;
    if (end < beat0 || note.startBeat > beat1) continue;
    const x1 = scale.xOf(note.startBeat);
    const x2 = scale.xOf(end);
    const y = scale.yOf(note.midi);
    const prev = notes[i - 1];
    const gap = prev ? note.startBeat - (prev.startBeat + prev.durationBeats) : 99;
    if (!open || gap > 0.16) ctx.moveTo(x1, y);
    else ctx.lineTo(x1, y);
    ctx.lineTo(x2, y);
    open = true;
  }
  ctx.stroke();
  ctx.restore();
}

function drawVoice(
  ctx: CanvasRenderingContext2D,
  notes: Note[],
  voice: VoicePoint[],
  scale: Scale,
  beat: number,
) {
  const visible = voice.filter((point) => point.beat > beat - 10 && point.beat < beat + 0.4);
  if (visible.length < 2) return;
  const runs: VoicePoint[][] = [];
  let run: VoicePoint[] = [];
  for (const point of visible) {
    const prev = run[run.length - 1];
    if (prev && point.beat - prev.beat > 0.22) {
      if (run.length > 1) runs.push(run);
      run = [];
    }
    run.push(point);
  }
  if (run.length > 1) runs.push(run);

  const stroke = (points: VoicePoint[], color: string, width: number, blur: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = scale.xOf(point.beat);
      const y = scale.yOf(point.midi);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  };

  for (const points of runs) stroke(points, "#3ee0c5", 2.4, 5);

  for (const points of runs) {
    let locked: VoicePoint[] = [];
    const flush = () => {
      if (locked.length > 1) stroke(locked, "#fff6d2", 4.5, 16);
      locked = [];
    };
    for (const point of points) {
      const ref = noteAt(notes, point.beat);
      if (ref && Math.abs(point.midi - ref.midi) <= 0.3) locked.push(point);
      else flush();
    }
    flush();
  }
}

function hintAt(
  notes: Note[],
  voice: VoicePoint[],
  beat: number,
  scale: Scale,
  wordRef: { current: "높여요" | "낮춰요" | "맞아요" | null },
): { word: string; tune: string; x: number; y: number } | null {
  if (beat < 0) return null;
  const ref = noteAt(notes, beat);
  if (!ref) return null;
  const recent = [...voice].reverse().find((point) => beat - point.beat < 0.25 && beat - point.beat >= -0.05);
  if (!recent) return null;
  const cents = (recent.midi - ref.midi) * 100;
  const word = stableWord(cents, wordRef);
  const y = (scale.yOf(ref.midi) + scale.yOf(recent.midi)) / 2;
  return {
    word,
    tune: word === "맞아요" ? "lock" : cents > 0 ? "sharp" : "flat",
    x: scale.playheadX - 10,
    y,
  };
}

function stableWord(
  cents: number,
  wordRef: { current: "높여요" | "낮춰요" | "맞아요" | null },
): "높여요" | "낮춰요" | "맞아요" {
  const held = wordRef.current;
  let next: "높여요" | "낮춰요" | "맞아요";
  if (held === "맞아요") next = cents > 42 ? "낮춰요" : cents < -42 ? "높여요" : "맞아요";
  else if (held === "낮춰요") next = cents < 18 ? (cents < -30 ? "높여요" : "맞아요") : "낮춰요";
  else if (held === "높여요") next = cents > -18 ? (cents > 30 ? "낮춰요" : "맞아요") : "높여요";
  else next = tuningWord(cents);
  wordRef.current = next;
  return next;
}

function countText(beat: number, beatsPerBar: number): string | null {
  if (beat >= -0.04) return null;
  const left = Math.ceil(-beat - 1e-3);
  if (left < 1 || left > beatsPerBar) return null;
  return COUNT[left] ?? String(left);
}

function hitNote(notes: Note[], scale: Scale, x: number, y: number): number | null {
  let best: number | null = null;
  let bestDist = 26;
  notes.forEach((note, index) => {
    const x1 = scale.xOf(note.startBeat);
    const x2 = scale.xOf(note.startBeat + note.durationBeats);
    const ny = scale.yOf(note.midi);
    if (x < x1 - 10 || x > x2 + 10) return;
    const dist = Math.abs(y - ny);
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  });
  return best;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

import { detectPitch, hzToMidi, midiToHz } from "./pitch";
import { chordTones, harmonize, noteAt, songEnd, type Song } from "./melody";
import { simulatedMidi } from "./sim";

export type VoicePoint = { beat: number; midi: number };

export type Clock = {
  beat: number;
  phase: "count" | "play" | "done";
};

export type Session = {
  stop: () => void;
};

type StartOpts = {
  song: Song;
  tempo: number;
  melody: boolean;
  sim: boolean;
  clock: Clock;
  voice: VoicePoint[];
  onMicError: (message: string) => void;
  onDone: () => void;
};

/**
 * Accompaniment is scheduled on the Web Audio clock.
 * Pitch, if any, is measured in this browser and never uploaded.
 */
export async function startSession(opts: StartOpts): Promise<Session> {
  const ctx = new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();

  let stream: MediaStream | null = null;
  if (!opts.sim) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch {
      opts.onMicError("마이크를 열 수 없습니다. 원곡 선과 반주만 나갑니다.");
    }
  }

  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 8;
  comp.ratio.value = 2.2;
  comp.attack.value = 0.008;
  comp.release.value = 0.18;
  master.connect(comp);
  comp.connect(ctx.destination);

  const bps = (opts.song.bpm * opts.tempo) / 60;
  const countBeats = opts.song.beatsPerBar;
  const startAt = ctx.currentTime + countBeats / bps + 0.08;
  const endBeat = songEnd(opts.song.notes);

  for (let i = 0; i < countBeats; i++) {
    click(ctx, master, startAt - ((countBeats - i) / bps), i === 0);
  }

  for (const chord of harmonize(opts.song)) {
    const time = startAt + chord.startBeat / bps;
    const dur = Math.max(0.18, (chord.durationBeats / bps) * 0.96);
    playChord(ctx, master, time, dur, chord.root, chord.quality);
  }

  if (opts.melody) {
    for (const note of opts.song.notes) {
      playTone(
        ctx,
        master,
        startAt + note.startBeat / bps,
        Math.max(0.09, (note.durationBeats / bps) * 0.92),
        midiToHz(note.midi),
        0.045,
        "sine",
      );
    }
  }

  let detach = () => {};
  const smoother = new Smoother();
  if (stream) {
    try {
      detach = await listen(ctx, stream, (hz, time) => {
        const beat = (time - startAt) * bps;
        if (beat < 0) return;
        const midi = smoother.push(hz);
        if (midi != null) pushVoice(opts.voice, beat, midi);
      });
    } catch {
      opts.onMicError("마이크를 열 수 없습니다. 원곡 선과 반주만 나갑니다.");
    }
  }

  let raf = 0;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    detach();
    stream?.getTracks().forEach((track) => track.stop());
    void ctx.close();
  };

  const frame = () => {
    if (stopped) return;
    const beat = (ctx.currentTime - startAt) * bps;
    opts.clock.beat = beat;
    opts.clock.phase = beat < 0 ? "count" : "play";
    if (opts.sim && beat >= 0) {
      const ref = noteAt(opts.song.notes, beat);
      const midi = simulatedMidi(ref?.midi ?? null, beat, endBeat);
      if (midi != null) pushVoice(opts.voice, beat, midi);
    }
    if (beat > endBeat + opts.song.beatsPerBar * 0.35) {
      opts.clock.phase = "done";
      stop();
      opts.onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return { stop };
}

export async function previewMelody(song: Pick<Song, "notes" | "bpm">): Promise<() => void> {
  const ctx = new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();
  const master = ctx.createGain();
  master.gain.value = 0.2;
  master.connect(ctx.destination);
  const bps = song.bpm / 60;
  const startAt = ctx.currentTime + 0.05;
  for (const note of song.notes) {
    playTone(
      ctx,
      master,
      startAt + note.startBeat / bps,
      Math.max(0.08, (note.durationBeats / bps) * 0.9),
      midiToHz(note.midi),
      0.2,
      "triangle",
    );
  }
  const end = songEnd(song.notes) / bps + 0.4;
  const timer = window.setTimeout(() => void ctx.close(), end * 1000);
  return () => {
    window.clearTimeout(timer);
    void ctx.close();
  };
}

class Smoother {
  last: number | null = null;

  push(hz: number): number | null {
    if (hz <= 0) {
      this.last = null;
      return null;
    }
    const midi = hzToMidi(hz);
    if (this.last == null || Math.abs(midi - this.last) > 2.4) this.last = midi;
    else this.last = this.last + 0.42 * (midi - this.last);
    return this.last;
  }
}

function pushVoice(voice: VoicePoint[], beat: number, midi: number) {
  const last = voice[voice.length - 1];
  if (last && beat - last.beat < 0.035) return;
  voice.push({ beat, midi });
  if (voice.length > 5000) voice.splice(0, voice.length - 4000);
}

async function listen(
  ctx: AudioContext,
  stream: MediaStream,
  onHz: (hz: number, time: number) => void,
): Promise<() => void> {
  const source = ctx.createMediaStreamSource(stream);
  try {
    const code = workletSource(detectPitch);
    const url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(ctx, "pitch-processor");
    node.port.onmessage = (event: MessageEvent<{ hz: number; time: number }>) => {
      onHz(event.data.hz, event.data.time);
    };
    source.connect(node);
    return () => {
      node.port.onmessage = null;
      node.disconnect();
      source.disconnect();
    };
  } catch {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    const frame = new Float32Array(analyser.fftSize);
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(frame);
      onHz(detectPitch(frame, ctx.sampleRate), ctx.currentTime - frame.length / ctx.sampleRate);
    }, 40);
    return () => {
      window.clearInterval(timer);
      analyser.disconnect();
      source.disconnect();
    };
  }
}

function workletSource(fn: typeof detectPitch): string {
  return `${fn.toString()}
class PitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 2048;
    this.buf = new Float32Array(this.size);
    this.write = 0;
    this.filled = 0;
    this.hop = 1024;
    this.since = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.buf[this.write] = ch[i];
      this.write = (this.write + 1) % this.size;
      if (this.filled < this.size) this.filled++;
      this.since++;
      if (this.since >= this.hop && this.filled === this.size) {
        this.since = 0;
        const frame = new Float32Array(this.size);
        for (let j = 0; j < this.size; j++) {
          frame[j] = this.buf[(this.write + j) % this.size];
        }
        const hz = ${fn.name}(frame, sampleRate);
        this.port.postMessage({ hz: hz, time: currentTime - this.size / sampleRate });
      }
    }
    return true;
  }
}
registerProcessor("pitch-processor", PitchProcessor);
`;
}

function click(ctx: AudioContext, dest: AudioNode, time: number, downbeat: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(downbeat ? 740 : 480, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(downbeat ? 0.07 : 0.045, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.06);
}

function playChord(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  dur: number,
  root: number,
  quality: "maj" | "min",
) {
  const bass = nearest(root, 43);
  playTone(ctx, dest, time, Math.min(dur, 0.55), midiToHz(bass), 0.07, "triangle");
  const tones = chordTones(root, quality);
  for (const pc of tones) {
    playTone(ctx, dest, time, dur, midiToHz(nearest(pc, 60)), 0.028, "sine");
  }
}

function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  dur: number,
  freq: number,
  peak: number,
  type: OscillatorType,
) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = type;
  osc2.type = "sine";
  osc.frequency.setValueAtTime(freq, time);
  osc2.frequency.setValueAtTime(freq * 2.003, time);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(type === "sine" ? 2200 : 1400, time);
  filter.frequency.exponentialRampToValueAtTime(700, time + dur);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc2.start(time);
  osc.stop(time + dur + 0.02);
  osc2.stop(time + dur + 0.02);
}

function nearest(pc: number, around: number): number {
  let midi = around - (around % 12) + pc;
  if (midi < around - 6) midi += 12;
  if (midi > around + 6) midi -= 12;
  return midi;
}

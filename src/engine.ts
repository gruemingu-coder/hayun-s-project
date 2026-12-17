import { detectPitch, hzToMidi } from "./pitch";
import { noteAt, songEnd, type Song } from "./melody";
import { simulatedMidi } from "./sim";
import { renderSinging } from "./singing";
import { cancelEcho, estimateEcho } from "./echo";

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
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });
    } catch {
      opts.onMicError("마이크를 열 수 없습니다. 노래만 나갑니다.");
    }
  }

  const speaker = ctx.createGain();
  speaker.gain.value = 0.95;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 8;
  comp.ratio.value = 2;
  comp.attack.value = 0.01;
  comp.release.value = 0.2;
  speaker.connect(comp);
  comp.connect(ctx.destination);

  const bps = (opts.song.bpm * opts.tempo) / 60;
  const countBeats = opts.song.beatsPerBar;
  const endBeat = songEnd(opts.song.notes);
  const sung = renderSinging(opts.song.notes, opts.song.bpm * opts.tempo, ctx.sampleRate);
  const songBuffer = ctx.createBuffer(1, sung.length, ctx.sampleRate);
  songBuffer.getChannelData(0).set(sung);
  const player = ctx.createBufferSource();
  player.buffer = songBuffer;
  player.connect(speaker);

  const origin = { at: ctx.currentTime };
  let detach = () => {};
  const smoother = new Smoother();
  if (stream) {
    try {
      detach = await listen(ctx, stream, speaker, (hz, time) => {
        const beat = (time - origin.at) * bps;
        if (beat < 0) return;
        const midi = smoother.push(hz);
        if (midi != null) pushVoice(opts.voice, beat, midi);
      });
    } catch {
      opts.onMicError("마이크를 열 수 없습니다. 노래만 나갑니다.");
    }
  }

  origin.at = ctx.currentTime + countBeats / bps + 0.08;
  for (let i = 0; i < countBeats; i++) {
    const clickAt = origin.at - (countBeats - i) / bps;
    if (clickAt > ctx.currentTime) click(ctx, speaker, clickAt, i === 0);
  }
  const songAt = Math.max(origin.at, ctx.currentTime + 0.02);
  origin.at = songAt;
  player.start(songAt);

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
    const beat = (ctx.currentTime - origin.at) * bps;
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
  reference: AudioNode,
  onHz: (hz: number, time: number) => void,
): Promise<() => void> {
  const source = ctx.createMediaStreamSource(stream);
  const code = workletSource(detectPitch, estimateEcho, cancelEcho);
  const url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const node = new AudioWorkletNode(ctx, "pitch-processor", {
    numberOfInputs: 2,
    numberOfOutputs: 1,
    outputChannelCount: [1],
  });
  node.port.onmessage = (event: MessageEvent<{ hz: number; time: number }>) => {
    onHz(event.data.hz, event.data.time);
  };
  source.connect(node, 0, 0);
  reference.connect(node, 0, 1);
  return () => {
    node.port.onmessage = null;
    node.disconnect();
    source.disconnect();
    reference.disconnect(node);
  };
}

function workletSource(
  detect: typeof detectPitch,
  estimate: typeof estimateEcho,
  cancel: typeof cancelEcho,
): string {
  return `${detect.toString()}
${estimate.toString()}
${cancel.toString()}
class PitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 2048;
    this.maxLag = Math.floor(sampleRate * 0.16);
    this.mic = new Float32Array(this.size);
    this.ref = new Float32Array(this.size + this.maxLag);
    this.micWrite = 0;
    this.refWrite = 0;
    this.micFilled = 0;
    this.refFilled = 0;
    this.hop = 1024;
    this.since = 0;
    this.lag = 0;
    this.gain = 0;
    this.coherence = 0;
    this.searches = 0;
  }
  process(inputs) {
    try {
    const micIn = inputs[0] && inputs[0][0];
    const refIn = inputs[1] && inputs[1][0];
    const n = micIn ? micIn.length : 0;
    if (!n) return true;
    for (let i = 0; i < n; i++) {
      this.mic[this.micWrite] = micIn[i];
      this.micWrite = (this.micWrite + 1) % this.mic.length;
      if (this.micFilled < this.mic.length) this.micFilled++;
      this.ref[this.refWrite] = refIn ? refIn[i] : 0;
      this.refWrite = (this.refWrite + 1) % this.ref.length;
      if (this.refFilled < this.ref.length) this.refFilled++;
      this.since++;
      if (this.since < this.hop || this.micFilled < this.mic.length || this.refFilled < this.ref.length) continue;
      this.since = 0;
      const mic = chronological(this.mic, this.micWrite);
      const ref = chronological(this.ref, this.refWrite);
      this.searches++;
      if (this.searches % 3 === 1) {
        const found = ${estimate.name}(mic, ref, this.maxLag);
        this.lag = found.lag;
        this.gain = found.gain;
        this.coherence = found.coherence;
      }
      const cleaned = ${cancel.name}(mic, ref, this.lag, this.gain);
      let micEnergy = 0;
      let leftEnergy = 0;
      for (let k = 0; k < mic.length; k++) {
        micEnergy += mic[k] * mic[k];
        leftEnergy += cleaned[k] * cleaned[k];
      }
      let hz = ${detect.name}(cleaned, sampleRate);
      if (this.coherence > 0.62 && leftEnergy < micEnergy * 0.22) hz = 0;
      this.port.postMessage({ hz: hz, time: currentTime - this.size / sampleRate });
    }
    } catch (err) {
      this.port.postMessage({ hz: 0, time: currentTime });
    }
    return true;
  }
}
function chronological(ring, write) {
  const out = new Float32Array(ring.length);
  for (let j = 0; j < ring.length; j++) out[j] = ring[(write + j) % ring.length];
  return out;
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


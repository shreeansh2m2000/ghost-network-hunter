// Web Audio synthesis for verdict cues. No audio files: every sound is built from oscillators or noise.
import { cueFor, type Cue } from "../../domain/haunting/cues";
import type { Status } from "../../domain/types";
import { useHauntingPrefs } from "./prefs";

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor: typeof AudioContext | undefined =
      typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

function noiseBuffer(ac: AudioContext): AudioBuffer {
  if (noise) return noise;
  const len = Math.floor(ac.sampleRate * 2);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  // Deterministic LCG so the whisper always sounds the same.
  let seed = 22_695_477;
  for (let i = 0; i < len; i++) {
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  noise = buf;
  return buf;
}

function render(ac: AudioContext, cue: Cue) {
  const t0 = ac.currentTime + 0.02;
  const out = ac.createGain();
  out.gain.value = 1;
  out.connect(ac.destination);

  if (cue.kind === "tones") {
    for (const p of cue.partials) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = p.wave;
      osc.frequency.value = p.freq;
      const start = t0 + p.start;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(p.gain, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + p.decay);
      osc.connect(g).connect(out);
      osc.start(start);
      osc.stop(start + p.decay + 0.05);
    }
    return;
  }

  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = cue.filter;
  filter.Q.value = cue.q;
  const end = t0 + cue.attack + cue.release;
  filter.frequency.setValueAtTime(cue.fromHz, t0);
  filter.frequency.exponentialRampToValueAtTime(cue.toHz, end);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(cue.peak, t0 + cue.attack);
  g.gain.linearRampToValueAtTime(0.0001, end);
  src.connect(filter).connect(g).connect(out);
  src.start(t0);
  src.stop(end + 0.05);
}

/** Play the soft cue for a verdict, if sound is on. Never throws; silent where Web Audio is missing. */
export function playVerdict(status: Status, opts: { force?: boolean } = {}): void {
  if (!opts.force && !useHauntingPrefs.getState().soundEnabled) return;
  const cue = cueFor(status);
  if (!cue) return;
  const ac = audio();
  if (!ac) return;
  try {
    if (ac.state === "suspended") void ac.resume().catch(() => undefined);
    render(ac, cue);
  } catch {
    // Audio is a nicety. A failure here must never break logging a call.
  }
}

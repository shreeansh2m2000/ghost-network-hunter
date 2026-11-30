// Sound cues as plain data. The Web Audio layer (src/features/haunting/sound.ts) only interprets these.
import type { Status } from "../types";

/** One sine/triangle partial with an exponential decay. Times in seconds, gain is linear (0–1). */
export type Tone = { freq: number; gain: number; start: number; decay: number; wave: "sine" | "triangle" };

export type Cue =
  | { kind: "tones"; partials: readonly Tone[] }
  /** Filtered white noise that swells and fades: a whisper or a breath. */
  | { kind: "noise"; filter: "bandpass" | "lowpass"; fromHz: number; toHz: number; q: number; peak: number; attack: number; release: number };

/** Cues stay quiet: nothing louder than this, nothing longer than MAX_CUE_S. */
export const MAX_CUE_GAIN = 0.15;
export const MAX_CUE_S = 2;

export const VERDICT_CUES: Record<Status, Cue | null> = {
  // A low, warm chime: the candle is lit.
  alive: {
    kind: "tones",
    partials: [
      { freq: 261.63, gain: 0.08, start: 0, decay: 1.4, wave: "sine" },
      { freq: 523.25, gain: 0.03, start: 0, decay: 1.0, wave: "sine" },
      { freq: 392.0, gain: 0.04, start: 0.12, decay: 1.2, wave: "sine" },
    ],
  },
  // An airy whisper swell: the listing gave up the ghost.
  ghost: { kind: "noise", filter: "bandpass", fromHz: 700, toHz: 2200, q: 0.9, peak: 0.09, attack: 0.45, release: 0.75 },
  // A low breath of mist: real, but out of reach.
  phantom: { kind: "noise", filter: "lowpass", fromHz: 900, toHz: 350, q: 0.7, peak: 0.08, attack: 0.35, release: 0.8 },
  // Two notes a semitone apart: something is not what it claimed.
  imposter: {
    kind: "tones",
    partials: [
      { freq: 329.63, gain: 0.06, start: 0, decay: 0.5, wave: "triangle" },
      { freq: 311.13, gain: 0.06, start: 0.22, decay: 0.7, wave: "triangle" },
    ],
  },
  haunting: null,
  uncalled: null,
};

export function cueFor(status: Status): Cue | null {
  return VERDICT_CUES[status] ?? null;
}

/** Total length of a cue in seconds. */
export function cueLength(cue: Cue): number {
  if (cue.kind === "noise") return cue.attack + cue.release;
  return cue.partials.reduce((m, p) => Math.max(m, p.start + p.decay), 0);
}

/** Loudest instantaneous gain the cue could reach (partials summed, worst case). */
export function cuePeak(cue: Cue): number {
  if (cue.kind === "noise") return cue.peak;
  return cue.partials.reduce((s, p) => s + p.gain, 0);
}

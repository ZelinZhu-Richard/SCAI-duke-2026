// Sound: one central table derived from SHOTS + scene cue constants (sound-design §4.1/§4.5/§4.6).
// Every file is CC0 from Freesound (public/audio/*/audio-manifest.json, FREESOUND-CREDITS.md).
// Picks were made from metadata + ffmpeg measurements, not by ear.
import React from 'react';
import { Audio, Sequence, interpolate, staticFile } from 'remotion';
import { SHOTS, TOTAL } from './timeline';
import { S6_KEYS, S6_INTENT_AT } from './scenes/S6Retype';
import { S7_CUES } from './scenes/S7Scan';
import { S8_CUES } from './scenes/S8Crane';
import { S2_CUES } from './scenes/S2Misroute';

// Output AAC priming offset for this pipeline (Remotion 4.0.484, AAC 48 kHz mp4): measured after render, see SPEC.md.
export const OUTPUT_AUDIO_OFFSET_F = 1.28;
// Energy-peak lag of each source (manifest analysis.energy_peak_seconds × 30).
const PEAK_F: Record<string, number> = {
  'fs-478191.mp3': 0.75, // Beep_Error_1
  'fs-528561.mp3': 0.15, // Soft UI Button Click
  'fs-766640.mp3': 4.35, // Keyboard_Tactile_9
  'fs-378085.mp3': 3.15, // mechanical key hard
  'fs-701104.mp3': 15.15, // Whoosh stereo light
  'fs-859482.mp3': 68.55, // Cinematic Riser #3 subtle
  'fs-757581.mp3': 66.45, // Riser Hit 103 (hit inside)
  'fs-844398.mp3': 19.95, // Mysterious Sparkle Flourish
  'fs-879797.mp3': 6.15, // Shine Chime
  'fs-859535.mp3': 0, // scanner: starts with the line, not peak-aligned
};
const sfxFrom = (targetPeakF: number, src: string) =>
  Math.max(0, Math.round(targetPeakF - (PEAK_F[src] ?? 0) - OUTPUT_AUDIO_OFFSET_F));

export type Cue = { id: string; from: number; src: string; volume: number; durationInFrames?: number; playbackRate?: number };
const cue = (id: string, peakAt: number, src: string, volume: number, extra: Partial<Cue> = {}): Cue => ({
  id, from: sfxFrom(peakAt, src), src, volume, ...extra,
});

// deterministic ±12% level jitter so the keyboard never sounds like a machine gun
const jitter = (i: number) => 0.88 + 0.24 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;

export const SFX: Cue[] = [
  // S1: the bank's "Sorry, I didn't catch that." (second one a step quieter)
  cue('s1-nocatch-1', SHOTS.call.from + 68, 'fs-478191.mp3', 0.34),
  cue('s1-nocatch-2', SHOTS.call.from + 182, 'fs-478191.mp3', 0.26),
  // S2: the machine picks the wrong chip
  cue('s2-pick', SHOTS.misroute.from + S2_CUES.pick, 'fs-528561.mp3', 0.9),
  // S3 → S4: subtle riser peaking on the night → day flash
  cue('seam-riser', SHOTS.why.from, 'fs-859482.mp3', 0.3),
  // S5: the five streams merge into one badge (ripple at t = 0.72)
  cue('s5-merge', SHOTS.converge.from + Math.round(0.72 * 167), 'fs-879797.mp3', 0.32),
  // S6: keystrokes (alternating samples), lower-pitched backspaces, then the misroute beep
  ...S6_KEYS.map((k, i) =>
    k.kind === 'del'
      ? cue(`s6-del-${i}`, SHOTS.retype.from + k.f, 'fs-378085.mp3', 0.27 * jitter(i), { playbackRate: 0.82 })
      : i % 2 === 0
        ? cue(`s6-key-${i}`, SHOTS.retype.from + k.f, 'fs-766640.mp3', 1.0 * jitter(i))
        : cue(`s6-key-${i}`, SHOTS.retype.from + k.f, 'fs-378085.mp3', 0.32 * jitter(i)),
  ),
  cue('s6-misroute', SHOTS.retype.from + S6_INTENT_AT, 'fs-478191.mp3', 0.22),
  // S7: scanner sweep + one lock click per flagged miss (stepped down)
  { id: 's7-scan', from: SHOTS.scan.from + S7_CUES.scan0, src: 'fs-859535.mp3', volume: 0.85, durationInFrames: 78 },
  ...S7_CUES.fires.map((f, i) => cue(`s7-lock-${i}`, SHOTS.scan.from + f, 'fs-528561.mp3', [0.85, 0.72, 0.62, 0.55][i] ?? 0.5)),
  // S8: crane whoosh on the fast segment, a click when the caveat gets bracketed
  cue('s8-crane', SHOTS.crane.from + S8_CUES.peakVel, 'fs-701104.mp3', 0.42),
  cue('s8-caveat', SHOTS.crane.from + S8_CUES.flip, 'fs-528561.mp3', 0.8),
  // S10: riser → impact → sparkle when the wordmark finishes drawing (START 16 + DUR 52).
  // fs-757581's energy plateau spans its frames 59–67; aligning 66 lets the swell crest into the finished mark.
  cue('s10-riser-hit', SHOTS.wordmark.from + 68, 'fs-757581.mp3', 0.3),
  cue('s10-sparkle', SHOTS.wordmark.from + 70, 'fs-844398.mp3', 0.9),
];

export const BGM_SRC = 'audio/bgm/fs-703138.mp3';

export const SoundTrack: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <>
    {bgm && (
      <Audio
        src={staticFile(BGM_SRC)}
        volume={(f) => 0.85 * interpolate(f, [0, 45, TOTAL - 50, TOTAL - 4], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
      />
    )}
    {SFX.map((c) => (
      <Sequence key={c.id} from={c.from} durationInFrames={c.durationInFrames} name={`sfx-${c.id}`}>
        <Audio src={staticFile(`audio/sfx/${c.src}`)} volume={c.volume} playbackRate={c.playbackRate} />
      </Sequence>
    ))}
  </>
);

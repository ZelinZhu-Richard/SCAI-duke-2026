// Workbench manifest (video-shotcraft references/workbench.md §2–3). Every table is imported from the timeline/audio
// modules: nothing here is a second copy. Rhythm-critical constants (easing, timings, camera paths) stay fixed in scenes.
import { createElement, type FC } from 'react';
import { CAPTIONS, FLASH_SEAMS, SHOT_LIST, SHOTS, TOTAL } from './timeline';
import { SFX, BGM_SRC } from './audio';
import { Main } from './Main';
import { StoryCaption } from './theme';
import { FlashCut } from './lib/FlashCut';
import { TitleCard, S4_SPEC, S9_SPEC, type TitleSpec } from './scenes/TitleCard';

type Field = Record<string, unknown> & { type: string; key: string; label: string; default: unknown };
const text = (key: string, label: string, def: string): Field => ({ type: 'text', key, label, default: def });

type TitleProps = Partial<TitleSpec> & { size?: number };
export const TitleUnit: FC<TitleProps> = ({ size = 132, ...spec }) =>
  createElement(TitleCard, { spec: { ...S4_SPEC, ...spec } as TitleSpec, size });
TitleUnit.displayName = 'TitleCard';

type CaptionProps = { text?: string; duration?: number; tone?: 'dark' | 'light'; bottom?: number; size?: number };
export const CaptionUnit: FC<CaptionProps> = ({ text = '', duration = 60, tone = 'light', bottom = 76, size = 56 }) =>
  createElement(StoryCaption, { text, duration, tone, bottom, size });
CaptionUnit.displayName = 'StoryCaption';

export const FlashUnit: FC<{ duration?: number }> = ({ duration = 10 }) => createElement(FlashCut, { duration });
FlashUnit.displayName = 'FlashCut';

const titleSchema = (d: TitleSpec): Field[] => [
  text('kicker', 'Kicker', d.kicker),
  text('lineA', 'Line 1', d.lineA),
  text('lineB', 'Line 2 (*word* = amber)', d.lineB),
  text('sub', 'Sub line', d.sub ?? ''),
  text('folio', 'Folio (top right)', d.folio ?? ''),
  { type: 'slider', key: 'size', label: 'Headline size', default: 132, min: 80, max: 180, step: 2, unit: 'px' },
];

const LABELS: Record<string, string> = {
  call: 'S1 Mom calls the bank (waveform)',
  misroute: 'S2 Wrong intent picked',
  week: 'S3 Pull back: a week of calls',
  why: 'S4 Title: why we built this',
  converge: 'S5 Five accents converge',
  retype: 'S6 What Whisper heard (retype)',
  scan: 'S7 Scanline over the explorer',
  crane: 'S8 Crane off the India row',
  who: 'S9 Title: who it fails',
  wordmark: 'S10 equalvoice wordmark',
};

export const WORKBENCH = {
  name: 'EqualVoice promo',
  fps: 30, width: 1920, height: 1080,
  total: TOTAL,
  background: '#09121f',
  shots: SHOT_LIST.map((s) => {
    const base = { id: s.id, label: LABELS[s.id] ?? s.id, from: SHOTS[s.id].from, duration: s.dur };
    if (s.id === 'why') return { ...base, component: TitleUnit, props: { ...S4_SPEC }, schema: titleSchema(S4_SPEC), cardId: 'title-card', cardName: 'Title card' };
    if (s.id === 'who') return { ...base, component: TitleUnit, props: { ...S9_SPEC }, schema: titleSchema(S9_SPEC), cardId: 'title-card', cardName: 'Title card' };
    return { ...base, component: s.component };
  }),
  transitions: FLASH_SEAMS.map((id) => ({
    id: `flash-${id}`, label: `Flash into ${id}`, from: SHOTS[id].from - 5, duration: 10,
    component: FlashUnit, props: { duration: 10 }, durationProp: 'duration', cardId: 'flash', cardName: 'Flash cut',
  })),
  captions: CAPTIONS.map((c, i) => ({
    id: `caption-${i}`, label: typeof c.text === 'string' ? c.text : `caption ${i}`,
    from: SHOTS[c.shot].from + c.offset, duration: c.dur,
    component: CaptionUnit, props: { text: c.text as string, tone: c.tone },
    schema: [
      { type: 'textarea', key: 'text', label: 'Caption', default: '' },
      { type: 'select', key: 'tone', label: 'Tone', default: 'light', options: ['light', 'dark'] },
      { type: 'slider', key: 'size', label: 'Size', default: 56, min: 40, max: 80, step: 1, unit: 'px' },
      { type: 'slider', key: 'bottom', label: 'Bottom', default: 76, min: 20, max: 400, step: 2, unit: 'px' },
    ],
    durationProp: 'duration', cardId: 'caption', cardName: 'Story caption',
  })),
  overlays: [],
  // playbackRate (backspace pitch-down) is a render-only detail; the workbench plays these at 1×.
  sfx: SFX.map((s) => ({ from: s.from, duration: s.durationInFrames ?? 90, src: `audio/sfx/${s.src}`, volume: s.volume })),
  bgm: [{ from: 0, duration: TOTAL, src: BGM_SRC, volume: 0.85 }],
  order: ['captions', 'transitions', 'overlays'] as const,
  original: Main as FC<Record<string, unknown>>,
};

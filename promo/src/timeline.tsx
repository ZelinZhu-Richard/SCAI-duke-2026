// EqualVoice promo — timeline. SHOT_LIST is the single source of truth; captions, transitions and SFX derive from it.
import React from 'react';
import { S1Call, S1_DURATION } from './scenes/S1Call';
import { S2Misroute, S2_DURATION } from './scenes/S2Misroute';
import { S3PullBack, S3_DURATION } from './scenes/S3PullBack';
import { S4Why, S4_DURATION, S9Who, S9_DURATION } from './scenes/TitleCard';
import { S5Converge, S5_DURATION } from './scenes/S5Converge';
import { S6Retype, S6_DURATION } from './scenes/S6Retype';
import { S7Scan, S7_DURATION } from './scenes/S7Scan';
import { S8Crane, S8_DURATION } from './scenes/S8Crane';
import { S10Wordmark, S10_DURATION } from './scenes/S10Wordmark';

type Shot = { id: string; dur: number; component: React.FC };
export const SHOT_LIST: Shot[] = [
  { id: 'call', dur: S1_DURATION, component: S1Call },
  { id: 'misroute', dur: S2_DURATION, component: S2Misroute },
  { id: 'week', dur: S3_DURATION, component: S3PullBack },
  { id: 'why', dur: S4_DURATION, component: S4Why },
  { id: 'converge', dur: S5_DURATION, component: S5Converge },
  { id: 'retype', dur: S6_DURATION, component: S6Retype },
  { id: 'scan', dur: S7_DURATION, component: S7Scan },
  { id: 'crane', dur: S8_DURATION, component: S8Crane },
  { id: 'who', dur: S9_DURATION, component: S9Who },
  { id: 'wordmark', dur: S10_DURATION, component: S10Wordmark },
];

// from = running sum (no overlap; seams handled by per-scene fades / FlashCut).
export const SHOTS = (() => {
  let from = 0;
  const out: Record<string, { from: number; dur: number; component: React.FC }> = {};
  for (const s of SHOT_LIST) {
    out[s.id] = { from, dur: s.dur, component: s.component };
    from += s.dur;
  }
  return out;
})();
export const TOTAL = SHOT_LIST.reduce((a, s) => a + s.dur, 0);

export type CaptionCue = { shot: string; offset: number; dur: number; text: React.ReactNode; tone: 'dark' | 'light'; scrim?: boolean };
export const CAPTIONS: CaptionCue[] = [
  { shot: 'call', offset: 18, dur: 214, text: 'My mom, calling her bank.', tone: 'dark' },
  { shot: 'misroute', offset: 62, dur: 98, text: 'Then it sends her somewhere she never asked to go.', tone: 'dark' },
  { shot: 'week', offset: 14, dur: 86, text: 'Three years ago, my family moved from China.', tone: 'dark' },
  { shot: 'week', offset: 104, dur: 80, text: 'Every week, I end up taking the phone from her.', tone: 'dark' },
  { shot: 'retype', offset: 120, dur: 82, text: 'One misheard phrase, and the call goes nowhere.', tone: 'light' },
  { shot: 'scan', offset: 24, dur: 124, text: 'Every clip, aligned word by word. Every miss, on the record.', tone: 'light' },
  { shot: 'crane', offset: 34, dur: 70, text: "India's error rate looks 2.4× the US's.", tone: 'light', scrim: true },
  { shot: 'crane', offset: 108, dur: 70, text: 'The intervals overlap. A signal worth investigating.', tone: 'light', scrim: true },
];

/** Hard-cut seams that get a bright-field flash (night → day handoff). */
export const FLASH_SEAMS = ['why'];


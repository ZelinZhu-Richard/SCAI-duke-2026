// S6 · What Whisper heard — adapted from typewriter-moves · A error-retype
// (demos/typography/typewriter-moves/TypewriterErrorRetype.tsx).
// Kept (card "命门"): frame-exact substring typing, three speeds (type 2f/char → hesitation with two 4f blinks →
// delete 1.5f/char → retype 1.5f/char with no hesitation), caret solid while typing/deleting, blinks when unsure,
// two 5f blinks after completion then removed (not opacity 0); fixed-width per-char slots (mono, 0.6em),
// left edge anchored; marker highlight under the final phrase; ≥50f true stillness at the end.
// Adapted: the "retype" is the machine rewriting what she said. Text is a REAL row of results/intents.csv
// (india_008.mp3): reference "the cottage burned down" → Whisper tiny "The coffee's burnt out." (shown in the
// tokenised lower case used by the web explorer), true intent report_outage → predicted unknown.
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { Backdrop, EASE, FONT, ramp } from '../fixtures/Polish';
import { C } from '../theme';

export const S6_DURATION = 205;

const TEXT1 = 'the cottage burned down';
const KEEP = 4; // "the "
const DEL = TEXT1.length - KEEP;
const TEXT2 = 'coffee’s burnt out';

const T1 = 2;
const PAUSE_START = T1 + (TEXT1.length - 1) * 2; // 46
const DS = PAUSE_START + 16; // 62
const RS = DS + Math.ceil(DEL * 1.5) + 4; // 95
const TYPE2_END = RS + (TEXT2.length - 1) * 1.5;
const CURSOR_OFF = Math.ceil(TYPE2_END) + 20;

const SIZE = 100;
const CHAR_W = 60;
const LEFT = (1920 - TEXT1.length * CHAR_W) / 2;
const HL_START = Math.ceil(TYPE2_END) + 1;
const HL_DUR = 14;
const HL_FROM = KEEP;
const HL_LEN = TEXT2.length;
const INTENT_AT = HL_START + 12;

const cursorOn = (f: number): boolean => {
  if (f >= CURSOR_OFF) return false;
  if (f >= TYPE2_END) return Math.floor((f - TYPE2_END) / 5) % 2 === 0;
  if (f >= DS) return true;
  if (f >= PAUSE_START) return Math.floor((f - PAUSE_START) / 4) % 2 === 0;
  return true;
};

export const S6Retype: React.FC = () => {
  const f = useCurrentFrame();
  const n1 = f < T1 ? 0 : Math.min(TEXT1.length, Math.floor((f - T1) / 2) + 1);
  const removed = f < DS ? 0 : Math.min(DEL, Math.floor((f - DS) / 1.5) + 1);
  const n2 = f < RS ? 0 : Math.min(TEXT2.length, Math.floor((f - RS) / 1.5) + 1);
  const shown = TEXT1.slice(0, Math.max(KEEP, n1 - removed)).slice(0, n1) + TEXT2.slice(0, n2);
  const chars = shown.split('');
  const hl = ramp(f, HL_START, HL_DUR, EASE.snappy);
  const heard = f >= DS; // label flips from what she said to what the machine heard
  const flip = ramp(f, DS, 8, EASE.out);
  const intentT = ramp(f, INTENT_AT, 16, EASE.out);
  const routeT = ramp(f, INTENT_AT + 10, 16, EASE.out);

  return (
    <div style={{ width: 1920, height: 1080, position: 'relative', overflow: 'hidden' }}>
      <Backdrop tone="light" light={{ x: 0.42, y: 0.3 }} accent={C.amber}
        style={{ background: 'linear-gradient(180deg, #f7f8fa 0%, #f1f3f6 55%, #e8ecf1 100%)' }} />

      {/* source tag */}
      <div style={{
        position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center',
        fontFamily: FONT.mono, fontSize: 32, fontWeight: 500, letterSpacing: '0.04em', color: C.muted, opacity: ramp(f, 0, 10, EASE.out),
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, background: C.amber }} />
          REAL OUTPUT · WHISPER TINY · COMMON VOICE CLIP india_008
        </span>
      </div>

      {hl > 0 && (
        <div style={{
          position: 'absolute', left: LEFT + HL_FROM * CHAR_W - 10, top: 540 + SIZE * 0.06,
          width: (HL_LEN * CHAR_W + 20) * hl, height: SIZE * 0.36, borderRadius: 6,
          background: 'linear-gradient(90deg, rgba(194,106,39,0.28) 0%, rgba(194,106,39,0.20) 100%)',
        }} />
      )}

      {/* line label: SAID → WHISPER HEARD */}
      <div style={{
        position: 'absolute', left: LEFT + 6, top: 540 - SIZE * 0.55 - 74, display: 'flex', alignItems: 'center', gap: 16,
        fontFamily: FONT.sans, fontSize: 40, fontWeight: 600, color: C.muted, opacity: ramp(f, 0, 10, EASE.out),
      }}>
        <span style={{ width: 12, height: 12, borderRadius: 6, background: C.group.India }} />
        {heard ? (
          <span style={{ opacity: flip, color: C.amber }}>What Whisper heard</span>
        ) : (
          <span>What the speaker said</span>
        )}
      </div>

      <div style={{ position: 'absolute', left: LEFT, top: 540 - (SIZE * 1.1) / 2, display: 'flex', alignItems: 'center', height: SIZE * 1.1 }}>
        {chars.map((c, i) => (
          <span key={i} style={{
            display: 'inline-block', width: CHAR_W, textAlign: 'center', fontFamily: FONT.mono, fontSize: SIZE, fontWeight: 600,
            color: C.ink, lineHeight: 1.1,
          }}>{c === ' ' ? ' ' : c}</span>
        ))}
        {cursorOn(f) && (
          <span style={{ display: 'inline-block', width: 6, height: SIZE * 0.98, marginLeft: 4, borderRadius: 3, background: C.amber, boxShadow: '0 0 12px rgba(194,106,39,0.35)' }} />
        )}
      </div>

      {/* downstream: the intent the caller had vs where the system routed it */}
      <div style={{
        position: 'absolute', left: LEFT + 6, top: 540 + 110, display: 'flex', alignItems: 'center', gap: 22,
        fontFamily: FONT.mono, fontSize: 44, fontWeight: 500, color: C.ink,
      }}>
        <span style={{ opacity: intentT, transform: `translateY(${((1 - intentT) * 14).toFixed(2)}px)`, display: 'inline-flex', gap: 18 }}>
          <span style={{ color: C.muted }}>intent</span>report_outage
        </span>
        <span style={{ opacity: routeT, transform: `translateY(${((1 - routeT) * 14).toFixed(2)}px)`, display: 'inline-flex', gap: 18 }}>
          <span style={{ color: C.muted }}>→ routed to</span>
          <span style={{ color: C.amber, fontWeight: 600, background: C.amberWash, padding: '0 14px', borderRadius: 8 }}>unknown</span>
        </span>
      </div>
    </div>
  );
};

/** Keystroke frames (scene-local) for the sound table: types, deletes, retypes, then the intent line. */
export const S6_KEYS: { f: number; kind: 'type' | 'del' }[] = [
  ...Array.from({ length: TEXT1.length }, (_, i) => ({ f: T1 + 2 * i, kind: 'type' as const })),
  ...Array.from({ length: DEL }, (_, j) => ({ f: DS + Math.ceil(1.5 * j), kind: 'del' as const })),
  ...Array.from({ length: TEXT2.length }, (_, k) => ({ f: RS + Math.ceil(1.5 * k), kind: 'type' as const })),
];
export const S6_INTENT_AT = INTENT_AT + 10; // "routed to unknown" lands

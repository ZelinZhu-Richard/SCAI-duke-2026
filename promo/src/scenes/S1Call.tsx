// S1 · The call — adapted from voice-waveform-live (demos/interaction/voice-waveform-live/VoiceWaveformLive.tsx).
// Kept from the card: 64 bars, 1.6 f/sample right→left scroll, trapezoid talk envelope × syllable value-noise
// × sin^0.8 centre weight × per-bar jitter, silence clamped to a 6px dotted line, words rising on their syllable
// onset (8f blur→sharp), fresh word in accent then settling to ink, blinking caret in pauses.
// Adapted: night look + dark glass capsule (card note), two utterances separated by the assistant's reply
// instead of submit-to-bubble; the speaker is Mom, the listener is a (fictional) bank's automated line.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { EASE, FONT, mix, ramp } from '../fixtures/Polish';
import { Stage, alpha } from '../fixtures/Look';
import { NIGHT as L } from '../theme';

export const S1_DURATION = 240;

const mulberry32 = (a: number) => () => {
  let t = (a += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const noiseAt = (x: number) => {
  const i = Math.floor(x);
  const fr = x - i;
  const a = mulberry32(i * 7919 + 13)();
  const b = mulberry32((i + 1) * 7919 + 13)();
  const s = fr * fr * (3 - 2 * fr);
  return a + (b - a) * s;
};

// Two utterances: a first try, then a slower, more careful second try.
const SAY: [number, number][] = [[14, 58], [112, 172]];
const envelope = (t: number) => {
  const seg = (a: number, b: number, rise = 5, fall = 7) =>
    interpolate(t, [a, a + rise, b - fall, b], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const talk = Math.max(...SAY.map(([a, b]) => seg(a, b)));
  const syllable = 0.55 + 0.45 * noiseAt(t / 4.5 + 200);
  return talk * syllable;
};

const N_BARS = 64;
const SCROLL = 1.6;
const MAX_H = 150;

type W = { w: string; at: number };
const UTTER: W[][] = [
  [{ w: 'I', at: 16 }, { w: 'want', at: 20 }, { w: 'to', at: 26 }, { w: 'pay', at: 30 }, { w: 'my', at: 38 }, { w: 'bill.', at: 44 }],
  [{ w: 'I…', at: 114 }, { w: 'want', at: 126 }, { w: 'to', at: 133 }, { w: 'pay…', at: 138 }, { w: 'my', at: 154 }, { w: 'bill.', at: 160 }],
];
const REPLY = [
  { at: 68, text: 'Sorry, I didn’t catch that.' },
  { at: 182, text: 'Sorry, I didn’t catch that.' },
];
const SWAP = 104; // first exchange clears before the second try

const CAP = { w: 1240, h: 180, cy: 730 };
const TEXT_CY = 250;

export const S1Call: React.FC = () => {
  const f = useCurrentFrame();
  const inT = ramp(f, 0, 14, EASE.snappy);
  const labelT = ramp(f, 6, 12, EASE.out);

  const bars = Array.from({ length: N_BARS }, (_, i) => {
    const sampleT = f - (N_BARS - 1 - i) * SCROLL;
    const env = sampleT < 0 ? 0 : envelope(sampleT);
    const center = Math.pow(Math.sin((i / (N_BARS - 1)) * Math.PI), 0.8);
    const jitter = 0.35 + 0.65 * noiseAt(sampleT * 1.7 + i * 0.13);
    return Math.max(6, env * center * jitter * MAX_H);
  });
  const nowEnv = envelope(f);
  const level = bars.slice(-12).reduce((a, b) => a + b, 0) / 12 / MAX_H;

  // call clock: this call has already been going a while
  const secs = 252 + Math.floor(f / 30);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const attempt = f >= SAY[1][0] ? 2 : 1;

  const ui = f < SWAP ? 0 : 1;
  const words = UTTER[ui];
  const clearOut = ui === 0 ? ramp(f, SWAP - 10, 10, EASE.exit) : 0;
  const lastAt = words.filter((w) => f >= w.at).pop()?.at ?? -99;
  const talking = nowEnv > 0.05;
  const caretOn = f > 12 && (talking || Math.floor((f - lastAt) / 8) % 2 === 0) && !(f >= REPLY[ui].at);

  const word = (w: W, k: number) => {
    const p = ramp(f, w.at, 8, EASE.snappy);
    const fresh = 1 - ramp(f, w.at + 3, 6, EASE.linear);
    return (
      <span key={k} style={{
        display: 'inline-block', marginRight: '0.24em', opacity: p, color: mixColor(L.ink, L.accent, fresh),
        filter: p < 1 ? `blur(${((1 - p) * 10).toFixed(2)}px)` : undefined,
        transform: `translateY(${((1 - p) * 0.22).toFixed(3)}em)`,
      }}>
        {w.w}
        {caretOn && w.at === lastAt && (
          <span style={{ display: 'inline-block', width: 6, height: '0.8em', verticalAlign: '-0.08em', marginLeft: '0.06em', marginRight: '-0.12em', borderRadius: 3, background: L.accent }} />
        )}
      </span>
    );
  };

  const reply = REPLY[ui];
  const rT = ramp(f, reply.at, 12, EASE.snappy);
  const speakerIsMom = f < REPLY[0].at || (f >= SAY[1][0] - 4 && f < REPLY[1].at);

  return (
    <AbsoluteFill style={{ background: L.bg[1], overflow: 'hidden', fontFamily: FONT.sans }}>
      <Stage look={L} keyLight={{ x: 0.26, y: 0.02 }} fill={{ x: 0.82, y: 0.92 }} breathe={0.4}>
        <div style={{
          position: 'absolute', left: 960 - 820, top: CAP.cy - 40, width: 1640, height: 420,
          background: `radial-gradient(ellipse 50% 46% at 50% 40%, ${alpha(L.light, 0.06 + 0.2 * level)} 0%, ${alpha(L.light, 0)} 70%)`,
          opacity: inT,
        }} />
      </Stage>

      {/* call header */}
      <div style={{
        position: 'absolute', left: 120, right: 120, top: 84, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        fontFamily: FONT.mono, fontSize: 32, color: L.ink2, letterSpacing: '0.04em', opacity: labelT,
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ width: 14, height: 14, borderRadius: 7, background: '#4ade80', boxShadow: `0 0 0 6px ${alpha('#4ade80', 0.15)}` }} />
          NORTHGATE BANK · AUTOMATED ASSISTANT
        </span>
        <span>ATTEMPT <b style={{ color: L.ink }}>{attempt}</b> · {clock}</span>
      </div>

      {/* live words */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: TEXT_CY, height: 0, display: 'flex', justifyContent: 'center' }}>
        <div style={{
          transform: `translateY(-50%) translateY(${(-24 * clearOut).toFixed(2)}px)`, opacity: 1 - clearOut,
          fontSize: 104, fontWeight: 700, letterSpacing: '-0.035em', lineHeight: 1.08, whiteSpace: 'nowrap',
        }}>
          {words.map(word)}
        </div>
      </div>

      {/* the assistant's reply */}
      <div style={{
        position: "absolute", left: 0, right: 0, top: 418, display: "flex", justifyContent: "center",
        opacity: rT * (1 - clearOut), transform: `translateY(${((1 - rT) * 18).toFixed(2)}px)`,
        filter: rT < 1 ? `blur(${((1 - rT) * 8).toFixed(2)}px)` : undefined,
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 22, padding: '20px 36px', borderRadius: 999,
          background: alpha('#ffffff', 0.06), boxShadow: `inset 0 0 0 1.5px ${alpha(L.accent, 0.55)}`,
          fontFamily: FONT.mono, fontSize: 46, fontWeight: 500, color: L.accent, letterSpacing: '-0.01em',
        }}>
          <svg width={40} height={40} viewBox="0 0 24 24" fill="none">
            <rect x={4} y={7} width={16} height={12} rx={4} stroke={L.accent} strokeWidth={1.8} />
            <circle cx={9.5} cy={13} r={1.4} fill={L.accent} /><circle cx={14.5} cy={13} r={1.4} fill={L.accent} />
            <path d="M12 7V4" stroke={L.accent} strokeWidth={1.8} strokeLinecap="round" />
          </svg>
          {reply.text}
        </div>
      </div>

      {/* speaker label */}
      <div style={{
        position: 'absolute', left: 960 - CAP.w / 2 + 24, top: CAP.cy - CAP.h / 2 - 62, display: 'flex', alignItems: 'center', gap: 14,
        fontSize: 32, fontWeight: 600, color: L.ink2, opacity: labelT,
      }}>
        <span style={{ width: 14, height: 14, borderRadius: 7, background: L.accent, boxShadow: `0 0 0 ${(4 + 6 * nowEnv).toFixed(1)}px ${alpha(L.accent, 0.2)}` }} />
        {speakerIsMom ? 'Mom is speaking' : 'Assistant'}
      </div>

      {/* capsule (dark glass, 1.5px gradient rim) */}
      <div style={{
        position: 'absolute', left: 960 - CAP.w / 2, top: CAP.cy - CAP.h / 2, width: CAP.w, height: CAP.h, borderRadius: CAP.h / 2,
        opacity: inT, transform: `scale(${mix(1.04, 1, inT).toFixed(4)})`,
        filter: inT < 1 ? `blur(${((1 - inT) * 6).toFixed(2)}px)` : undefined,
        background: 'linear-gradient(180deg, rgba(36,56,84,0.72) 0%, rgba(20,34,54,0.78) 100%)',
        boxShadow: `inset 0 1.5px 0 ${alpha('#ffffff', 0.16)}, inset 0 0 0 1.5px ${alpha('#c8d7ea', 0.12)}, 0 40px 80px -30px ${alpha('#000', 0.7)}`,
        display: 'flex', alignItems: 'center', padding: '0 34px', gap: 30, boxSizing: 'border-box',
      }}>
        <div style={{ position: 'relative', width: 112, height: 112, flex: 'none' }}>
          {[0, 1].map((k) => (
            <div key={k} style={{
              position: 'absolute', inset: -(8 + (14 + k * 14) * nowEnv), borderRadius: '50%',
              background: alpha(L.accent, (0.16 - k * 0.07) * Math.min(1, nowEnv * 1.6)),
            }} />
          ))}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%', background: 'linear-gradient(160deg, #e8955a, #b85e22)',
            boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.35), 0 8px 20px -8px ${alpha('#b85e22', 0.6)}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width={52} height={52} viewBox="0 0 24 24" fill="none">
              <rect x={8.5} y={3} width={7} height={12} rx={3.5} fill="#fff8f0" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" stroke="#fff8f0" strokeWidth={1.9} strokeLinecap="round" />
              <path d="M12 18v3M9 21h6" stroke="#fff8f0" strokeWidth={1.9} strokeLinecap="round" />
            </svg>
          </div>
        </div>
        <div style={{
          flex: 1, height: 160, display: 'flex', alignItems: 'center', gap: 5, overflow: 'hidden',
          WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 14%, #000 100%)',
          maskImage: 'linear-gradient(90deg, transparent 0%, #000 14%, #000 100%)',
        }}>
          {bars.map((h, i) => {
            const k = Math.min(1, h / MAX_H);
            const age = i / (N_BARS - 1);
            const quiet = h <= 7;
            return (
              <div key={i} style={{
                flex: 1, height: h, borderRadius: 99,
                background: quiet
                  ? alpha(L.ink3, 0.6)
                  : `linear-gradient(180deg, ${alpha('#f0b07e', 0.55 + 0.45 * age)} 0%, ${alpha(L.accent, 0.65 + 0.35 * age)} 50%, ${alpha('#f0b07e', 0.55 + 0.45 * age)} 100%)`,
                boxShadow: !quiet && i === N_BARS - 1 ? `0 0 14px ${alpha(L.accent, 0.5 * k)}` : undefined,
              }} />
            );
          })}
        </div>
        <div style={{ fontSize: 32, fontWeight: 600, color: L.ink2, fontVariantNumeric: 'tabular-nums', width: 92, textAlign: 'right', flex: 'none' }}>{clock}</div>
      </div>
    </AbsoluteFill>
  );
};

function mixColor(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}

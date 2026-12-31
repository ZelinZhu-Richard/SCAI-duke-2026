// S2 · Misrouted — adapted from chip-grid-single-select-blackout
// (demos/interaction/chip-grid-single-select-blackout/ChipGridSingleSelectBlackout.tsx).
// Kept (card "命门"): 3+2 centred chips with fixed widths, 8f+3f staggered snappy rise, FS=56 one-frame grey press,
// 57–62f LINEAR inversion, sin pulse 0.04 over 9f, others to 18% with transform locked to 'none', collapse at 101f
// (18f smooth) up + 0.88 + back to centre line, settle sequence old value → strike → new value → pill.
// Adapted: night look, inversion goes glass → warm white; no cursor — the machine makes the choice;
// the chips are EqualVoice's real intent classes; the "price" settle becomes the routing result.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { EASE, FONT, mix, ramp } from '../fixtures/Polish';
import { Stage, TextReveal, alpha, type } from '../fixtures/Look';
import { NIGHT as L } from '../theme';

export const S2_DURATION = 165;

const LIGHT = '#f7f8fa';
const NAMES = ['Pay a bill', 'Reset password', 'Report an outage', 'Account info', 'Speak to an agent'];
const WIDTHS = [290, 370, 410, 330, 426];
const TI = 2; // what the machine picked
const CHIP_H = 96;
const GAP = 22;
const ROW_Y = [452, 570];
const FS = 56;
const COLLAPSE = 101;
const COLLAPSE_DUR = 18;
const TARGET_Y = 330;
const TARGET_S = 0.88;

const chipPos = (i: number) => {
  const row = i < 3 ? 0 : 1;
  const ids = row === 0 ? [0, 1, 2] : [3, 4];
  const total = ids.reduce((a, k) => a + WIDTHS[k], 0) + GAP * (ids.length - 1);
  let x = (1920 - total) / 2;
  for (const k of ids) {
    if (k === i) break;
    x += WIDTHS[k] + GAP;
  }
  return { x, y: ROW_Y[row] };
};

const lin = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));
const outQuad = (t: number) => 1 - (1 - t) * (1 - t);
const h2r = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const mixC = (p: number, a: string, b: string) => {
  const A = h2r(a), B = h2r(b), q = Math.max(0, Math.min(1, p));
  return `rgb(${A.map((v, k) => Math.round(v + (B[k] - v) * q)).join(',')})`;
};

export const S2Misroute: React.FC = () => {
  const frame = useCurrentFrame();

  const flash = frame === FS ? 1 : 0;
  const bk = lin(frame, FS + 1, FS + 6);
  const pr = lin(frame, FS + 1, FS + 10);
  const pulse = 1 + Math.sin(pr * Math.PI) * 0.04 * (pr > 0 ? 1 : 0);
  const fade = outQuad(lin(frame, FS + 1, FS + 10));
  const gone = outQuad(lin(frame, COLLAPSE, COLLAPSE + 9));
  const lift = ramp(frame, COLLAPSE, COLLAPSE_DUR, EASE.smooth);

  const p0 = chipPos(TI);
  const c0x = p0.x + WIDTHS[TI] / 2, c0y = p0.y + CHIP_H / 2;
  const dx = (960 - c0x) * lift, dy = (TARGET_Y - c0y) * lift;
  const cam = 1 + 0.015 * ramp(frame, 20, 60, EASE.smooth) - 0.015 * ramp(frame, COLLAPSE, 30, EASE.smooth);
  const titleOut = ramp(frame, COLLAPSE - 4, 16, EASE.exit);

  // "matching…" status while the machine decides (replaces the demo's cursor)
  const matchT = ramp(frame, 24, 8, EASE.out) * (1 - ramp(frame, FS, 6, EASE.out));
  const dots = '.'.repeat(1 + (Math.floor(frame / 6) % 3));

  const oldIn = ramp(frame, 108, 14, EASE.snappy);
  const strike = ramp(frame, 118, 8, EASE.swift);
  const pillIn = ramp(frame, 128, 14, EASE.overshoot);

  return (
    <AbsoluteFill style={{ background: L.bg[1], overflow: 'hidden', fontFamily: FONT.sans }}>
      <Stage look={L} keyLight={{ x: 0.5, y: 0.1 }} fill={{ x: 0.85, y: 0.95 }} />

      <AbsoluteFill style={{ transform: `scale(${cam.toFixed(4)})`, transformOrigin: '50% 50%' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 168, textAlign: 'center', opacity: 1 - titleOut, transform: `translateY(${(-30 * titleOut).toFixed(2)}px)` }}>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, opacity: ramp(frame, 0, 10, EASE.out) }}>
            <span style={{ ...type(30, 500, { mono: true }), color: L.ink2, letterSpacing: `${(0.04 + 0.2 * (1 - ramp(frame, 0, 18, EASE.snappy))).toFixed(3)}em` }}>
              NORTHGATE BANK · ASSISTANT
            </span>
          </div>
          <div style={{ marginTop: 22 }}>
            <TextReveal text="Let me find the right department." by="word" variant="rise" start={3} each={16} gap={2.5}
              style={{ ...type(84, 700), color: L.ink }} />
          </div>
        </div>

        {NAMES.map((n, i) => {
          const { x, y } = chipPos(i);
          const inP = ramp(frame, 8 + i * 3, 16, EASE.snappy);
          const sel = i === TI;
          if (!sel) {
            const op = inP * mix(1, 0.18, fade) * (1 - gone);
            return (
              <div key={i} style={{
                position: 'absolute', left: x, top: y + (1 - inP) * 30, width: WIDTHS[i], height: CHIP_H, boxSizing: 'border-box',
                borderRadius: CHIP_H / 2, background: 'linear-gradient(180deg, rgba(40,62,92,0.75), rgba(24,40,62,0.8))',
                boxShadow: `inset 0 1.5px 0 ${alpha('#ffffff', 0.12)}, inset 0 0 0 1.5px ${alpha('#c8d7ea', 0.14)}, 0 18px 36px -18px ${alpha('#000', 0.7)}`,
                display: 'grid', placeItems: 'center', opacity: op, transform: 'none',
                ...type(36, 560), color: L.ink,
              }}>{n}</div>
            );
          }
          return (
            <div key={i} style={{
              position: 'absolute', left: x, top: y + (1 - inP) * 30, width: WIDTHS[i], height: CHIP_H, opacity: inP,
              transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${(pulse * mix(1, TARGET_S, lift)).toFixed(4)})`,
            }}>
              <div style={{
                position: 'absolute', left: -120, right: -120, top: CHIP_H * 0.35, height: CHIP_H * 1.3,
                background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${alpha(L.accent, 0.3 * bk * (1 - 0.5 * lift))} 0%, transparent 70%)`,
                filter: 'blur(6px)',
              }} />
              <div style={{
                position: 'absolute', inset: 0, boxSizing: 'border-box', borderRadius: CHIP_H / 2, overflow: 'hidden',
                background: bk > 0
                  ? `linear-gradient(180deg, ${mixC(bk, '#283e5c', '#ffffff')}, ${mixC(bk, '#18283e', '#e9edf2')})`
                  : 'linear-gradient(180deg, rgba(40,62,92,0.75), rgba(24,40,62,0.8))',
                boxShadow: `inset 0 1.5px 0 ${alpha('#ffffff', 0.12 + 0.6 * bk)}, inset 0 0 0 1.5px ${alpha('#c8d7ea', 0.14 * (1 - bk))}, 0 ${(18 + 20 * lift).toFixed(1)}px ${(36 + 30 * lift).toFixed(1)}px -18px ${alpha('#000', 0.7)}`,
                display: 'grid', placeItems: 'center', ...type(36, 600), color: mixC(bk, LIGHT, '#142438'),
              }}>
                <div style={{ position: 'absolute', inset: 0, background: 'rgba(120,128,146,0.5)', opacity: flash }} />
                <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14 }}>
                  <svg width={30} height={30} viewBox="0 0 18 18" style={{ marginLeft: -12 * bk, width: 30 * bk, opacity: bk }}>
                    <path d="M3.5 9.5 L7.3 13 L14.5 5" stroke="#142438" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {n}
                </span>
              </div>
            </div>
          );
        })}

        {/* machine "thinking" line (no human cursor: the system decides) */}
        <div style={{
          position: 'absolute', left: 0, right: 0, top: 720, textAlign: 'center', opacity: matchT,
          ...type(32, 500, { mono: true }), color: L.ink2,
        }}>matching intent{dots}</div>

        {/* settle: what she asked for, struck → where she is sent → the wait */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 470, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 44 }}>
          <div style={{ height: 82, overflow: 'hidden', opacity: frame >= 108 ? 1 : 0 }}>
            <div style={{ position: 'relative', transform: `translateY(${((1 - oldIn) * 110).toFixed(1)}%)`, ...type(60, 500), color: mixC(strike, '#a9b6c8', '#66778d') }}>
              Pay a bill
              <div style={{
                position: 'absolute', left: -4, top: '54%', height: 4, borderRadius: 2, background: L.accent,
                width: `calc(${(strike * 100).toFixed(1)}% + ${(8 * strike).toFixed(1)}px)`,
              }} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <TextReveal text="Outage support" by="char" variant="rise" start={116} each={14} gap={0.8}
              style={{ ...type(120, 750), letterSpacing: '-0.045em', color: L.ink }} />
          </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 650, display: 'flex', justifyContent: 'center' }}>
          <div style={{
            padding: '14px 30px', borderRadius: 99, background: L.accent, color: L.onAccent, ...type(34, 650),
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.3), 0 10px 26px -10px ${alpha(L.accent, 0.8)}`,
            opacity: Math.min(1, pillIn * 1.5), transform: `translateY(${((1 - pillIn) * 16).toFixed(2)}px) scale(${(0.8 + 0.2 * pillIn).toFixed(3)})`,
          }}>Transferring · estimated wait 14 min</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const S2_CUES = { pick: FS }; // the selection flash, when the wrong chip is visibly picked

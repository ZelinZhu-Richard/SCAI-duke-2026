// S10 — letterspace-materialize: the "equalvoice" wordmark draws itself over a dawn lake.
// Adapted from src/ref/LetterspaceMaterialize.tsx. Kept 命门: every glyph starts and finishes on the same frame
// (pathLength-normalised, no stagger), START 16 / DUR 52 on bezier(0.5,0,0.3,1), wide tracking, thin single-line
// geometric lowercase skeletons, pre-finish glow build then settle, background-only 2–3.5% parallax push, mark itself
// never moves. Re-skinned: the night look warms into dawn (story: night → morning); added q / u / l skeletons.
// After the mark: the five equal bars of the EqualVoice logo, the tagline, and the credit line; hold ≥ 45f.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { bezier, ramp, EASE, Grain, Vignette } from '../fixtures/Polish';
import { C, FONT } from '../theme';
import { alpha } from '../fixtures/Look';

const GLYPHS: Record<string, { w: number; d: string }> = {
  e: { w: 46, d: 'M 4.5 40.5 L 41.5 40.5 A 18.5 18.5 0 1 0 37.2 52.4' },
  q: { w: 46, d: 'M 41.5 40.5 A 18.5 18.5 0 0 0 4.5 40.5 A 18.5 18.5 0 0 0 41.5 40.5 M 41.5 22 L 41.5 76' },
  u: { w: 41, d: 'M 5 22 L 5 43 C 5 53, 11 59, 20.5 59 C 30 59, 36 53, 36 43 M 36 22 L 36 59' },
  a: { w: 46, d: 'M 41.5 40.5 A 18.5 18.5 0 0 0 4.5 40.5 A 18.5 18.5 0 0 0 41.5 40.5 M 41.5 22 L 41.5 59' },
  l: { w: 14, d: 'M 7 5 L 7 59' },
  v: { w: 42, d: 'M 4 22 L 21 59 L 38 22' },
  o: { w: 46, d: 'M 23 22 A 18.5 18.5 0 0 0 23 59 A 18.5 18.5 0 0 0 23 22' },
  i: { w: 14, d: 'M 7 22 L 7 59 M 7 9.5 L 7 10' },
  c: { w: 42, d: 'M 37.2 28.6 A 18.5 18.5 0 1 0 37.2 52.4' },
};

const WORD = 'equalvoice';
const GLYPH_SCALE = 1.6;
const GLYPH_H = 64 * GLYPH_SCALE;
const TRACK = 34;
const START = 16;
const DUR = 52;
export const S10_DURATION = 165; // strokes 16–68 · bars 60–84 · tagline 70–90 · credit 84–100 · repo 92–108 · hold ≥ 45f · fade 12f

const HORIZON = 700;
const MARK_Y = 372;
const strokeEase = bezier(0.5, 0, 0.3, 1);

const ridge = (seed: number, base: number, amp: number) => {
  const pts: string[] = [];
  for (let x = -60; x <= 1980; x += 20) {
    const y = base - amp * (0.55 * Math.sin(x / 233 + seed) + 0.3 * Math.sin(x / 97 + seed * 2.1) + 0.15 * Math.sin(x / 41 + seed * 3.7) + 0.6);
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M -60 ${HORIZON + 2} L ${pts.join(' L ')} L 1980 ${HORIZON + 2} Z`;
};
const FAR_RIDGE = ridge(1.3, HORIZON, 64);
const NEAR_RIDGE = ridge(4.1, HORIZON + 2, 30);

const GLINTS = Array.from({ length: 22 }, (_, i) => {
  const s = Math.sin(i * 91.7) * 43758.5453;
  const r = s - Math.floor(s);
  const s2 = Math.sin(i * 47.3 + 5) * 24634.6345;
  const r2 = s2 - Math.floor(s2);
  const depth = (i + 0.5) / 22;
  return { y: HORIZON + 8 + depth * depth * 360, x: 960 + (r - 0.5) * (500 + depth * 1100), w: 40 + r2 * 120 + depth * 160, a: 0.05 + (1 - depth) * 0.12, ph: r * 6.28 };
});

const INK = '#f7f8fa';

const Word: React.FC<{ e: number; glowAmt: number }> = ({ e, glowAmt }) => (
  <div style={{ display: 'flex', gap: TRACK, alignItems: 'center' }}>
    {WORD.split('').map((ch, li) => {
      const g = GLYPHS[ch];
      return (
        <svg key={li} width={g.w * GLYPH_SCALE} height={GLYPH_H} viewBox={`0 0 ${g.w} 64`} style={{ overflow: 'visible', display: 'block' }}>
          {e > 0 && (
            <path
              d={g.d} fill="none" stroke={INK} strokeWidth={6 / GLYPH_SCALE} strokeLinecap="round" strokeLinejoin="round"
              pathLength={1} strokeDasharray={1} strokeDashoffset={1 - e}
              style={{ filter: `drop-shadow(0 0 ${(5 + glowAmt * 10) / GLYPH_SCALE}px rgba(255,226,200,${0.3 + glowAmt * 0.38}))` }}
            />
          )}
        </svg>
      );
    })}
  </div>
);

const BARS = ['US', 'Canadian', 'African', 'England', 'India'];

export const S10Wordmark: React.FC = () => {
  const frame = useCurrentFrame();
  const e = ramp(frame, START, DUR, strokeEase);
  const rise = ramp(frame, START + DUR * 0.7, DUR * 0.3, EASE.swift);
  const fall = 1 - ramp(frame, START + DUR, 14, EASE.out);
  const glowAmt = e >= 1 ? fall : rise;

  const push = ramp(frame, 0, S10_DURATION, EASE.smooth);
  const sFar = 1 + 0.02 * push;
  const sNear = 1 + 0.035 * push;
  const dawn = 0.8 + 0.2 * ramp(frame, START + DUR * 0.5, DUR, EASE.out);

  const bars = ramp(frame, 60, 24, EASE.out);
  const tag = ramp(frame, 70, 20, EASE.out);
  const credit = ramp(frame, 84, 16, EASE.out);
  const fadeIn = ramp(frame, 0, 10, EASE.out) * (1 - ramp(frame, S10_DURATION - 12, 12, EASE.smooth));
  const repo = ramp(frame, 92, 16, EASE.out);

  return (
    <AbsoluteFill style={{ background: '#0f1c2e', overflow: 'hidden', opacity: fadeIn }}>
      <AbsoluteFill style={{ transform: `scale(${sFar})`, transformOrigin: `50% ${HORIZON}px` }}>
        <AbsoluteFill style={{
          background: `linear-gradient(180deg, #0f1c2e 0%, #1b2d48 26%, #3a3f5c 44%, #7a5a5e 56%, #c9845a ${((HORIZON - 16) / 1080) * 100}%, #24283a ${(HORIZON / 1080) * 100}%, #0b111c 100%)`,
        }} />
        <div style={{
          position: 'absolute', left: -480, right: -480, top: HORIZON - 280, height: 560, opacity: dawn,
          background: 'radial-gradient(ellipse 50% 50% at 52% 50%, rgba(255,186,120,0.46) 0%, rgba(226,138,86,0.22) 35%, rgba(150,100,110,0.06) 65%, rgba(0,0,0,0) 80%)',
        }} />
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <linearGradient id="s10-far" x1="0" y1={HORIZON - 120} x2="0" y2={HORIZON} gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#6a5560" />
              <stop offset="1" stopColor="#453c4e" />
            </linearGradient>
          </defs>
          <path d={FAR_RIDGE} fill="url(#s10-far)" opacity={0.75} style={{ filter: 'blur(1.2px)' }} />
        </svg>
      </AbsoluteFill>

      <AbsoluteFill style={{ transform: `scale(${sNear})`, transformOrigin: `50% ${HORIZON}px` }}>
        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          <path d={NEAR_RIDGE} fill="#2a2734" />
        </svg>
        <div style={{
          position: 'absolute', left: 0, right: 0, top: HORIZON, bottom: 0,
          background: 'radial-gradient(ellipse 46% 40% at 52% 0%, rgba(240,160,110,0.24) 0%, rgba(160,110,110,0.08) 50%, rgba(0,0,0,0) 80%), linear-gradient(180deg, #2b2a38 0%, #181a26 30%, #0b0f18 100%)',
        }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: HORIZON - 1, height: 2, background: 'linear-gradient(90deg, rgba(255,210,170,0) 8%, rgba(255,210,170,0.4) 52%, rgba(255,210,170,0) 92%)' }} />
        {GLINTS.map((g, i) => (
          <div key={i} style={{
            position: 'absolute', top: g.y, height: 1.5, borderRadius: 1, width: g.w,
            left: g.x - g.w / 2 + Math.sin(frame / 38 + g.ph) * 14,
            background: `linear-gradient(90deg, rgba(255,220,190,0), rgba(255,220,190,${(g.a * (0.75 + 0.25 * Math.sin(frame / 23 + g.ph))).toFixed(3)}), rgba(255,220,190,0))`,
          }} />
        ))}
      </AbsoluteFill>

      {/* five equal bars: the logo, and the promise (every accent at the same height) */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: MARK_Y - GLYPH_H / 2 - 120, height: 64, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 12 }}>
        {BARS.map((g) => (
          <div key={g} style={{ width: 14, height: 64 * bars, borderRadius: 7, background: C.group[g], opacity: bars, boxShadow: `0 0 18px ${alpha(C.group[g], 0.45)}` }} />
        ))}
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, top: MARK_Y - GLYPH_H / 2, height: GLYPH_H, display: 'flex', justifyContent: 'center' }}>
        <Word e={e} glowAmt={glowAmt} />
      </div>

      <div style={{
        position: 'absolute', left: 0, right: 0, top: MARK_Y + GLYPH_H / 2 + 58, textAlign: 'center',
        fontFamily: FONT.sans, fontSize: 60, fontWeight: 600, letterSpacing: '-0.02em', color: INK,
        opacity: tag, transform: `translateY(${((1 - tag) * 12).toFixed(2)}px)`, filter: tag < 1 ? `blur(${((1 - tag) * 6).toFixed(2)}px)` : undefined,
        textShadow: `0 2px 24px ${alpha('#05080f', 0.6)}`,
      }}>
        Because everyone deserves to be heard.
      </div>
      <div style={{
        position: 'absolute', left: 0, right: 0, top: MARK_Y + GLYPH_H / 2 + 150, textAlign: 'center',
        fontFamily: FONT.mono, fontSize: 32, fontWeight: 500, letterSpacing: '0.08em', color: alpha('#ffe9d6', 0.86), opacity: credit,
      }}>
        OPEN SOURCE · SCAI DUKE 2026
      </div>
      <div style={{
        position: 'absolute', left: 0, right: 0, top: MARK_Y + GLYPH_H / 2 + 206, textAlign: 'center',
        fontFamily: FONT.mono, fontSize: 32, fontWeight: 500, letterSpacing: '0.02em', color: alpha('#ffe9d6', 0.7), opacity: repo,
      }}>
        github.com/ZelinZhu-Richard/SCAI-duke-2026
      </div>

      <Vignette strength={0.42} inner={0.5} color="#05080f" cy={0.5} />
      <Grain opacity={0.07} blend="soft-light" />
    </AbsoluteFill>
  );
};

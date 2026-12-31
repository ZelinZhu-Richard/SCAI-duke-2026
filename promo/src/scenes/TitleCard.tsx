// Title cards (S4, S9) — adapted from blur-slide (demos/typography/blur-slide/BlurSlide.tsx).
// Kept (card "命门"): y / blur / opacity on ONE progress p with EASE.out per word; H1 line A words every 4f × 22f,
// line B after a 6f breath, hero word 30f window with tracking on the same p; dy 64 / blur 18 for H1,
// dy 26 / blur 9 for the sub with a denser stagger that overlaps the headline (one sentence, not two beats);
// slow push 1→1.03 smooth; rules drawn top (snappy 24f) and bottom (72f).
// Adapted: EqualVoice day look (web scorecard tokens), Inter 800 headline instead of serif, accent = product amber,
// background folio = the faint EqualVoice five-bar mark.
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { Stage, alpha } from '../fixtures/Look';
import { EASE, FONT, ramp } from '../fixtures/Polish';
import { C, DAY as L } from '../theme';

const LEFT = 168;
type Word = { text: string; start: number; dur: number; style?: React.CSSProperties; track?: [number, number] };

const Words: React.FC<{ words: Word[]; dy: number; blur: number; gap: string; style: React.CSSProperties }> = ({ words, dy, blur, gap, style }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap, whiteSpace: 'nowrap', ...style }}>
      {words.map((w, i) => {
        const p = ramp(frame, w.start, w.dur, EASE.out);
        return (
          <span key={i} style={{
            display: 'inline-block', opacity: p, transform: `translateY(${((1 - p) * dy).toFixed(2)}px)`,
            filter: p >= 0.999 ? undefined : `blur(${((1 - p) * blur).toFixed(2)}px)`,
            letterSpacing: w.track ? `${(w.track[0] + (w.track[1] - w.track[0]) * p).toFixed(4)}em` : undefined,
            ...w.style,
          }}>{w.text}</span>
        );
      })}
    </div>
  );
};

export type TitleSpec = {
  kicker: string;
  lineA: string;
  lineB: string; // a word wrapped in *stars* becomes the accented hero word (last to land)
  sub?: string;
  folio: string; // tiny header right side
};

const lineBWords = (s: string, start: number): Word[] => {
  const parts = s.split(' ');
  let t = start;
  return parts.map((text, i) => {
    const hero = text.startsWith('*');
    const clean = text.replace(/\*/g, '');
    const w: Word = hero
      ? { text: clean, start: t + 4, dur: 30, track: [0.03, -0.035], style: { color: C.amber } }
      : { text: clean, start: t, dur: 22 };
    t += i === 0 ? 4 : 4;
    return w;
  });
};

export const TitleCard: React.FC<{ spec: TitleSpec; size?: number }> = ({ spec, size = 132 }) => {
  const frame = useCurrentFrame();
  const push = 1 + 0.03 * ramp(frame, 0, 119, EASE.smooth);
  const rule = ramp(frame, 0, 24, EASE.snappy);
  const kick = ramp(frame, 4, 18, EASE.out);
  const folio = ramp(frame, 0, 48, EASE.out);
  const foot = ramp(frame, 72, 26, EASE.snappy);

  const A: Word[] = spec.lineA.split(' ').map((text, i) => ({ text, start: 10 + i * 4, dur: 22 }));
  const bStart = 10 + spec.lineA.split(' ').length * 4 + 6;
  const B = lineBWords(spec.lineB, bStart);
  const subWords = spec.sub ? spec.sub.split(' ') : [];
  const subGap = subWords.length > 8 ? 2.2 : 2.4;
  const subStart = bStart + 8;
  const H2: Word[] = subWords.map((text, i) => ({ text, start: subStart + i * subGap, dur: 20 }));

  const headline: React.CSSProperties = {
    fontFamily: FONT.sans, fontSize: size, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.045em', color: L.ink,
  };
  const lineH = size * 1.12;
  return (
    <Stage look={L} keyLight={{ x: 0.3, y: 0.18 }} fill={null} breathe={0.6} grain={0.05} vignette={0.1}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 40% 50% at 96% 100%, ${alpha(C.amber, 0.07)}, ${alpha(C.amber, 0)} 70%)` }} />

      {/* folio: the faint five-bar EqualVoice mark, drifting slower than the text (parallax) */}
      <svg viewBox="0 0 30 24" width={720} height={576} style={{
        position: 'absolute', right: 80, top: 230, opacity: 0.06 * folio,
        filter: folio >= 0.999 ? undefined : `blur(${((1 - folio) * 24).toFixed(2)}px)`,
        transform: `translateX(${(-24 * ramp(frame, 0, 119, EASE.smooth)).toFixed(2)}px)`,
      }}>
        {[0, 6.5, 13, 19.5, 26].map((x, i) => <rect key={i} x={x} y={5} width={4} height={14} rx={2} fill={L.ink} />)}
      </svg>

      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 92, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: FONT.sans, fontSize: 30, fontWeight: 600, letterSpacing: '0.16em', color: L.ink2, opacity: 0.4 + 0.6 * rule }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 12, letterSpacing: '-0.01em', fontWeight: 800, color: L.ink }}>
          <svg viewBox="0 0 30 24" width={30} height={24}>
            {Object.entries(C.group).map(([g, col], i) => <rect key={g} x={i * 6.5} y={5} width={4} height={14} rx={2} fill={col} />)}
          </svg>
          EqualVoice
        </span>
        <span style={{ color: L.ink3 }}>{spec.folio}</span>
      </div>
      <div style={{ position: 'absolute', left: LEFT, top: 140, width: 1920 - LEFT * 2, height: 1.5, background: alpha(L.ink, 0.2), transform: `scaleX(${rule.toFixed(4)})`, transformOrigin: '0 50%' }} />
      <div style={{ position: 'absolute', left: LEFT, top: 972, width: 1920 - LEFT * 2, height: 1.5, background: alpha(L.ink, 0.16), transform: `scaleX(${foot.toFixed(4)})`, transformOrigin: '100% 50%' }} />

      <div style={{ position: 'absolute', inset: 0, transform: `scale(${push.toFixed(5)})`, transformOrigin: `${LEFT}px 560px` }}>
        <div style={{
          position: 'absolute', left: LEFT, top: 300, display: 'flex', alignItems: 'center', gap: 18,
          fontFamily: FONT.mono, fontSize: 32, fontWeight: 600, letterSpacing: '0.12em', color: C.amber,
          opacity: kick, transform: `translateY(${((1 - kick) * 18).toFixed(2)}px)`, filter: kick >= 0.999 ? undefined : `blur(${((1 - kick) * 6).toFixed(2)}px)`,
        }}>
          <span style={{ width: 14, height: 14, background: C.amber, display: 'inline-block' }} />
          {spec.kicker}
        </div>
        <Words words={A} dy={64} blur={18} gap="0.24em" style={{ ...headline, position: 'absolute', left: LEFT - 6, top: 370 }} />
        <Words words={B} dy={64} blur={18} gap="0.24em" style={{ ...headline, position: 'absolute', left: LEFT - 6, top: 370 + lineH }} />
        {H2.length > 0 && (
          <Words words={H2} dy={26} blur={9} gap="0.26em" style={{
            position: 'absolute', left: LEFT, top: 370 + lineH * 2 + 56, fontFamily: FONT.sans, fontSize: 46, fontWeight: 500,
            letterSpacing: '-0.012em', color: L.ink2, lineHeight: 1.2,
          }} />
        )}
      </div>
    </Stage>
  );
};

export const S4_DURATION = 135;
export const S4_SPEC: TitleSpec = {
  kicker: 'WHY WE BUILT THIS',
  lineA: 'She spoke clearly.',
  lineB: 'It wasn’t *listening.*',
  sub: 'So we built EqualVoice: an open benchmark for who speech AI fails.',
  folio: 'SCAI DUKE 2026',
};
export const S4Why: React.FC = () => <TitleCard spec={S4_SPEC} />;

export const S9_DURATION = 125; // sub line holds ≥ 30f (R1)
export const S9_SPEC: TitleSpec = {
  kicker: 'THE QUESTION THAT MATTERS',
  lineA: 'Not just how often it fails.',
  lineB: '*Who* it fails.',
  sub: 'Measured per accent, with the uncertainty attached.',
  folio: 'EQUITY, MEASURED',
};
export const S9Who: React.FC = () => <TitleCard spec={S9_SPEC} />;

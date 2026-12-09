// S3 · One call of many — adapted from tension-camera-moves · B pull-back-isolation
// (demos/camera/tension-camera-moves/PullBackIsolation.tsx).
// Kept: camera container laid out at Z=2.2 (CSS zoom, Q2) then scaled 2.2→0.62 over 110f Easing.out(cubic);
// 8 siblings extinguish nearest-first from f30 every 8f over 16f (opacity ease-out first, darken k², blur 5px,
// sink 0.97); background deepens 60–110f; hero glow 60–100f; ≥40f true stillness at the end.
// Adapted: the hero is tonight's bank call; the siblings are the rest of the week's calls I took over for my
// parents. Night palette (already dark) deepens further instead of light→dark.
import React from 'react';
import { useCurrentFrame, interpolate, Easing, AbsoluteFill } from 'remotion';
import { Backdrop, EASE, FONT, Grain, mix, softShadow } from '../fixtures/Polish';
import { alpha } from '../fixtures/Look';
import { NIGHT } from '../theme';

export const S3_DURATION = 186; // 110f pull-back + 76f isolated hold (two caption lines)

type Call = { who: string; when: string; len: string; note: string };
const SIBS: (Call & { dx: number; dy: number; w: number; h: number })[] = [
  { dx: -620, dy: -330, w: 380, h: 200, who: 'Pharmacy refill line', when: 'Mon 6:12 pm', len: '18:40', note: 'I took over' },
  { dx: 10, dy: -390, w: 420, h: 200, who: 'Internet provider', when: 'Tue 7:30 pm', len: '41:05', note: 'Called back twice' },
  { dx: 620, dy: -320, w: 390, h: 200, who: 'Insurance claims', when: 'Tue 9:02 pm', len: '26:17', note: 'I took over' },
  { dx: -680, dy: 20, w: 360, h: 200, who: 'Electric company', when: 'Wed 5:48 pm', len: '12:55', note: 'Wrong department' },
  { dx: 700, dy: 40, w: 370, h: 200, who: 'Clinic appointments', when: 'Thu 8:15 am', len: '15:22', note: 'I took over' },
  { dx: -600, dy: 360, w: 400, h: 200, who: 'Phone carrier', when: 'Thu 6:40 pm', len: '33:09', note: 'Hung up' },
  { dx: 40, dy: 400, w: 440, h: 200, who: 'Airline rebooking', when: 'Fri 10:05 pm', len: '52:31', note: 'I took over' },
  { dx: 640, dy: 350, w: 380, h: 200, who: 'Water utility', when: 'Sat 11:20 am', len: '09:48', note: 'Wrong department' },
].map((s) => ({ ...s, dist: Math.hypot(s.dx, s.dy) }));

const RANKED = SIBS.map((_, i) => i).sort((a, b) => Math.hypot(SIBS[a].dx, SIBS[a].dy) - Math.hypot(SIBS[b].dx, SIBS[b].dy));
const FADE_START = RANKED.reduce<number[]>((acc, idx, rank) => {
  acc[idx] = 30 + rank * 8;
  return acc;
}, []);
const FADE_DUR = 16;
const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const Z = 2.2;

const CallCard: React.FC<{ c: Call; w: number; h: number }> = ({ c, w, h }) => (
  <div style={{
    width: w, height: h, boxSizing: 'border-box', borderRadius: 16, padding: '22px 26px',
    background: 'linear-gradient(180deg, #1d3350 0%, #172a43 100%)', boxShadow: `inset 0 1px 0 ${alpha('#ffffff', 0.1)}, inset 0 0 0 1px ${alpha('#c8d7ea', 0.1)}`,
    fontFamily: FONT.sans, color: NIGHT.ink, display: 'flex', flexDirection: 'column',
  }}>
    <div style={{ fontSize: 14, color: NIGHT.ink2, fontFamily: FONT.mono }}>{c.when}</div>
    <div style={{ marginTop: 8, fontSize: 24, fontWeight: 650, letterSpacing: '-0.015em' }}>{c.who}</div>
    <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', fontSize: 15 }}>
      <span style={{ padding: '4px 10px', borderRadius: 7, background: alpha(NIGHT.accent, 0.16), color: NIGHT.accent, fontWeight: 600 }}>{c.note}</span>
      <span style={{ marginLeft: 'auto', fontFamily: FONT.mono, color: NIGHT.ink2 }}>{c.len}</span>
    </div>
  </div>
);

const HeroCard: React.FC<{ rim: number }> = ({ rim }) => (
  <div style={{
    position: 'absolute', inset: 0, borderRadius: 18, boxSizing: 'border-box', padding: '28px 34px 24px',
    background: 'linear-gradient(180deg, #ffffff 0%, #f7f8fa 100%)', border: '1px solid rgba(20,36,56,0.08)',
    display: 'flex', flexDirection: 'column', fontFamily: FONT.sans, overflow: 'hidden', color: '#142438',
    boxShadow: `inset 0 1px 0 rgba(255,255,255,${0.9 + rim * 0.1})`,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ width: 9, height: 9, borderRadius: 5, background: '#C26A27', boxShadow: '0 0 0 4px rgba(194,106,39,0.16)' }} />
      <div style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em' }}>Northgate Bank</div>
      <div style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 550, color: '#5B6B7F', padding: '3px 9px', borderRadius: 7, background: '#F1F3F6', fontFamily: FONT.mono }}>
        Sun 9:47 pm
      </div>
    </div>
    <div style={{ marginTop: 10, fontSize: 104, fontWeight: 750, lineHeight: 0.98, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      23 min
    </div>
    <div style={{ marginTop: 6, fontSize: 30, fontWeight: 550, color: '#5B6B7F', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>on the line, to pay one bill</div>
    <div style={{ marginTop: 'auto', display: 'flex', gap: 8, fontSize: 14, fontWeight: 600 }}>
      <span style={{ padding: '5px 11px', borderRadius: 8, background: '#FDF3EA', color: '#C26A27' }}>“Didn’t catch that” ×2</span>
      <span style={{ padding: '5px 11px', borderRadius: 8, background: '#FDF3EA', color: '#C26A27' }}>Misrouted</span>
      <span style={{ padding: '5px 11px', borderRadius: 8, background: '#EEF1F5', color: '#142438' }}>I took over</span>
    </div>
  </div>
);

export const S3PullBack: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 110], [2.2, 0.62], { easing: Easing.out(Easing.cubic), ...clamp });
  const bgT = interpolate(frame, [60, 110], [0, 1], { easing: Easing.inOut(Easing.quad), ...clamp });
  const glow = interpolate(frame, [60, 100], [0, 1], { easing: Easing.inOut(Easing.quad), ...clamp });

  return (
    <AbsoluteFill style={{ background: '#09121f', overflow: 'hidden' }}>
      <Backdrop tone="dark" light={{ x: 0.5, y: 0.35 }} accent="#e08a4c" grain={0} vignette={0.4}
        style={{ background: 'linear-gradient(180deg, #1a2d46 0%, #132339 55%, #0d1a2b 100%)' }} />
      <AbsoluteFill style={{ opacity: bgT }}>
        <Backdrop tone="dark" light={{ x: 0.5, y: 0.5 }} accent="#e08a4c" grain={0} vignette={0.65}
          style={{ background: 'linear-gradient(180deg, #0c1626 0%, #08101c 55%, #050a12 100%)' }} />
      </AbsoluteFill>

      <div style={{
        position: 'absolute', left: 0, top: 0, width: 1920 * Z, height: 1080 * Z,
        transformOrigin: `${960 * Z}px ${540 * Z}px`,
        transform: `translate(${960 - 960 * Z}px, ${540 - 540 * Z}px) scale(${scale / Z})`,
      }}>
        <div style={{ position: 'relative', width: 1920, height: 1080, zoom: Z }}>
          {SIBS.map((s, i) => {
            const t0 = FADE_START[i];
            const k = interpolate(frame, [t0, t0 + FADE_DUR], [0, 1], clamp);
            const op = 1 - EASE.out(k);
            const dk = k * k;
            return (
              <div key={i} style={{
                position: 'absolute', left: 960 + s.dx - s.w / 2, top: 540 + s.dy - s.h / 2, opacity: op,
                filter: k > 0.001 ? `brightness(${mix(1, 0.3, dk).toFixed(3)}) blur(${(k * 5).toFixed(2)}px)` : undefined,
                transform: `scale(${mix(1, 0.97, k)})`,
              }}>
                <CallCard c={s} w={s.w} h={s.h} />
              </div>
            );
          })}
          <div style={{
            position: 'absolute', left: 960 - 260, top: 540 - 170, width: 520, height: 340, borderRadius: 18,
            boxShadow: `${softShadow(18, { color: '#000', strength: 1.4 - glow * 0.6 })}, 0 0 70px rgba(255,214,170,${(glow * 0.3).toFixed(3)}), 0 0 180px rgba(224,138,76,${(glow * 0.22).toFixed(3)})`,
          }}>
            <HeroCard rim={glow} />
          </div>
        </div>
      </div>
      <Grain opacity={0.08} blend="soft-light" />
    </AbsoluteFill>
  );
};

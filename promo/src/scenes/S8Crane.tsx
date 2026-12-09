// S8 — crane-rise-reveal on the REAL scorecard capture (web/, Playwright 4x for the 3.0x close-up).
// Adapted from src/ref/CraneRiseReveal.tsx. Kept 命门: HOLD 24 + 102f rise on bezier(0.2,0,0.25,1) shared by
// focus point and scale, S0 3.0 with 1.5% breath, translate = centre − focus×scale, row sweeps fired when the
// view's top edge crosses a row, non-tracked rows at 38% focus → 100% within ~28f of lift-off,
// CameraMotionBlur(150°, 10 samples) only on the fast segment, BackDots parallax 0.35, one small aftershock.
// Story: start on the India row (18.8%, CI 11.0–28.1), rise to the whole scorecard; the aftershock brackets the
// "intervals still overlap" caveat, because this is a signal, not a verdict.
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { CameraMotionBlur } from '@remotion/motion-blur';
import { bezier, ramp, mix, EASE, softShadow } from '../fixtures/Polish';
import { Stage, alpha, springAt } from '../fixtures/Look';
import { C, DAY } from '../theme';
import layout from '../layout.json';

export const S8_DURATION = 180;

const L = DAY;
const MACHINE = '#2563EB';
const HOLD = 24;
const MOVE_END = 126;
const BLUR_END = 64;
const FLIP = 134;
const crane = bezier(0.2, 0, 0.25, 1);

// World: the captured page, framed as an object on the stage. Final frame = world 1:1.
const SC = layout.scorecard;
const K = 1520 / SC.viewport.w;
const WW = SC.viewport.w * K;
const WH = SC.viewport.h * K;
const WX = (1920 - WW) / 2;
const WY = 48;
const wx = (css: number) => WX + css * K;
const wy = (css: number) => WY + css * K;

const ROWS = SC.forestRows; // US, Canadian, African, England, India (page order)
const GROUPS = ['US', 'Canadian', 'African', 'England', 'India'];
const TRACK = 4;
const FC = SC.forestCard[0];
const rowTopCss = (i: number) => ROWS[i].y - 10;
const rowBand = (i: number) => ({ x: wx(FC.x + 10), y: wy(rowTopCss(i)), w: (FC.w - 20) * K, h: (ROWS[i].h + 20) * K });

// Camera
const S0 = 3.0;
const BREATH = 0.015;
const F0 = { x: wx(432), y: wy(615) };
const F1 = { x: 960, y: 540 };
const camAt = (frame: number) => {
  const breath = ramp(frame, 0, HOLD, EASE.smooth);
  const e = crane(Math.min(1, Math.max(0, (frame - HOLD) / (MOVE_END - HOLD))));
  const s0 = S0 * (1 + BREATH * breath);
  const s = mix(s0, 1, e);
  const fx = mix(F0.x, F1.x, e);
  const fy = mix(F0.y, F1.y, e);
  return { s, e, tx: 960 - fx * s, ty: 540 - fy * s, visTop: fy - 540 / s };
};

const ROW_TRIG = ROWS.map((_, i) => {
  const top = rowBand(i).y;
  if (camAt(HOLD).visTop <= top) return -1;
  for (let f = HOLD; f <= MOVE_END; f++) if (camAt(f).visTop <= top + 2) return f;
  return MOVE_END;
});

const World: React.FC<{ frame: number }> = ({ frame }) => {
  const elev = mix(6, 30, ramp(frame, HOLD + 30, MOVE_END - HOLD - 20, EASE.swift));
  const focus = ramp(frame, HOLD - 2, 28, EASE.out);
  const beat = 0.5 + 0.5 * Math.sin(frame / 5.5);
  const band = rowBand(TRACK);
  const dotX = wx(FC.x + 22);
  const dotY = band.y + band.h / 2 - 8 * K;
  // The rows above India, dimmed to 38% (card-white veil) during the close-up.
  const veilTop = wy(ROWS[0].y - 14);
  const veilBot = band.y;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{
        position: 'absolute', left: WX, top: WY, width: WW, height: WH, borderRadius: 22, overflow: 'hidden', background: L.bg[0],
        boxShadow: `0 0 0 1px ${alpha(L.ink, 0.08)}, ${softShadow(elev, { color: L.shadow, strength: 0.95 })}, 0 ${elev * 2}px ${elev * 4}px -${elev}px ${alpha(L.shadow, 0.12)}`,
      }}>
        <Img src={staticFile('textures/scorecard.png')} style={{ position: 'absolute', left: 0, top: 0, width: WW, height: WH }} />
      </div>
      {/* tracked row: amber wash + breathing tracker */}
      <div style={{
        position: 'absolute', left: band.x, top: band.y, width: band.w, height: band.h, borderRadius: 12,
        background: `linear-gradient(90deg, ${alpha(C.amber, 0.09)} 0%, ${alpha(C.amber, 0.04)} 60%, ${alpha(C.amber, 0.02)} 100%)`,
        boxShadow: `inset 0 0 0 1px ${alpha(C.amber, 0.22)}`,
      }} />
      <div style={{ position: 'absolute', left: dotX - 5, top: dotY - 5, width: 10, height: 10, borderRadius: 5, background: C.amber }} />
      <div style={{
        position: 'absolute', left: dotX - 5 - 6 * beat, top: dotY - 5 - 6 * beat, width: 10 + 12 * beat, height: 10 + 12 * beat,
        borderRadius: 20, border: `1.5px solid ${alpha(C.amber, 0.5 * (1 - beat))}`,
      }} />
      <div style={{ position: 'absolute', left: band.x, top: veilTop, width: band.w, height: veilBot - veilTop, background: '#ffffff', opacity: 0.62 * (1 - focus) }} />
    </div>
  );
};

const Cam: React.FC<{ frame: number; children: React.ReactNode }> = ({ frame, children }) => {
  const { s, tx, ty } = camAt(frame);
  return (
    <div style={{ position: 'absolute', width: 1920, height: 1080, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
      {children}
    </div>
  );
};

const DOTS = (() => {
  const out: { x: number; y: number }[] = [];
  for (let y = -600; y <= 1700; y += 48) for (let x = -900; x <= 2800; x += 48) out.push({ x, y });
  return out;
})();
const BackDots: React.FC<{ frame: number }> = ({ frame }) => {
  const { s, tx, ty } = camAt(frame);
  const k = 0.35;
  const sp = 1 + (s - 1) * k;
  const px = 960 + (tx + 960 * s - 960) * k - 960 * sp;
  const py = 540 + (ty + 540 * s - 540) * k - 540 * sp;
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
      <g transform={`translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${sp.toFixed(4)})`}>
        {DOTS.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={1.6} fill={alpha(L.ink, 0.12)} />)}
      </g>
    </svg>
  );
};

// Reads its own frame: CameraMotionBlur multi-samples via useCurrentFrame inside the subtree.
const Page: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Stage look={L} keyLight={{ x: 0.5, y: 0.02 }} fill={{ x: 0.85, y: 1 }} grain={0} vignette={0.12}>
        <BackDots frame={frame} />
      </Stage>
      <Cam frame={frame}>
        <World frame={frame} />
      </Cam>
    </AbsoluteFill>
  );
};

// Row sweeps in each group's colour (outside the motion blur: translucent fills band under multi-sampling).
const Sweeps: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
    <Cam frame={frame}>
      {ROW_TRIG.map((t, i) => {
        if (t < 0 || i === TRACK) return null;
        const p = ramp(frame, t, 20, EASE.out);
        const op = Math.min(1, ramp(frame, t, 3, EASE.linear)) * (1 - ramp(frame, t + 6, 18, EASE.out));
        if (op <= 0.002) return null;
        const head = mix(-0.2, 1.1, p);
        const col = C.group[GROUPS[i]];
        const b = rowBand(i);
        return (
          <div key={i} style={{
            position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: 12, opacity: op,
            background: `linear-gradient(90deg, ${alpha(col, 0.03)} 0%, ${alpha(col, 0.14)} ${(head * 100).toFixed(1)}%, ${alpha(col, 0)} ${((head + 0.22) * 100).toFixed(1)}%)`,
            boxShadow: `inset 0 0 0 1px ${alpha(col, 0.18)}`,
          }} />
        );
      })}
    </Cam>
  </AbsoluteFill>
);

// Aftershock: brackets lock onto the "intervals still overlap" caveat in the Signal card.
const CAVEAT = { x: wx(886), y: wy(453), w: 446 * K, h: 54 * K };
const Aftershock: React.FC<{ frame: number }> = ({ frame }) => {
  if (frame < FLIP) return null;
  const s = springAt(frame, FLIP, { damping: 16, stiffness: 190 });
  const pad = 60 * (1 - s);
  const op = Math.min(1, (frame - FLIP) / 3);
  const flash = ramp(frame, FLIP + 3, 3, EASE.out) * (1 - ramp(frame, FLIP + 6, 14, EASE.out));
  const t = CAVEAT;
  const x = t.x - pad, y = t.y - pad, w = t.w + pad * 2, h = t.h + pad * 2, arm = 22;
  const d = [
    `M${x} ${y + arm}V${y}H${x + arm}`,
    `M${x + w - arm} ${y}H${x + w}V${y + arm}`,
    `M${x + w} ${y + h - arm}V${y + h}H${x + w - arm}`,
    `M${x + arm} ${y + h}H${x}V${y + h - arm}`,
  ].join('');
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: t.x, top: t.y, width: t.w, height: t.h, borderRadius: 8, background: alpha(MACHINE, 0.07 * flash) }} />
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: op }}>
        <path d={d} fill="none" stroke={MACHINE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </AbsoluteFill>
  );
};

export const S8Crane: React.FC = () => {
  const frame = useCurrentFrame();
  const fast = frame > HOLD + 1 && frame < BLUR_END;
  const vig = 1 - ramp(frame, HOLD, 60, EASE.swift);
  return (
    <AbsoluteFill style={{ background: L.bg[1], overflow: 'hidden' }}>
      {fast ? (
        <CameraMotionBlur shutterAngle={150} samples={10}>
          <Page />
        </CameraMotionBlur>
      ) : (
        <Page />
      )}
      <Sweeps frame={frame} />
      <Aftershock frame={frame} />
      <AbsoluteFill style={{
        pointerEvents: 'none', opacity: vig,
        background: `radial-gradient(ellipse 75% 70% at 45% 55%, ${alpha(L.shadow, 0)} 55%, ${alpha(L.shadow, 0.14)} 100%)`,
      }} />
    </AbsoluteFill>
  );
};

/** Scene-local cue frames for the sound table (rise peak velocity ≈ 19% into the move). */
export const S8_CUES = { lift: HOLD, peakVel: HOLD + Math.round(0.19 * (MOVE_END - HOLD)), flip: FLIP };

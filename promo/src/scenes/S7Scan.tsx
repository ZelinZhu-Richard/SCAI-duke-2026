// S7 — scanline-annotate-focus over the REAL "What Whisper heard" explorer capture (web/, Playwright 2x).
// Adapted from src/ref/ScanlineAnnotateFocus.tsx. Kept 命门: strictly linear scan (no easing), 6→80 sweep,
// fire on bbox bottom edge with ≥4f gap, spring(damping 15, stiffness 210) brackets collapsing from 76px,
// label 5f later typing ~2.2 chars/f, 1.000→1.035 push, hold to 150f.
// Re-skinned: product "day" tokens; machine colour = EqualVoice blue #2563EB (brand mark bar), page errors stay amber.
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { EASE, FONT, ramp, softShadow } from '../fixtures/Polish';
import { Stage, alpha, springAt } from '../fixtures/Look';
import { DAY } from '../theme';
import layout from '../layout.json';

export const S7_DURATION = 150;

const L = DAY;
const MACHINE = '#2563EB';
const MONO = FONT.mono;

// Browser window: a 1100×580 CSS viewport shown at 1400 px wide (K≈1.27; texture is 3x → crisp),
// so the real transcripts read at ~20 px instead of 15.
const VW = layout.explorer.viewport.w;
const VH = layout.explorer.viewport.h;
const WW = 1400;
const K = WW / VW;
const PAGE_H = VH * K;
const CHROME = 48;
const WH = CHROME + PAGE_H;
const WX = (1920 - WW) / 2;
const WY = 98;

const SCAN0 = 6;
const SCAN1 = 80;
const Y0 = -20;
const Y1 = WH + 20;
const scanY = (f: number) => Y0 + (Y1 - Y0) * Math.min(1, Math.max(0, (f - SCAN0) / (SCAN1 - SCAN0)));
const frameAtY = (y: number) => SCAN0 + ((y - Y0) / (Y1 - Y0)) * (SCAN1 - SCAN0);

type Box = { x: number; y: number; w: number; h: number };
type Target = Box & { key: string; head: string; detail: string; ft: number };
const got = layout.explorer.got;
const intentBox = layout.explorer.intent[0];
const PADX = 8;
const PADY = 7;
const toWin = (b: Box, w = b.w): Box => ({ x: b.x * K - PADX, y: CHROME + b.y * K - PADY, w: w * K + PADX * 2, h: b.h * K + PADY * 2 });

// Real rows from the capture (sorted by CER): india_019, india_008 (+ its intent line), india_018.
const TARGETS: Target[] = (() => {
  const ts: Target[] = [
    { key: 'i019', ...toWin(got[0]), head: 'SUB', detail: '10 words → 3', ft: 0 },
    { key: 'i008', ...toWin(got[1]), head: 'SUB', detail: "cottage → coffee's", ft: 0 },
    { key: 'intent', ...toWin(intentBox, 254), head: 'MISROUTE', detail: 'outage → unknown', ft: 0 },
    { key: 'i018', ...toWin(got[2]), head: 'SUB', detail: 'in here now → you know', ft: 0 },
  ];
  let prev = -99;
  for (const t of [...ts].sort((a, b) => a.y + a.h - (b.y + b.h))) {
    t.ft = Math.max(frameAtY(t.y + t.h), prev + 4);
    prev = t.ft;
  }
  return ts;
})();
const LAST_FIRE = Math.max(...TARGETS.map((t) => t.ft));

const Page: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, background: L.bg[0] }}>
    <div style={{ position: 'absolute', left: 0, top: 0, width: WW, height: CHROME, background: '#eef1f5', borderBottom: `1px solid ${L.line}` }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ position: 'absolute', left: 22 + i * 22, top: 18, width: 12, height: 12, borderRadius: 6, background: alpha(L.ink, 0.16) }} />
      ))}
      <div style={{
        position: 'absolute', left: WW / 2 - 230, top: 9, width: 460, height: 30, borderRadius: 8, background: '#ffffff',
        border: `1px solid ${L.line}`, font: `500 17px ${MONO}`, color: L.ink2, display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        EqualVoice · What Whisper heard
      </div>
    </div>
    <Img src={staticFile('textures/explorer.png')} style={{ position: 'absolute', left: 0, top: CHROME, width: WW, height: PAGE_H }} />
  </div>
);

const Bracket: React.FC<{ t: Target; frame: number }> = ({ t, frame }) => {
  const f = frame - t.ft;
  if (f < 0) return null;
  const s = springAt(frame, t.ft, { damping: 15, stiffness: 210 });
  const pad = 76 * (1 - s);
  const op = Math.min(1, f / 3);
  const arm = Math.min(28, t.h * 0.7) - 8 * ramp(frame, t.ft + 3, 12, EASE.out);
  const flash = ramp(frame, t.ft + 3, 3, EASE.out) * (1 - ramp(frame, t.ft + 6, 12, EASE.out));
  const x = t.x - pad;
  const y = t.y - pad;
  const w = t.w + pad * 2;
  const h = t.h + pad * 2;
  const d = [
    `M${x} ${y + arm}V${y}H${x + arm}`,
    `M${x + w - arm} ${y}H${x + w}V${y + arm}`,
    `M${x + w} ${y + h - arm}V${y + h}H${x + w - arm}`,
    `M${x + arm} ${y + h}H${x}V${y + h - arm}`,
  ].join('');
  return (
    <>
      <div style={{ position: 'absolute', left: t.x, top: t.y, width: t.w, height: t.h, borderRadius: 6, background: alpha(MACHINE, 0.08 * flash), boxShadow: `inset 0 0 0 2px ${alpha(MACHINE, 0.4 * flash)}` }} />
      <svg width={WW} height={WH} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: op }}>
        <path d={d} fill="none" stroke={MACHINE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </>
  );
};

const TAG_H = 46;
const TAG_FS = 30;
const CHAR_W = 0.6 * TAG_FS;
const tagWidth = (t: Target) => Math.round((t.head.length + 3 + t.detail.length) * CHAR_W + 32);

const Label: React.FC<{ t: Target; frame: number }> = ({ t, frame }) => {
  const s0 = t.ft + 5;
  if (frame < s0) return null;
  const rise = ramp(frame, s0, 12, EASE.out);
  const pop = ramp(frame, s0, 4, EASE.out);
  const full = `${t.head} · ${t.detail}`;
  const typedF = Math.min(full.length, (frame - s0) * 2.2 + 1);
  const typed = Math.floor(typedF);
  const w = tagWidth(t);
  const wNow = Math.min(w, typedF * CHAR_W + 32);
  const typing = typed < full.length;
  const x = t.x + t.w + 18;
  const y = t.y + (t.h - TAG_H) / 2;
  const head = full.slice(0, Math.min(typed, t.head.length));
  const rest = typed > t.head.length ? full.slice(t.head.length, typed) : '';
  return (
    <div style={{
      position: 'absolute', left: x, top: y, width: wNow, height: TAG_H, borderRadius: 10, background: MACHINE,
      boxShadow: `0 10px 22px -10px ${alpha('#0b1f5c', 0.55)}, inset 0 1px 0 rgba(255,255,255,0.22)`,
      opacity: pop, overflow: 'hidden', transform: `translateY(${((1 - rise) * 8).toFixed(2)}px)`,
      display: 'flex', alignItems: 'center', paddingLeft: 16, boxSizing: 'border-box',
      font: `600 ${TAG_FS}px ${MONO}`, letterSpacing: 0, whiteSpace: 'pre', color: '#ffffff',
    }}>
      <span style={{ fontWeight: 700 }}>{head}</span>
      <span style={{ color: 'rgba(255,255,255,0.82)', fontWeight: 500 }}>{rest}</span>
      {typing && <span style={{ display: 'inline-block', width: 13, height: 28, marginLeft: 2, background: 'rgba(255,255,255,0.85)' }} />}
    </div>
  );
};

export const S7Scan: React.FC = () => {
  const frame = useCurrentFrame();
  const ly = scanY(frame);
  const lineOn = ramp(frame, SCAN0 - 4, 5, EASE.out) * (1 - ramp(frame, SCAN1, 8, EASE.exit));
  const fired = TARGETS.filter((t) => frame >= t.ft).length;
  const done = ramp(frame, LAST_FIRE + 8, 8, EASE.out);
  const push = 1 + 0.035 * ramp(frame, 0, S7_DURATION, EASE.swift);
  const statusIn = ramp(frame, 0, 10, EASE.out);
  const scanProg = Math.min(1, Math.max(0, (frame - SCAN0) / (SCAN1 - SCAN0)));

  return (
    <AbsoluteFill>
      <Stage look={L} keyLight={{ x: 0.3, y: 0.05 }} fill={{ x: 0.9, y: 0.95 }} vignette={0.16} />
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${push.toFixed(5)})`, transformOrigin: '50% 46%' }}>
        {/* status line */}
        <div style={{ position: 'absolute', left: WX, top: 38, width: WW, height: 48, opacity: statusIn, font: `600 30px ${MONO}`, color: L.ink, display: 'flex', alignItems: 'center' }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, marginRight: 16, background: done > 0.5 ? MACHINE : alpha(MACHINE, 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(frame / 3))), boxShadow: `0 0 0 6px ${alpha(MACHINE, 0.12)}` }} />
          <span style={{ color: done > 0.5 ? MACHINE : L.ink, letterSpacing: '0.06em' }}>{done > 0.5 ? 'MISHEARINGS LOGGED' : 'READING'}</span>
          <span style={{ color: L.ink2, marginLeft: 18, fontWeight: 500 }}>Whisper transcripts</span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ width: 200, height: 6, borderRadius: 3, background: alpha(L.ink, 0.1), overflow: 'hidden' }}>
              <div style={{ width: `${(scanProg * 100).toFixed(2)}%`, height: '100%', background: MACHINE, borderRadius: 3 }} />
            </div>
            <span style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: '0.04em' }}>
              <span style={{ color: L.ink2, fontWeight: 500 }}>FLAGGED </span>
              <span style={{ color: fired === TARGETS.length ? MACHINE : L.ink }}>{String(fired).padStart(2, '0')}</span>
              <span style={{ color: L.ink2 }}> / {String(TARGETS.length).padStart(2, '0')}</span>
            </span>
          </div>
        </div>

        <div style={{ position: 'absolute', left: WX, top: WY, width: WW, height: WH, borderRadius: 18, overflow: 'hidden', boxShadow: `${softShadow(28, { color: L.shadow, strength: 0.9 })}, 0 0 0 1px ${alpha(L.ink, 0.08)}` }}>
          <Page />
          {lineOn > 0.01 && (
            <>
              <div style={{ position: 'absolute', left: 0, width: WW, top: ly - 140, height: 140, opacity: lineOn, background: `linear-gradient(180deg, ${alpha(MACHINE, 0)} 0%, ${alpha(MACHINE, 0.04)} 60%, ${alpha(MACHINE, 0.11)} 100%)` }} />
              <div style={{
                position: 'absolute', left: 0, width: WW, top: ly - 90, height: 90, opacity: lineOn * 0.7,
                backgroundImage: `radial-gradient(circle, ${alpha(MACHINE, 0.5)} 1.3px, transparent 1.9px)`, backgroundSize: '18px 18px',
                WebkitMaskImage: 'linear-gradient(180deg, transparent, #000)', maskImage: 'linear-gradient(180deg, transparent, #000)',
              }} />
              <div style={{ position: 'absolute', left: 0, width: WW, top: ly - 1.5, height: 3, opacity: lineOn, background: MACHINE, boxShadow: `0 0 10px ${alpha(MACHINE, 0.55)}, 0 0 28px ${alpha(MACHINE, 0.3)}` }} />
            </>
          )}
        </div>

        {lineOn > 0.01 && (
          <div style={{ opacity: lineOn }}>
            <svg width={22} height={26} viewBox="0 0 22 26" style={{ position: 'absolute', left: WX - 30, top: WY + ly - 13 }}>
              <path d="M2 2 L20 13 L2 24 Z" fill={MACHINE} />
            </svg>
            <svg width={22} height={26} viewBox="0 0 22 26" style={{ position: 'absolute', left: WX + WW + 8, top: WY + ly - 13 }}>
              <path d="M20 2 L2 13 L20 24 Z" fill={MACHINE} />
            </svg>
          </div>
        )}

        <div style={{ position: 'absolute', left: WX, top: WY, width: WW, height: WH }}>
          {TARGETS.map((t) => <Bracket key={t.key} t={t} frame={frame} />)}
          {TARGETS.map((t) => <Label key={t.key} t={t} frame={frame} />)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Scene-local cue frames for the sound table. */
export const S7_CUES = { scan0: SCAN0, fires: TARGETS.map((t) => Math.round(t.ft)).sort((a, b) => a - b) };

// EqualVoice promo — design tokens grown from the product (scripts/visualize.py, web/style.css).
import React from 'react';
import { continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { FONT } from './fixtures/Polish';
import { LOOKS, alpha } from './fixtures/Look';

const FACES: [string, number, string][] = [
  ['Inter', 400, 'inter-latin-400-normal'],
  ['Inter', 500, 'inter-latin-500-normal'],
  ['Inter', 600, 'inter-latin-600-normal'],
  ['Inter', 700, 'inter-latin-700-normal'],
  ['Inter', 800, 'inter-latin-800-normal'],
  ['JetBrains Mono', 400, 'jetbrains-mono-latin-400-normal'],
  ['JetBrains Mono', 500, 'jetbrains-mono-latin-500-normal'],
  ['JetBrains Mono', 600, 'jetbrains-mono-latin-600-normal'],
];
// Self-hosted faces via the FontFace API (no @remotion/fonts dependency, so the workbench can load this project too).
// Rendering waits on a delayRender handle until every face is ready.
const loadFace = (family: string, weight: number, url: string) => {
  const face = new FontFace(family, `url(${url}) format('woff2')`, { weight: String(weight), style: 'normal' });
  return face.load().then((f) => { document.fonts.add(f); });
};
const fontHandle = typeof document !== 'undefined' ? delayRender('EqualVoice fonts') : null;
export const fontsReady: Promise<void> = typeof document === 'undefined'
  ? Promise.resolve()
  : Promise.all(FACES.map(([family, weight, file]) => loadFace(family, weight, staticFile(`fonts/${file}.woff2`))))
      .then(() => { if (fontHandle !== null) continueRender(fontHandle); });

export const C = {
  ink: '#142438',
  bg: '#F7F8FA',
  card: '#FFFFFF',
  muted: '#5B6B7F',
  faint: '#94A3B8',
  grid: '#E3E7ED',
  border: '#DDE2EA',
  amber: '#C26A27',
  amberWash: '#FDF3EA',
  amberNight: '#E08A4C',
  group: { US: '#2563EB', Canadian: '#0D9488', African: '#BE185D', England: '#7C3AED', India: '#C26A27' } as Record<string, string>,
};
export const NIGHT = LOOKS.night;
export const DAY = LOOKS.day;
export { FONT };

/** Narration caption (Q11: ≥56px effective height). tone='dark' draws light text for night scenes. */
export const StoryCaption: React.FC<{
  text: React.ReactNode; duration: number; tone?: 'dark' | 'light'; bottom?: number; size?: number;
  scrim?: boolean;
}> = ({ text, duration, tone = 'dark', bottom = 76, size = 56, scrim = false }) => {
  const f = useCurrentFrame();
  const inT = interpolate(f, [0, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const outT = interpolate(f, [duration - 10, duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const eased = 1 - Math.pow(1 - inT, 3);
  const dark = tone === 'dark';
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, bottom, display: 'flex', justifyContent: 'center', pointerEvents: 'none',
      opacity: eased * outT, transform: `translateY(${((1 - eased) * 14).toFixed(2)}px)`,
      filter: eased < 1 ? `blur(${((1 - eased) * 6).toFixed(2)}px)` : undefined,
    }}>
      <div style={{
        fontFamily: FONT.sans, fontSize: size, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.2,
        color: dark ? '#F7F8FA' : C.ink, textAlign: 'center', maxWidth: 1600,
        ...(scrim ? { background: alpha('#f7f8fa', 0.9), padding: '10px 30px 14px', borderRadius: 20, boxShadow: `0 10px 30px -14px ${alpha(C.ink, 0.35)}` } : {}),
        textShadow: dark ? `0 2px 24px ${alpha('#03070d', 0.85)}` : `0 1px 18px ${alpha('#ffffff', 0.9)}`,
      }}>{text}</div>
    </div>
  );
};

/** Small mono eyebrow / source tag (≥30px so it stays readable on a phone). */
export const SourceTag: React.FC<{ children: React.ReactNode; tone?: 'dark' | 'light'; style?: React.CSSProperties }> = ({ children, tone = 'light', style }) => (
  <div style={{
    fontFamily: FONT.mono, fontSize: 30, fontWeight: 500, letterSpacing: '0.04em',
    color: tone === 'dark' ? NIGHT.ink2 : C.muted, display: 'flex', alignItems: 'center', gap: 14, ...style,
  }}>
    <span style={{ width: 10, height: 10, borderRadius: 2, background: tone === 'dark' ? C.amberNight : C.amber }} />
    {children}
  </div>
);

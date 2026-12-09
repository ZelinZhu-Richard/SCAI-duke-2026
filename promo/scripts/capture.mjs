// Capture real textures of the EqualVoice web scorecard (adapted from video-shotcraft capture-template.mjs).
// Usage: (serve ../web on BASE first)  node scripts/capture.mjs
// Outputs public/textures/*.png and src/layout.json (element boxes in each texture's CSS-px space).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8765/';
const OUT = path.resolve('public/textures');
fs.mkdirSync(OUT, { recursive: true });
const layout = {};

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  await page.waitForTimeout(1600); // forest-plot draw-in animations finish (~1.3s)
};

const boxes = (page, map) => page.evaluate((m) => {
  const out = {};
  for (const [key, sel] of Object.entries(m)) {
    const els = [...document.querySelectorAll(sel)];
    out[key] = els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, text: el.textContent.trim().slice(0, 80) };
    });
  }
  return out;
}, map);

const browser = await chromium.launch();

// 1) Scorecard (KPIs + forest + side cards) — 4x for the 3.0x crane close-up (aesthetic rule Q2)
{
  const W = 1440, H = 800;
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 4 });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await settle(page);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    const top = document.getElementById('scorecard').getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top - 64 - 24);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'scorecard.png') });
  layout.scorecard = {
    viewport: { w: W, h: H },
    ...(await boxes(page, {
      kpis: '.kpi', forestCard: '#forest-card', forestRows: '.frow', signal: '#signal-card', coverage: '#coverage-card',
      topbar: '.topbar',
    })),
  };
  await page.close();
}

// 2) Transcript explorer ("What Whisper heard")
{
  // Narrow (above the 980px breakpoint) so the page can be shown 1.44x larger in the film and stay crisp at dsf 3.
  const W = 1100, H = 580;
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 3 });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await settle(page);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    const top = document.getElementById('heard').getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top - 64 + 20);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'explorer.png') });
  layout.explorer = {
    viewport: { w: W, h: H },
    ...(await boxes(page, {
      clips: '.clip', heard: '.clip .heard', got: '.clip .d-got', miss: '.clip .d-miss', cer: '.clip-cer b', intent: '.clip-intent',
      head: '#heard-title', chips: '#chips', topbar: '.topbar',
    })),
  };
  await page.close();
}

await browser.close();
fs.writeFileSync(path.resolve('src/layout.json'), JSON.stringify(layout, null, 1));
console.log('captured', fs.readdirSync(OUT));

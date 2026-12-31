// QA stills: one bundle, many frames.  node scripts/stills.mjs 100 200 300 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
const frames = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const comp = await selectComposition({ serveUrl, id: 'EqualVoicePromo', inputProps: { bgm: false } });
fs.mkdirSync('out/qa', { recursive: true });
for (const f of frames) {
  await renderStill({ serveUrl, composition: comp, frame: f, output: `out/qa/f${String(f).padStart(4, '0')}.jpg`, imageFormat: 'jpeg', jpegQuality: 88, inputProps: { bgm: false } });
  process.stdout.write(`${f} `);
}
console.log('\ntotal', comp.durationInFrames);

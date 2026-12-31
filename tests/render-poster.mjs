// Renders src/assets/bearing.png, the still shown before WebGL starts and in social cards.
// Run with `node tests/render-poster.mjs` after changing src/scripts/bearing-scene.ts.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const { build } = createRequire(createRequire(import.meta.url).resolve('astro'))('vite');
const font = fs.readFileSync(
  './node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2',
);
const entry = path.resolve('./node_modules/.poster-entry.ts');
fs.writeFileSync(
  entry,
  `import { createBearingScene } from '../src/scripts/bearing-scene';
import { resolveBearing } from '../src/utils/bearing-number';
(window as any).draw = () => {
  const scene = createBearingScene(document.querySelector('canvas')!, { still: true, software: true })!;
  scene.show(resolveBearing('6204-2RS/C3').bearing!);
};`,
);
const { 0: bundle } = await build({
  logLevel: 'error',
  configFile: false,
  build: { write: false, lib: { entry, formats: ['iife'], name: 'poster' } },
});
fs.rmSync(entry);

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
  args: ['--use-angle=metal'],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 640 }, deviceScaleFactor: 2 });
await page.setContent(
  `<style>@font-face{font-family:'Atkinson Hyperlegible Next Variable';font-weight:200 800;src:url(data:font/woff2;base64,${font.toString('base64')})}
  body{margin:0}canvas{width:1000px;height:640px;display:block}</style><canvas></canvas>`,
);
await page.evaluate(() => document.fonts.load('700 40px "Atkinson Hyperlegible Next Variable"'));
await page.addScriptTag({ content: bundle.output[0].code });
await page.evaluate(() => window.draw());
const png = await page.screenshot({ omitBackground: true });
await browser.close();
await sharp(png).trim().png({ compressionLevel: 9 }).toFile('./src/assets/bearing.png');
console.log('Wrote src/assets/bearing.png');

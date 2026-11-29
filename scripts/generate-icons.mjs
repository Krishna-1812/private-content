/**
 * Renders the My Wallet icon set from SVG using the preinstalled Chromium.
 * Usage: node scripts/generate-icons.mjs
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Uses the globally available Playwright (not a project dependency).
const { chromium } = require('playwright');
import path from 'node:path';

const out = (f) => path.resolve('assets', f);

/** The wallet artwork in a 100×100 box (the same drawing as src/components/brand/BrandLogo.tsx). */
const wallet = (mono = false) =>
  mono
    ? `
  <mask id="cut"><rect width="100" height="100" fill="#fff"/>
    <path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z" fill="none" stroke="#000" stroke-width="3"/>
    <circle cx="68" cy="57.2" r="3" fill="#000"/><path d="M66.7 59h2.6l.7 4q.1 .8-.7 .8h-2.6q-.8 0-.7-.8z" fill="#000"/>
  </mask>
  <g mask="url(#cut)" fill="#FFFFFF">
    <rect x="30" y="18" width="40" height="26" rx="5" fill-opacity="0.55" transform="rotate(-10 50 31)"/>
    <rect x="34" y="21" width="40" height="26" rx="5" fill-opacity="0.8" transform="rotate(4 54 34)"/>
    <path d="M16 46 q0-10 10-10 h48 q10 0 10 10 v24 q0 10-10 10 h-48 q-10 0-10-10z"/>
    <path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z"/>
  </g>`
    : `
  <g filter="url(#soft)">
    <rect x="30" y="18" width="40" height="26" rx="5" fill="#BFF3E4" transform="rotate(-10 50 31)"/>
    <g transform="rotate(4 54 34)">
      <rect x="34" y="21" width="40" height="26" rx="5" fill="#E2F3FF"/>
      <rect x="38" y="27" width="9" height="6.5" rx="1.8" fill="#FFD27A"/>
    </g>
    <path d="M16 46 q0-10 10-10 h48 q10 0 10 10 v24 q0 10-10 10 h-48 q-10 0-10-10z" fill="#FFFFFF"/>
    <path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z" fill="url(#clasp)"/>
    <circle cx="68" cy="57.2" r="3" fill="#FFFFFF"/>
    <path d="M66.7 59h2.6l.7 4q.1 .8-.7 .8h-2.6q-.8 0-.7-.8z" fill="#FFFFFF"/>
  </g>
  <path d="M80 15q.9 4.6 5.5 5.5q-4.6.9-5.5 5.5q-.9-4.6-5.5-5.5q4.6-.9 5.5-5.5z" fill="#FFFFFF" fill-opacity="0.9"/>`;

/** Places the artwork centred in the 1024 canvas at `scale` (1 = the full 100-unit box fills the canvas). */
const place = (scale, mono = false) =>
  `<g transform="translate(512 512) scale(${10.24 * scale}) translate(-51 -47)">${wallet(mono)}</g>`;

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4FB4FA"/>
      <stop offset="0.55" stop-color="#3CC6DC"/>
      <stop offset="1" stop-color="#3DDBB1"/>
    </linearGradient>
    <linearGradient id="clasp" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3B9EF2"/>
      <stop offset="1" stop-color="#22B894"/>
    </linearGradient>
    <radialGradient id="glowA" cx="0.2" cy="0.15" r="0.6">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowB" cx="0.9" cy="0.95" r="0.55">
      <stop offset="0" stop-color="#B8FFE9" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#B8FFE9" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2.2" stdDeviation="2.6" flood-color="#0E5E8C" flood-opacity="0.28"/>
    </filter>
  </defs>`;

const background = `
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <rect width="1024" height="1024" fill="url(#glowA)"/>
  <rect width="1024" height="1024" fill="url(#glowB)"/>
  <circle cx="512" cy="512" r="360" fill="#FFFFFF" fill-opacity="0.10"/>`;

const svgs = {
  'icon.png': { size: 1024, svg: `${defs}${background}${place(0.84)}` },
  'android-icon-background.png': { size: 1024, svg: `${defs}${background}` },
  'android-icon-foreground.png': { size: 1024, svg: `${defs}${place(0.66)}` },
  'android-icon-monochrome.png': { size: 1024, svg: place(0.66, true) },
  'splash-icon.png': {
    size: 1024,
    svg: `${defs}<rect x="112" y="112" width="800" height="800" rx="240" fill="url(#bg)"/><rect x="112" y="112" width="800" height="800" rx="240" fill="url(#glowA)"/>${place(0.82)}`,
  },
  'favicon.png': {
    size: 96,
    svg: `${defs}<rect width="1024" height="1024" rx="300" fill="url(#bg)"/>${place(1.08)}`,
  },
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, { size, svg }] of Object.entries(svgs)) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${svg}</svg></body></html>`,
  );
  await page.locator('svg').screenshot({ path: out(file), omitBackground: true });
  console.log('wrote', file);
}
await browser.close();

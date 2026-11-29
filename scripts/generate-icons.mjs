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

/** The wallet artwork in a 100×100 box (same drawing as src/components/brand/BrandLogo.tsx). */
const wallet = (mono = false) =>
  mono
    ? `
  <mask id="cut"><rect width="100" height="100" fill="#fff"/>
    <path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z" fill="none" stroke="#000" stroke-width="3"/>
    <circle cx="68" cy="57.2" r="2.8" fill="#000"/><path d="M66.8 59h2.4l.7 3.8q.1 .8-.7 .8h-2.4q-.8 0-.7-.8z" fill="#000"/>
  </mask>
  <g mask="url(#cut)" fill="#FFFFFF">
    <rect x="30" y="18" width="40" height="27" rx="5" fill-opacity="0.55" transform="rotate(-9 50 31)"/>
    <rect x="34" y="21" width="40" height="27" rx="5" fill-opacity="0.8" transform="rotate(4 54 34)"/>
    <path d="M16 45 q0-9 9-9 h50 q9 0 9 9 v25 q0 9-9 9 h-50 q-9 0-9-9z"/>
    <path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z"/>
  </g>`
    : `
  <g filter="url(#soft)">
    <rect x="30" y="18" width="40" height="27" rx="5" fill="#1F2F4A" transform="rotate(-9 50 31)"/>
    <rect x="34" y="21" width="40" height="27" rx="5" fill="#1E3A2F" transform="rotate(4 54 34)"/>
    <path d="M16 45 q0-9 9-9 h50 q9 0 9 9 v25 q0 9-9 9 h-50 q-9 0-9-9z" fill="#FFFFFF" fill-opacity="0.82" stroke="#FFFFFF" stroke-width="1"/>
    <path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z" fill="#1A1916"/>
    <circle cx="68" cy="57.2" r="2.8" fill="#F2EFE9"/>
    <path d="M66.8 59h2.4l.7 3.8q.1 .8-.7 .8h-2.4q-.8 0-.7-.8z" fill="#F2EFE9"/>
  </g>`;

/** Places the artwork centred in the 1024 canvas at `scale` (1 = the full 100-unit box fills the canvas). */
const place = (scale, mono = false) =>
  `<g transform="translate(512 512) scale(${10.24 * scale}) translate(-50 -48.5)">${wallet(mono)}</g>`;

const defs = `
  <defs>
    <filter id="pool" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2.2" stdDeviation="2.2" flood-color="#2A251E" flood-opacity="0.22"/>
    </filter>
  </defs>`;

/** Pearl paper lit by soft pools of sage, clay and slate light. */
const background = `
  <rect width="1024" height="1024" fill="#F2EFE9"/>
  <circle cx="180" cy="800" r="310" fill="#BFD0BE" filter="url(#pool)" opacity="0.9"/>
  <circle cx="880" cy="300" r="290" fill="#E6C8B0" filter="url(#pool)" opacity="0.9"/>
  <circle cx="720" cy="990" r="250" fill="#C3CCDB" filter="url(#pool)" opacity="0.8"/>`;

const svgs = {
  'icon.png': { size: 1024, svg: `${defs}${background}${place(0.86)}` },
  'android-icon-background.png': { size: 1024, svg: `${defs}${background}` },
  'android-icon-foreground.png': { size: 1024, svg: `${defs}${place(0.66)}` },
  'android-icon-monochrome.png': { size: 1024, svg: place(0.66, true) },
  'splash-icon.png': {
    size: 1024,
    svg: `${defs}<clipPath id="sq"><rect x="112" y="112" width="800" height="800" rx="190"/></clipPath><g clip-path="url(#sq)">${background}</g>${place(0.82)}`,
  },
  'favicon.png': {
    size: 96,
    svg: `${defs}<clipPath id="fv"><rect width="1024" height="1024" rx="240"/></clipPath><g clip-path="url(#fv)">${background}</g>${place(1.02)}`,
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

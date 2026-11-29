/**
 * Renders the My Wallet icon set from SVG using the preinstalled Chromium.
 * Usage: node scripts/generate-icons.mjs
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Uses the globally available Playwright (not a project dependency).
const { chromium } = require('playwright');
import path from 'node:path';

const PEARL = '#F2EFE9';
const INK = '#1A1916';
const SAGE = '#8FA88C';
const CHAMPAGNE = '#CDB98F';

/** Keyhole centred on (cx, cy); `s` = 1 is about 32×66 units. */
const keyhole = (cx, cy, s, fill) => `
  <g transform="translate(${cx} ${cy}) scale(${s})" fill="${fill}">
    <circle cx="0" cy="-14" r="16"/>
    <path d="M-7 -4 h14 l6 34 q1 6 -5 6 h-16 q-6 0 -5 -6 z"/>
  </g>`;

const POCKET = 'M232 420 H420 Q512 500 604 420 H792 V744 Q792 820 716 820 H308 Q232 820 232 744 Z';
const STITCH = 'M268 456 H404 Q512 548 620 456 H756 V736 Q756 784 708 784 H316 Q268 784 268 736 Z';

/**
 * The Pocket mark in the 1024 box: an ink pocket with pearl stitching and a
 * champagne keyhole, holding a sage card. Same drawing as
 * src/components/brand/BrandLogo.tsx.
 */
const pocket = (mono = false) =>
  mono
    ? `
  <mask id="cut"><rect width="1024" height="1024" fill="#fff"/>
    <path d="${STITCH}" fill="none" stroke="#000" stroke-width="10" stroke-dasharray="16 14" stroke-linecap="round"/>
    ${keyhole(512, 680, 2.4, '#000')}
  </mask>
  <g fill="#FFFFFF">
    <g transform="rotate(-7 512 400)"><rect x="300" y="200" width="440" height="420" rx="44" fill-opacity="0.6"/></g>
    <path d="${POCKET}" mask="url(#cut)"/>
  </g>`
    : `
  <g transform="rotate(-7 512 400)">
    <rect x="300" y="200" width="440" height="420" rx="44" fill="${SAGE}"/>
    <rect x="344" y="250" width="110" height="80" rx="16" fill="#D7E1D2" opacity=".9"/>
  </g>
  <path d="${POCKET}" fill="${INK}" filter="url(#soft)"/>
  <path d="${STITCH}" fill="none" stroke="${PEARL}" stroke-width="5" stroke-dasharray="16 14" stroke-linecap="round" opacity=".35"/>
  ${keyhole(512, 680, 2.4, CHAMPAGNE)}`;

/** Centres the mark in the 1024 canvas at `scale` (1 = the size in the app icon). */
const place = (scale, mono = false) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -500)">${pocket(mono)}</g>`;

const defs = `
  <defs>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="20" stdDeviation="24" flood-color="${INK}" flood-opacity="0.2"/>
    </filter>
  </defs>`;

const background = `<rect width="1024" height="1024" fill="${PEARL}"/>`;
const icon = `${defs}${background}${place(1)}`;

const svgs = {
  'assets/icon.png': { size: 1024, svg: icon },
  'assets/android-icon-background.png': { size: 1024, svg: background },
  'assets/android-icon-foreground.png': { size: 1024, svg: `${defs}${place(0.72)}` },
  'assets/android-icon-monochrome.png': { size: 1024, svg: place(0.72, true) },
  'assets/splash-icon.png': {
    size: 1024,
    svg: `${defs}<rect x="112" y="112" width="800" height="800" rx="190" fill="${PEARL}"/>${place(0.8)}`,
  },
  'assets/favicon.png': {
    size: 96,
    svg: `${defs}<rect width="1024" height="1024" rx="240" fill="${PEARL}"/>${place(1.3)}`,
  },
  // Installed web app (manifest + apple-touch-icon). Maskable keeps the mark in the 80% safe zone.
  'public/icons/icon-180.png': { size: 180, svg: icon },
  'public/icons/icon-192.png': { size: 192, svg: icon },
  'public/icons/icon-512.png': { size: 512, svg: icon },
  'public/icons/maskable-512.png': { size: 512, svg: `${defs}${background}${place(0.8)}` },
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, { size, svg }] of Object.entries(svgs)) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${svg}</svg></body></html>`,
  );
  await page.locator('svg').screenshot({ path: path.resolve(file), omitBackground: true });
  console.log('wrote', file);
}
await browser.close();

/**
 * Renders the Hush icon set from SVG using the preinstalled Chromium.
 * Usage: node scripts/generate-icons.mjs
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Uses the globally available Playwright (not a project dependency).
const { chromium } = require('playwright');
import path from 'node:path';

const out = (f) => path.resolve('assets', f);

const keyhole = (fill = '#FFFFFF') => `
  <circle cx="512" cy="430" r="138" fill="${fill}"/>
  <path d="M452 512 L572 512 L601 724 Q606 768 562 768 L462 768 Q418 768 423 724 Z" fill="${fill}"/>`;

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4FB4FA"/>
      <stop offset="0.55" stop-color="#3CC6DC"/>
      <stop offset="1" stop-color="#3DDBB1"/>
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
      <feDropShadow dx="0" dy="22" stdDeviation="26" flood-color="#0E5E8C" flood-opacity="0.28"/>
    </filter>
  </defs>`;

const background = `
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <rect width="1024" height="1024" fill="url(#glowA)"/>
  <rect width="1024" height="1024" fill="url(#glowB)"/>
  <circle cx="512" cy="512" r="330" fill="#FFFFFF" fill-opacity="0.13"/>
  <circle cx="512" cy="512" r="250" fill="#FFFFFF" fill-opacity="0.12"/>`;

const sparkle = `<path d="M752 250 Q758 282 790 288 Q758 294 752 326 Q746 294 714 288 Q746 282 752 250 Z" fill="#FFFFFF" fill-opacity="0.9"/>`;

const svgs = {
  'icon.png': {
    size: 1024,
    svg: `${defs}${background}<g transform="translate(512 512) scale(0.86) translate(-512 -512)"><g filter="url(#soft)">${keyhole()}</g>${sparkle}</g>`,
  },
  'android-icon-background.png': { size: 1024, svg: `${defs}${background}` },
  'android-icon-foreground.png': {
    size: 1024,
    svg: `${defs}<g transform="translate(512 512) scale(0.72) translate(-512 -512)"><g filter="url(#soft)">${keyhole()}</g>${sparkle}</g>`,
  },
  'android-icon-monochrome.png': {
    size: 1024,
    svg: `<g transform="translate(512 512) scale(0.72) translate(-512 -512)">${keyhole('#FFFFFF')}</g>`,
  },
  'splash-icon.png': {
    size: 1024,
    svg: `${defs}<rect x="112" y="112" width="800" height="800" rx="240" fill="url(#bg)"/><rect x="112" y="112" width="800" height="800" rx="240" fill="url(#glowA)"/><g transform="translate(512 512) scale(0.78) translate(-512 -512)"><g filter="url(#soft)">${keyhole()}</g>${sparkle}</g>`,
  },
  'favicon.png': {
    size: 96,
    svg: `${defs}<rect width="1024" height="1024" rx="300" fill="url(#bg)"/>${keyhole()}`,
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

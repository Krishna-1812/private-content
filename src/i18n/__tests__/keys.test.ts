import fs from 'fs';
import path from 'path';

import en from '../locales/en';

/** Every file under src that can call t(). */
function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

function has(key: string): boolean {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return false;
    const obj = node as Record<string, unknown>;
    // i18next plurals: t('x', { count }) reads x_one / x_other.
    node = part in obj ? obj[part] : (obj[`${part}_other`] ?? obj[`${part}_one`]);
  }
  return node !== undefined;
}

describe('translations', () => {
  it('every literal t() key exists in English', () => {
    const root = path.join(__dirname, '..', '..');
    const missing: string[] = [];
    for (const file of sources(root)) {
      const text = fs.readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\bt\(\s*'([a-zA-Z][\w]*(?:\.[\w]+)+)'/g)) {
        const key = m[1] ?? '';
        if (!has(key)) missing.push(`${path.relative(root, file)}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

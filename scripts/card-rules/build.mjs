#!/usr/bin/env node
/**
 * Builds public/card-rules.json from scripts/card-rules/banks/*.mjs and checks
 * every rule against the taxonomy and the card catalogue.
 * Run: node scripts/card-rules/build.mjs
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALTERNATIVES, CATEGORIES, MERCHANTS, PORTALS } from './taxonomy.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const cats = new Set(CATEGORIES.map(([id]) => id));
const merchants = new Set(MERCHANTS.map(([id]) => id));
const portals = new Set(PORTALS.map(([id]) => id));
const catalogue = new Set(
  [...readFileSync(join(root, 'src/features/cards/catalog/data.ts'), 'utf8').matchAll(/id: "([a-z0-9-]+)", name:/g)].map((m) => m[1]),
);

const errors = [];
const err = (card, msg) => errors.push(`${card}: ${msg}`);
const PERIODS = new Set(['txn', 'day', 'month', 'statement', 'quarter', 'year']);

function checkMatch(card, where, on) {
  for (const c of on.categories ?? []) if (!cats.has(c)) err(card, `${where}: unknown category "${c}"`);
  for (const m of [...(on.merchants ?? []), ...(on.notMerchants ?? [])])
    if (!merchants.has(m)) err(card, `${where}: unknown merchant "${m}"`);
  if (on.via && !portals.has(on.via)) err(card, `${where}: unknown portal "${on.via}"`);
  if (on.channel && !['online', 'offline'].includes(on.channel)) err(card, `${where}: bad channel`);
}
function checkRate(card, where, r) {
  if (!r || ('pct' in r ? !(r.pct >= 0) : !(r.pts >= 0 && r.per > 0))) err(card, `${where}: bad rate ${JSON.stringify(r)}`);
}
function checkCap(card, where, c) {
  if (!c) return;
  if (!(c.max > 0) || !['pts', 'money'].includes(c.unit) || !PERIODS.has(c.per)) err(card, `${where}: bad cap ${JSON.stringify(c)}`);
}

const cards = [];
for (const f of readdirSync(join(here, 'banks')).filter((f) => f.endsWith('.mjs')).sort()) {
  const mod = await import(join(here, 'banks', f));
  for (const c of mod.default) {
    if (!catalogue.has(c.id)) err(c.id, 'not in the card catalogue');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.checked)) err(c.id, 'checked date');
    if (!c.sources?.length) err(c.id, 'no sources');
    if (!(c.unit?.usual >= 0)) err(c.id, 'unit.usual');
    for (const f of c.fuel?.merchants ?? []) if (!merchants.has(f)) err(c.id, `fuel: unknown merchant ${f}`);
    checkRate(c.id, 'base', c.base);
    const ids = new Set();
    for (const r of c.rules) {
      if (ids.has(r.id)) err(c.id, `duplicate rule ${r.id}`);
      ids.add(r.id);
      checkMatch(c.id, `rule ${r.id}`, r.on);
      checkRate(c.id, `rule ${r.id}`, r.rate);
      checkCap(c.id, `rule ${r.id}`, r.cap);
      if (r.group && !c.groups?.[r.group]) err(c.id, `rule ${r.id}: unknown group ${r.group}`);
      if (r.until && !/^\d{4}-\d{2}-\d{2}$/.test(r.until)) err(c.id, `rule ${r.id}: until date`);
      if (r.from && !/^\d{4}-\d{2}-\d{2}$/.test(r.from)) err(c.id, `rule ${r.id}: from date`);
    }
    for (const g of Object.values(c.groups ?? {})) checkCap(c.id, 'group', g);
    for (const b of c.baseCaps ?? []) (checkMatch(c.id, 'baseCap', b.on), checkCap(c.id, 'baseCap', b.cap));
    for (const o of c.offers ?? []) checkMatch(c.id, `offer ${o.id}`, o.on);
    for (const n of c.none) if (!cats.has(n)) err(c.id, `none: unknown category "${n}"`);
    cards.push(c);
  }
}
const seen = new Set();
for (const c of cards) (seen.has(c.id) && err(c.id, 'duplicate card'), seen.add(c.id));

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const body = {
  alternatives: ALTERNATIVES,
  categories: CATEGORIES.map(([id, label]) => ({ id, label })),
  merchants: MERCHANTS.map(([id, label, cat, aka]) => ({ id, label, cat, aka })),
  portals: PORTALS.map(([id, label, site]) => ({ id, label, site })),
  cards,
};
// `built` only moves when the rules change, so phones fetch a fix made later the same day
// and rebuilding without changes leaves the file as it was.
const hash = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 16);
const outPath = join(root, 'public/card-rules.json');
const prev = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : null;
const out = {
  version: cards.map((c) => c.checked).sort().at(-1),
  built: prev?.hash === hash ? prev.built : new Date().toISOString().slice(0, 19) + 'Z',
  hash,
  ...body,
};
writeFileSync(outPath, JSON.stringify(out));
console.log(`card-rules.json: ${cards.length} cards, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);

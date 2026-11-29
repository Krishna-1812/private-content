import Anthropic from '@anthropic-ai/sdk';

import type { Sql } from './db.ts';
import { HttpError } from './http.ts';

/**
 * The AI layer: Smart scan and Ask My Wallet, on Claude.
 *
 * The Anthropic API key lives only here, on the server (ANTHROPIC_API_KEY);
 * apps never see it. Requests come from signed-in friends who turned AI on.
 * Nothing sent to AI is stored: the server passes the request to Claude,
 * returns the answer and keeps only token counts, for the admin's spend view.
 *
 * Ask My Wallet runs its tools on the phone. Claude asks the phone to search
 * or open an item, and the phone answers with the non-secret details only;
 * passwords, PINs, CVVs and card numbers never leave it.
 */
export const AI_MODEL = 'claude-sonnet-5-5';
/** Bumped when the AI explanation in the app changes; friends agree again. */
export const AI_CONSENT_VERSION = 1;
/** Claude Sonnet 5.5 list prices, USD per million tokens (for the spend estimate). */
export const AI_PRICE = { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 };

const BETAS: Anthropic.AnthropicBeta[] = ['server-side-fallback-2026-07-01'];
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_B64 = 7_000_000; // ~5 MB of image
const MAX_ASK_BYTES = 400_000;

export function createAiClient(apiKey: string | undefined): Anthropic | null {
  if (!apiKey) return null;
  // ANTHROPIC_BASE_URL, when set, points the SDK elsewhere (the tests use a fake).
  return new Anthropic({ apiKey, timeout: 90_000, maxRetries: 2 });
}

type Usage = Pick<Anthropic.Beta.BetaUsage, 'input_tokens' | 'output_tokens'> & {
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

export async function logUsage(sql: Sql, userId: string, feature: 'scan' | 'ask', usage: Usage | undefined) {
  if (!usage) return;
  const n = (v: number | null | undefined) => Math.max(0, Math.round(Number(v) || 0));
  try {
    await sql`
      INSERT INTO ai_usage (user_id, feature, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)
      VALUES (${userId}, ${feature}, ${n(usage.input_tokens)}, ${n(usage.output_tokens)},
              ${n(usage.cache_read_input_tokens)}, ${n(usage.cache_creation_input_tokens)})`;
  } catch (e) {
    // The answer matters more than the spend counter.
    console.error('ai usage not recorded', e instanceof Error ? e.message : e);
  }
}

export const costUsd = (u: { input: number; output: number; cacheRead: number; cacheWrite: number }) =>
  (u.input * AI_PRICE.input +
    u.output * AI_PRICE.output +
    u.cacheRead * AI_PRICE.cacheRead +
    u.cacheWrite * AI_PRICE.cacheWrite) /
  1_000_000;

const refused = () =>
  new HttpError(422, 'The AI couldn’t help with this one. Try a different photo or question.');

// ── Smart scan ─────────────────────────────────────────────────────────────

export interface ScanTemplate {
  id: string;
  name: string;
  fields: { key: string; label: string; kind: string; options?: string[] }[];
}

export interface ScanInput {
  images: { data: string; mediaType: string }[];
  templates: ScanTemplate[];
  /** e.g. "en-IN": helps read dates written day-first or month-first. */
  locale?: string;
}

export interface ScanResult {
  readable: boolean;
  template: string;
  title: string;
  owner: string;
  fields: { key: string; value: string }[];
  notes: string;
}

const SCAN_SYSTEM = `You read photos of personal documents for My Wallet, a private vault app, and fill in the app's form for that document.

How to fill the form:
- Pick the one template that best matches the document. Use "custom" only when nothing else fits.
- Fill only fields of the chosen template, using its field keys. Copy values exactly as printed, keeping capitals and spacing of numbers.
- Leave out any field you can't read clearly. Never guess a digit or a date.
- Dates go in YYYY-MM-DD. Read day-first or month-first dates using the document's country and the person's locale.
- For a field with options, use one of its options exactly, or leave it out.
- Money: digits only, with the currency symbol if printed (for example "₹5,00,000").
- title: a short name for the item if it helps tell it apart (for example "Star Health family floater"); otherwise "".
- owner: the person's first name if the document belongs to a specific person; otherwise "".
- notes: one or two short lines with anything else worth keeping (for example cover details or a helpline); otherwise "".
- readable: false if the photo isn't a document or is too blurry to read; then leave fields empty.`;

function scanSchema(templates: ScanTemplate[]) {
  const keys = [...new Set(templates.flatMap((t) => t.fields.map((f) => f.key)))];
  return {
    type: 'object',
    additionalProperties: false,
    required: ['readable', 'template', 'title', 'owner', 'fields', 'notes'],
    properties: {
      readable: { type: 'boolean' },
      template: { type: 'string', enum: templates.map((t) => t.id) },
      title: { type: 'string' },
      owner: { type: 'string' },
      fields: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['key', 'value'],
          properties: { key: { type: 'string', enum: keys }, value: { type: 'string' } },
        },
      },
      notes: { type: 'string' },
    },
  };
}

function checkScanInput(body: Partial<ScanInput>): ScanInput {
  const images = Array.isArray(body.images) ? body.images : [];
  if (images.length < 1 || images.length > 2) throw new HttpError(400, 'Send one or two photos');
  for (const img of images) {
    if (typeof img?.data !== 'string' || img.data.length > MAX_IMAGE_B64 || !IMAGE_TYPES.has(img.mediaType))
      throw new HttpError(400, 'That photo is too large or not a JPEG, PNG or WebP');
  }
  const templates = Array.isArray(body.templates) ? body.templates : [];
  const ok = (s: unknown, max: number) => typeof s === 'string' && s.length > 0 && s.length <= max;
  if (
    templates.length < 1 ||
    templates.length > 100 ||
    !templates.every(
      (t) =>
        ok(t?.id, 60) &&
        ok(t?.name, 120) &&
        Array.isArray(t.fields) &&
        t.fields.length <= 40 &&
        t.fields.every(
          (f) =>
            ok(f?.key, 60) &&
            ok(f?.label, 120) &&
            ok(f?.kind, 20) &&
            (f.options === undefined || (Array.isArray(f.options) && f.options.every((o) => ok(o, 60)))),
        ),
    )
  )
    throw new HttpError(400, 'Bad template list');
  const locale = typeof body.locale === 'string' ? body.locale.slice(0, 20) : undefined;
  return { images: images.map((i) => ({ data: i.data, mediaType: i.mediaType })), templates, locale };
}

export async function scanDocument(ai: Anthropic, raw: unknown): Promise<{ result: ScanResult; usage: Usage }> {
  const input = checkScanInput((raw ?? {}) as Partial<ScanInput>);
  const catalogue = input.templates.map((t) => ({
    id: t.id,
    name: t.name,
    fields: t.fields.map((f) => ({ key: f.key, label: f.label, kind: f.kind, ...(f.options ? { options: f.options } : {}) })),
  }));
  const msg = await ai.beta.messages.create({
    model: AI_MODEL,
    max_tokens: 8000,
    betas: BETAS,
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: scanSchema(input.templates) } },
    system: [
      { type: 'text', text: SCAN_SYSTEM },
      // The template list only changes with the app version: cache it.
      { type: 'text', text: `Templates:\n${JSON.stringify(catalogue)}`, cache_control: { type: 'ephemeral' } },
    ],
    messages: [
      {
        role: 'user',
        content: [
          ...input.images.map(
            (img): Anthropic.Beta.BetaImageBlockParam => ({
              type: 'image',
              source: {
                type: 'base64',
                media_type: img.mediaType as 'image/jpeg' | 'image/png' | 'image/webp',
                data: img.data,
              },
            }),
          ),
          {
            type: 'text',
            text: `${input.images.length > 1 ? 'Front and back of one document.' : 'One document.'}${
              input.locale ? ` The person's locale is ${input.locale}.` : ''
            } Fill in the form.`,
          },
        ],
      },
    ],
  });
  if (msg.stop_reason === 'refusal') throw refused();
  if (msg.stop_reason === 'max_tokens') throw new HttpError(502, 'The AI ran out of room. Try again.');
  const text = msg.content.find((b) => b.type === 'text');
  let result: ScanResult;
  try {
    result = JSON.parse(text?.type === 'text' ? text.text : '') as ScanResult;
  } catch {
    throw new HttpError(502, 'The AI sent back something unreadable. Try again.');
  }
  return { result, usage: msg.usage };
}

// ── Ask My Wallet ──────────────────────────────────────────────────────────

const SECTIONS = ['all', 'cards', 'ids', 'passwords', 'bank', 'notes', 'medical', 'photos'];

const ASK_SYSTEM = `You are the assistant inside My Wallet, a private vault app. You answer the person's questions about the things they have saved: payment cards, IDs and documents, passwords, bank accounts, notes, medical details and photo albums.

You can't see the vault directly. Your tools run on the person's phone and return only what's safe to share:
- search_vault finds items by words; list_section lists a whole section; get_item opens one item; upcoming_expiries lists what expires soon.
- Secret values (passwords, PINs, CVVs, full card and account numbers, recovery words) are never sent to you. They appear as "[hidden]".

How to answer:
- Look things up with the tools before answering; don't rely on memory of earlier turns for details that could have changed.
- Point to items with [[item:ID]], using the item's id. The app turns this into a button that opens it.
- When the answer is a hidden value, write [[secret:ID:FIELD]] with the field key from get_item. The app shows the value on the phone, so never ask the person to type or paste it.
- If something isn't saved, say so plainly and suggest adding it.
- Keep it short and warm: a sentence or two, or a short list. Plain text only: no headings, tables or bold.
- Write dates like "12 Mar 2027" and say how far away they are when that helps.
- You may answer short general questions about documents, cards and staying safe online, but don't make up facts about the person's items.`;

const sectionProp = { type: 'string' as const, enum: SECTIONS };

const ASK_TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  {
    name: 'search_vault',
    description:
      'Search the vault for items whose names or details contain all the given words. Returns up to 20 matches with id, section, title and a short subtitle.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['query', 'section'],
      properties: {
        query: { type: 'string', description: 'A few words, e.g. "passport" or "hdfc"' },
        section: { ...sectionProp, description: 'Limit to one section, or "all"' },
      },
    },
  },
  {
    name: 'list_section',
    description: 'List every item in one section (or "all"), with id, section, title and subtitle. Up to 100 items.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['section'],
      properties: { section: sectionProp },
    },
  },
  {
    name: 'get_item',
    description:
      'Open one item by id and get its details. Secret values come back as "[hidden]" together with their field key, for use in [[secret:ID:FIELD]].',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['id'],
      properties: { id: { type: 'string' } },
    },
  },
  {
    name: 'upcoming_expiries',
    description: 'List documents and cards that expire (or expired) within the given number of days from today.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['within_days'],
      properties: { within_days: { type: 'integer', description: 'e.g. 30, 90 or 365' } },
    },
  },
];

function checkAskInput(raw: unknown): Anthropic.Beta.BetaMessageParam[] {
  const messages = (raw as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 80)
    throw new HttpError(400, 'Bad conversation');
  if (JSON.stringify(messages).length > MAX_ASK_BYTES)
    throw new HttpError(413, 'This conversation is too long. Start a new one.');
  for (const m of messages) {
    const ok =
      m &&
      typeof m === 'object' &&
      (m.role === 'user' || m.role === 'assistant') &&
      (typeof m.content === 'string' || Array.isArray(m.content));
    if (!ok) throw new HttpError(400, 'Bad conversation');
  }
  if (messages[0].role !== 'user' || messages[messages.length - 1].role !== 'user')
    throw new HttpError(400, 'Bad conversation');
  return messages as Anthropic.Beta.BetaMessageParam[];
}

export async function askWallet(
  ai: Anthropic,
  raw: unknown,
): Promise<{ content: Anthropic.Beta.BetaContentBlock[]; stopReason: string | null; usage: Usage }> {
  const messages = checkAskInput(raw);
  const msg = await ai.beta.messages.create({
    model: AI_MODEL,
    max_tokens: 8000,
    betas: BETAS,
    fallbacks: 'default',
    output_config: { effort: 'medium' },
    system: [{ type: 'text', text: ASK_SYSTEM }],
    tools: ASK_TOOLS,
    // Each round re-sends the conversation so far: cache it.
    cache_control: { type: 'ephemeral' },
    messages,
  });
  return { content: msg.content, stopReason: msg.stop_reason, usage: msg.usage };
}

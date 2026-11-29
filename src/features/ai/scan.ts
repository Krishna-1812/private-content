import type { AttachmentSource } from '@/features/docs/attachments';
import { emptyDoc, type DocData } from '@/features/docs/model';
import { DOC_TEMPLATES, getTemplate, isTemplateId } from '@/features/docs/templates';
import { deletePlaintext } from '@/features/media/sources';
import { DecodedImage } from '@/features/photos/renditions';
import type { Label } from '@/features/vault/search';

import { aiScan, type ScanReply, type ScanTemplateSpec } from './api';

/**
 * Smart scan: a photo of a document goes to the AI (through the My Wallet
 * server), which picks the template and reads the fields. The result only
 * fills in the editor; nothing is saved until the person checks it.
 */
const AI_LONG_EDGE = 1600;

/** Every document template with its field names, in the person's language. */
export function scanCatalogue(label: Label): ScanTemplateSpec[] {
  return DOC_TEMPLATES.map((t) => ({
    id: t.id,
    name: label(`docs.templates.${t.id}.name`),
    fields: t.fields.map((f) => ({
      key: f.key,
      label: label(`docs.fields.${f.key}`),
      kind: f.kind,
      ...(f.options ? { options: [...f.options] } : {}),
    })),
  }));
}

/** A smaller JPEG copy for the AI: enough to read, quicker and cheaper to send. */
export async function imageForAi(src: AttachmentSource): Promise<{ data: string; mediaType: string }> {
  if (src.kind !== 'image') throw new Error('Smart scan reads photos, not PDFs');
  const uri = 'base64' in src ? `data:${src.mime ?? 'image/jpeg'};base64,${src.base64}` : src.uri;
  const image = await DecodedImage.load(uri);
  try {
    const scale = Math.min(1, AI_LONG_EDGE / Math.max(image.width, image.height));
    const size = {
      width: Math.max(1, Math.round(image.width * scale)),
      height: Math.max(1, Math.round(image.height * scale)),
    };
    const out = await image.render(size, 0.82, true);
    deletePlaintext(out.uri);
    const data =
      out.base64 ??
      (await (async () => {
        // Web returns a blob/data URL instead of base64.
        const blob = await (await fetch(out.uri)).blob();
        const dataUrl: string = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        return dataUrl.replace(/^data:[^,]+,/, '');
      })());
    return { data: data.replace(/^data:[^,]+,/, ''), mediaType: 'image/jpeg' };
  } finally {
    image.release();
  }
}

/** Turns the AI's answer into a document draft, keeping only fields the template has. */
export function draftFromScan(reply: ScanReply): DocData {
  const template = isTemplateId(reply.template) ? reply.template : 'custom';
  const spec = getTemplate(template);
  const draft = emptyDoc(template);
  for (const { key, value } of reply.fields ?? []) {
    const field = spec.fields.find((f) => f.key === key);
    const v = (value ?? '').trim();
    if (!field || !v) continue;
    if (field.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) continue;
    if (field.kind === 'select' && !field.options?.includes(v)) continue;
    draft.fields[key] = field.maxLength ? v.slice(0, field.maxLength) : v;
  }
  draft.title = (reply.title ?? '').trim().slice(0, 80);
  draft.owner = (reply.owner ?? '').trim().slice(0, 40);
  draft.notes = (reply.notes ?? '').trim().slice(0, 1000);
  return draft;
}

export class UnreadableError extends Error {
  constructor() {
    super('The AI couldn’t read that photo. Try again in good light, with the whole document in view.');
    this.name = 'UnreadableError';
  }
}

/** Sends the photos (front, and back if any) and returns a filled-in draft. */
export async function smartScan(pages: AttachmentSource[], label: Label, locale?: string): Promise<DocData> {
  const images = await Promise.all(pages.slice(0, 2).map(imageForAi));
  const reply = await aiScan({ images, templates: scanCatalogue(label), locale });
  if (!reply.readable) throw new UnreadableError();
  return draftFromScan(reply);
}

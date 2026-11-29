import * as Print from 'expo-print';
import { Platform } from 'react-native';

import type { DocAttachment } from '@/features/docs/model';
import { decryptFromStoreBase64 } from '@/features/media/fileCrypto';
import { getMediaStore } from '@/features/media/mediaStore';
import { adoptTempFile } from '@/features/media/tempFiles';
import { currentVaultId } from '@/features/photos/library';
import { b64 } from '@/features/security/crypto/bytes';
import { withAutoLockSuspended } from '@/features/security/session';

import { chosenFields, type ShareKind, type ShareSpec } from './records';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const HERO: Record<ShareKind, [string, string]> = {
  card: ['#3B98F0', '#22B894'],
  doc: ['#4E6BD8', '#2B3F8C'],
  note: ['#F5A43C', '#E0628A'],
  medical: ['#FF7A8E', '#D9446A'],
};

export interface PdfImage {
  label: string;
  src: string;
}

/** A clean one-page summary of the chosen fields and scans. */
export function recordPdfHtml(
  spec: ShareSpec,
  selected: Set<string>,
  images: PdfImage[],
  labels: { sharedOn: string },
): string {
  const [a, b] = HERO[spec.kind];
  const rows = chosenFields(spec, selected)
    .map((f) =>
      f.bare
        ? `<div class="bare">${esc(f.value).replace(/\n/g, '<br/>')}</div>`
        : `<div class="row"><div class="k">${esc(f.label)}</div><div class="v">${esc(f.value).replace(/\n/g, '<br/>')}</div></div>`,
    )
    .join('');
  const scans = images
    .map((i) => `<figure><img src="${i.src}"/><figcaption>${esc(i.label)}</figcaption></figure>`)
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"/>
<style>
  @page { margin: 32px; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #0E2A3F; margin: 0; }
  .hero { border-radius: 22px; padding: 26px 28px; color: #fff; background: linear-gradient(135deg, ${a}, ${b}); }
  .hero small { text-transform: uppercase; letter-spacing: 1.6px; font-size: 11px; opacity: .85; font-weight: 700; }
  .hero h1 { margin: 6px 0 0; font-size: 28px; letter-spacing: -0.5px; }
  .card { margin-top: 18px; border: 1px solid #DCEFFD; background: #F7FBFE; border-radius: 18px; padding: 6px 20px; }
  .row { display: flex; gap: 18px; padding: 12px 0; border-bottom: 1px solid #E6F0F7; }
  .row:last-child { border-bottom: 0; }
  .k { width: 34%; color: #6B8499; font-size: 13px; }
  .v { flex: 1; font-size: 15px; font-weight: 600; word-break: break-word; }
  .bare { padding: 14px 0; font-size: 15px; line-height: 1.55; white-space: normal; }
  .scans { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 14px; }
  figure { margin: 0; width: calc(50% - 7px); break-inside: avoid; }
  figure:only-child { width: 72%; margin: 0 auto; }
  figure img { width: 100%; border-radius: 12px; border: 1px solid #DCEFFD; }
  figcaption { font-size: 11px; color: #6B8499; margin-top: 4px; text-align: center; }
  .foot { margin-top: 18px; font-size: 11px; color: #8AA0B3; text-align: center; }
</style></head><body>
  <div class="hero"><small>${esc(spec.subtitle)}</small><h1>${esc(spec.title)}</h1></div>
  ${rows ? `<div class="card">${rows}</div>` : ''}
  ${scans ? `<div class="scans">${scans}</div>` : ''}
  <div class="foot">${esc(labels.sharedOn)}</div>
</body></html>`;
}

/** Decrypts image scans into data URIs for the PDF (PDF attachments are shared as files instead). */
export async function scanImages(
  attachments: DocAttachment[],
  label: (a: DocAttachment) => string,
): Promise<PdfImage[]> {
  const store = await getMediaStore(currentVaultId());
  const out: PdfImage[] = [];
  for (const a of attachments) {
    if (a.kind !== 'image') continue;
    const ref = a.display ?? a.original;
    const data = await decryptFromStoreBase64({
      store,
      name: ref.file,
      fileId: ref.file,
      key: b64.decode(a.key),
    });
    out.push({ label: label(a), src: `data:${ref.mime};base64,${data}` });
  }
  return out;
}

/**
 * Renders the PDF to a short-lived file (release it after sharing). On web the
 * browser's print dialog opens instead ("Save as PDF"), and null is returned.
 */
export async function renderRecordPdf(html: string, fileName: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    await withAutoLockSuspended(() => Print.printAsync({ html }));
    return null;
  }
  const { uri } = await Print.printToFileAsync({ html });
  return adoptTempFile(uri, fileName);
}

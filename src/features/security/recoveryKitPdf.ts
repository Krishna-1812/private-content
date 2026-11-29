import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { qrPath } from '@/components/security/QrCode';
import i18n from '@/i18n';

import { phraseToQrPayload } from './crypto/recovery';
import { withAutoLockSuspended } from './session';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function recoveryKitHtml(words: string[], createdAt: Date): string {
  const t = i18n.t.bind(i18n);
  const { size, d } = qrPath(phraseToQrPayload(words));
  const cells = words
    .map(
      (w, i) =>
        `<div class="w"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${esc(w)}</span></div>`,
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"/>
<style>
  @page { margin: 36px; }
  body { font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1A1916; }
  .hero { border-radius: 22px; padding: 28px 30px; color: #fff;
          background: #1A1916; }
  .hero h1 { margin: 0; font-size: 28px; letter-spacing: -0.5px; }
  .hero p { margin: 6px 0 0; opacity: .9; font-size: 13px; }
  .intro { margin: 22px 0 16px; font-size: 14px; line-height: 1.5; color: #57534C; }
  .row { display: flex; gap: 24px; align-items: flex-start; }
  .grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .w { border: 1px solid #E2EAE4; background: #F2EFE9; border-radius: 12px; padding: 12px 14px; }
  .n { font-family: Menlo, monospace; color: #8B867C; font-size: 12px; margin-right: 10px; }
  .t { font-weight: 700; font-size: 17px; }
  .qr { width: 170px; text-align: center; font-size: 11px; color: #8B867C; }
  .howto { margin-top: 22px; font-size: 13px; color: #57534C; }
  .warn { margin-top: 14px; padding: 14px 16px; border-radius: 12px; background: #F4E2DE; color: #8F3B34; font-size: 13px; }
</style></head><body>
  <div class="hero"><h1>${esc(t('pdf.title'))}</h1><p>${esc(t('pdf.created', { date: createdAt.toDateString() }))}</p></div>
  <p class="intro">${esc(t('pdf.intro'))}</p>
  <div class="row">
    <div class="grid">${cells}</div>
    <div class="qr"><svg width="170" height="170" viewBox="-2 -2 ${size + 4} ${size + 4}"><rect x="-2" y="-2" width="${size + 4}" height="${size + 4}" fill="#fff"/><path d="${d}" fill="#1A1916"/></svg></div>
  </div>
  <p class="howto">${esc(t('pdf.howTo'))}</p>
  <div class="warn">${esc(t('pdf.warning'))}</div>
</body></html>`;
}

/** Renders the Recovery Kit to a PDF and opens the share sheet to save/print it. */
export async function shareRecoveryKitPdf(words: string[]): Promise<void> {
  const html = recoveryKitHtml(words, new Date());
  await withAutoLockSuspended(async () => {
    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return;
    }
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: i18n.t('pdf.title'),
    });
  });
}

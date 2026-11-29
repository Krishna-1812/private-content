import { Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog, toast } from '@/components/ui';
import type { DocAttachment } from '@/features/docs/model';
import { logActivity } from '@/features/security/activity';
import { attachmentFileName, shareAttachments } from '@/features/share/files';

interface Pending {
  a: DocAttachment;
  docTitle: string;
  label: string;
}

/**
 * Share one scan or PDF straight from where it's shown, after a quick
 * "this leaves the vault" check. Render `element` once.
 */
export function useAttachmentShare() {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Pending | null>(null);
  const [working, setWorking] = useState(false);

  const run = async () => {
    if (!pending) return;
    setWorking(true);
    try {
      const name = attachmentFileName(pending.a, pending.docTitle, pending.label);
      const outcome = await shareAttachments([{ a: pending.a, name }], { title: name });
      if (outcome === 'downloaded') toast(t('share.downloaded'));
      if (outcome !== 'cancelled') void logActivity('export', 'share:file');
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    } finally {
      setWorking(false);
      setPending(null);
    }
  };

  const element = (
    <ConfirmDialog
      visible={!!pending}
      icon={Share2}
      gradient="ids"
      title={t('share.confirmTitle')}
      body={t('share.confirmBody')}
      confirmLabel={t('share.send')}
      cancelLabel={t('common.cancel')}
      loading={working}
      onCancel={() => !working && setPending(null)}
      onConfirm={() => void run()}
    />
  );

  return {
    element,
    share: (a: DocAttachment, docTitle: string, label: string) => setPending({ a, docTitle, label }),
  };
}

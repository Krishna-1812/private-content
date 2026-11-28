import { FingerprintPattern, ScanFace, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useSession } from './session';

/** Human name ("Face ID", "Fingerprint"…) and icon for this phone's biometric. */
export function useBiometricLabel(): { label: string; icon: LucideIcon } {
  const { t } = useTranslation();
  const kind = useSession((s) => s.biometric.kind);
  const fallback = process.env.EXPO_OS === 'android' ? 'fingerprint' : 'faceId';
  const k = kind === 'none' ? fallback : kind;
  const icon = k === 'touchId' || k === 'fingerprint' ? FingerprintPattern : ScanFace;
  return { label: t(`biometric.${k}`), icon };
}

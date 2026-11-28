import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type BiometricKind = 'faceId' | 'touchId' | 'fingerprint' | 'face' | 'iris' | 'none';

export interface BiometricInfo {
  /** Hardware present and at least one biometric enrolled. */
  available: boolean;
  kind: BiometricKind;
  /** Why biometrics can't be used, when unavailable. */
  reason?: 'noHardware' | 'notEnrolled' | 'expoGo' | 'web';
}

/** Expo Go can't use Face ID-protected Keychain items (no NSFaceIDUsageDescription). */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export async function getBiometricInfo(): Promise<BiometricInfo> {
  if (Platform.OS === 'web') return { available: false, kind: 'none', reason: 'web' };
  try {
    const [hasHardware, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const T = LocalAuthentication.AuthenticationType;
    let kind: BiometricKind = 'none';
    if (types.includes(T.FACIAL_RECOGNITION)) kind = Platform.OS === 'ios' ? 'faceId' : 'face';
    else if (types.includes(T.FINGERPRINT)) kind = Platform.OS === 'ios' ? 'touchId' : 'fingerprint';
    else if (types.includes(T.IRIS)) kind = 'iris';

    if (!hasHardware) return { available: false, kind, reason: 'noHardware' };
    if (!enrolled) return { available: false, kind, reason: 'notEnrolled' };
    if (isExpoGo && Platform.OS === 'ios') return { available: false, kind, reason: 'expoGo' };
    const canStore = SecureStore.canUseBiometricAuthentication();
    return canStore ? { available: true, kind } : { available: false, kind, reason: 'notEnrolled' };
  } catch {
    return { available: false, kind: 'none', reason: 'noHardware' };
  }
}

/** A plain biometric check (used to confirm the user during onboarding). */
export async function confirmWithBiometrics(prompt: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    cancelLabel: 'Cancel',
    disableDeviceFallback: true,
    fallbackLabel: '',
    biometricsSecurityLevel: 'strong',
  });
  return result.success;
}

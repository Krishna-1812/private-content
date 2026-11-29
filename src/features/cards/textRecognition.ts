import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * On-device OCR (Apple Vision on iOS, ML Kit on Android) via the
 * expo-text-extractor native module. Looked up optionally, so Expo Go and
 * the web preview get a friendly "needs the My Wallet build" message, not a crash.
 */
interface TextExtractorModule {
  isSupported: boolean;
  extractTextFromImage(path: string): Promise<string[]>;
}

const native =
  Platform.OS === 'web' ? null : requireOptionalNativeModule<TextExtractorModule>('ExpoTextExtractor');

export const textRecognitionAvailable = !!native?.isSupported;

export async function recognizeText(uri: string): Promise<string[]> {
  if (!native) return [];
  return native.extractTextFromImage(uri.replace('file://', ''));
}

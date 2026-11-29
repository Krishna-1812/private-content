import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { CloudError, cloudBaseUrl } from './api';

/**
 * Google sign-in on Android, iPhone and Expo Go: the system's secure browser
 * sheet opens our server's Google start page and comes back to the app with a
 * one-time code (see server/src/google.ts).
 */
export async function googleCode(mode: 'user' | 'admin'): Promise<string> {
  const base = cloudBaseUrl();
  if (!base) throw new CloudError('Cloud copy isn’t set up in this version of the app', 0);
  const returnUrl = Linking.createURL('auth');
  const start = `${base}/api/auth/google/start?mode=${mode}&return=${encodeURIComponent(returnUrl)}`;
  const result = await WebBrowser.openAuthSessionAsync(start, returnUrl);
  if (result.type !== 'success') throw new CloudError('Google sign-in was cancelled', 0);
  const params = new URL(result.url.replace(/^[a-z]+:\/\/?/i, 'https://x/')).searchParams;
  const code = params.get('code');
  if (!code) throw new CloudError(params.get('error') ?? 'Google sign-in failed', 0);
  return code;
}

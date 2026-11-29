import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { getLocales } from 'expo-localization';
import { Dimensions, Platform } from 'react-native';

import { secureKV } from '@/features/security/adapters/secureKV';
import { randomId } from '@/features/security/crypto/random';

/** Describes this device for the analytics page. Nothing here identifies the person beyond their account. */
export interface DeviceInfo {
  id: string;
  platform: string;
  os: string | null;
  osVersion: string | null;
  model: string | null;
  appVersion: string | null;
  browser: string | null;
  screen: string;
  locale: string | null;
  timezone: string | null;
}

const DEVICE_KEY = 'mywallet.device-id.v1';

function webBrowser(ua: string): { browser: string; os: string; osVersion: string | null } {
  const os = /iPhone|iPad|iPod/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Other';
  const osVersion =
    /OS (\d+[_.]\d+)/.exec(ua)?.[1]?.replace('_', '.') ?? /Android (\d+(\.\d+)?)/.exec(ua)?.[1] ?? null;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /CriOS|Chrome\//.test(ua)
      ? 'Chrome'
      : /FxiOS|Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
  return { browser: standalone ? `${browser} (home screen)` : browser, os, osVersion };
}

let cached: DeviceInfo | null = null;

export async function deviceInfo(): Promise<DeviceInfo> {
  if (cached) return cached;
  let id = await secureKV.get(DEVICE_KEY).catch(() => null);
  if (!id) {
    id = randomId();
    await secureKV.set(DEVICE_KEY, id).catch(() => {});
  }
  const { width, height } = Dimensions.get('screen');
  const web =
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? webBrowser(navigator.userAgent) : null;
  cached = {
    id,
    platform: Platform.OS,
    os: web?.os ?? Device.osName ?? Platform.OS,
    osVersion: web?.osVersion ?? Device.osVersion ?? String(Platform.Version ?? ''),
    model: web ? null : (Device.modelName ?? null),
    appVersion: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null,
    browser: web?.browser ?? null,
    screen: `${Math.round(width)}x${Math.round(height)}`,
    locale: getLocales()[0]?.languageTag ?? null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
  };
  return cached;
}

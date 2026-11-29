import * as Brightness from 'expo-brightness';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/** While mounted: screen at full brightness and kept awake; both restored afterwards. */
export function useShowMode(tag: string) {
  useEffect(() => {
    let active = false;
    void activateKeepAwakeAsync(tag)
      .then(() => (active = true))
      .catch(() => {});
    return () => {
      if (active) void Promise.resolve(deactivateKeepAwake(tag)).catch(() => {});
    };
  }, [tag]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let previous: number | null = null;
    void Brightness.getBrightnessAsync()
      .then((b) => {
        previous = b;
        return Brightness.setBrightnessAsync(1);
      })
      .catch(() => {});
    return () => {
      if (previous !== null) void Brightness.setBrightnessAsync(previous).catch(() => {});
    };
  }, []);
}

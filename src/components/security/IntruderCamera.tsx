import { CameraView } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useImperativeHandle, useRef, type Ref } from 'react';
import { StyleSheet } from 'react-native';

import { deletePlaintext } from '@/features/media/sources';
import { b64 } from '@/features/security/crypto/bytes';
import { getVault } from '@/features/security/session';

export interface IntruderCameraHandle {
  /** Takes a front-camera photo, seals it to the activity-log key and returns its id. */
  capture(): Promise<string | null>;
}

/**
 * An invisible front camera on the lock screen. The photo is sealed with the
 * vault's public log key straight away, so it can be stored while My Wallet is
 * locked and only seen by you after unlocking. The temporary file is deleted.
 */
export function IntruderCamera({ ref }: { ref: Ref<IntruderCameraHandle> }) {
  const cam = useRef<CameraView>(null);
  const ready = useRef(false);

  useImperativeHandle(ref, () => ({
    async capture() {
      const camera = cam.current;
      if (!camera || !ready.current) return null;
      const temps: string[] = [];
      try {
        const shot = await camera.takePictureAsync({ quality: 0.5, shutterSound: false });
        if (!shot?.uri) return null;
        temps.push(shot.uri);
        const ctx = ImageManipulator.manipulate(shot.uri).resize({ width: 640 });
        const img = await ctx.renderAsync();
        const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
        img.release();
        ctx.release();
        temps.push(out.uri);
        if (!out.base64) return null;
        const { service } = await getVault();
        return await service.storeIntruderPhoto(b64.decode(out.base64));
      } catch {
        return null;
      } finally {
        temps.forEach(deletePlaintext);
      }
    },
  }));

  return (
    <CameraView
      ref={cam}
      facing="front"
      mute
      animateShutter={false}
      style={styles.cam}
      pointerEvents="none"
      onCameraReady={() => {
        ready.current = true;
      }}
    />
  );
}

const styles = StyleSheet.create({
  // Practically invisible, but a real preview so the camera actually runs.
  cam: { position: 'absolute', top: 0, left: 0, width: 4, height: 4, opacity: 0.02 },
});

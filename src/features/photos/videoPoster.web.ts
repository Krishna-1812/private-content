export interface Poster {
  uri: string;
  width: number;
  height: number;
  durationMs?: number | null;
}

/** Web: grab a frame with a <video> element and a canvas. */
export function makeVideoPoster(uri: string, durationMs: number | null): Promise<Poster> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = uri;
    const fail = () => reject(new Error('Could not read this video'));
    video.onerror = fail;
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.5, (durationMs ?? 1000) / 2000, video.duration || 0.5);
    };
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      const ctx = canvas.getContext('2d');
      if (!ctx) return fail();
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      resolve({
        uri: canvas.toDataURL('image/jpeg', 0.9),
        width: canvas.width,
        height: canvas.height,
        durationMs: Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : null,
      });
    };
  });
}

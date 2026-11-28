import { getThumbnailAsync } from 'expo-video-thumbnails';

export interface Poster {
  /** Temporary plaintext image — delete once encrypted. */
  uri: string;
  width: number;
  height: number;
  durationMs?: number | null;
}

/** A still frame from early in the video, used for its thumbnail and poster. */
export async function makeVideoPoster(uri: string, durationMs: number | null): Promise<Poster> {
  const time = durationMs && durationMs > 1500 ? 500 : 0;
  try {
    return await getThumbnailAsync(uri, { time, quality: 0.9 });
  } catch {
    return getThumbnailAsync(uri, { time: 0, quality: 0.9 });
  }
}

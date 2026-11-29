import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImageRef } from 'expo-image-manipulator';

/** Grid thumbnails: short edge in pixels (3 columns on a 3× phone). */
export const THUMB_SHORT_EDGE = 360;
const THUMB_LONG_CAP = 1080;
/** Viewer copy: long edge in pixels. Bigger photos get a lighter copy for fast swiping. */
export const DISPLAY_LONG_EDGE = 2560;

/** Formats every platform can show straight from a data URI. */
const DISPLAYABLE = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

export function needsDisplayCopy(width: number, height: number, mime: string): boolean {
  return Math.max(width, height) > DISPLAY_LONG_EDGE || !DISPLAYABLE.has(mime.toLowerCase());
}

/** Target size that fits `width × height` inside the limits (never upscales). */
export function fitThumb(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(
    1,
    THUMB_SHORT_EDGE / Math.min(width, height),
    THUMB_LONG_CAP / Math.max(width, height),
  );
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function fitDisplay(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, DISPLAY_LONG_EDGE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export interface Rendition {
  /** Temporary plaintext file — encrypt it, then delete it straight away. */
  uri: string;
  base64?: string;
  width: number;
  height: number;
}

/** A decoded image, loaded once and resized as many times as needed. */
export class DecodedImage {
  private constructor(private readonly ref: ImageRef) {}

  static async load(uri: string): Promise<DecodedImage> {
    const ctx = ImageManipulator.manipulate(uri);
    try {
      return new DecodedImage(await ctx.renderAsync());
    } finally {
      ctx.release();
    }
  }

  get width() {
    return this.ref.width;
  }
  get height() {
    return this.ref.height;
  }

  async render(
    size: { width: number; height: number },
    compress: number,
    base64 = false,
  ): Promise<Rendition> {
    const ctx = ImageManipulator.manipulate(this.ref).resize(size);
    try {
      const out = await ctx.renderAsync();
      try {
        const res = await out.saveAsync({ format: SaveFormat.JPEG, compress, base64 });
        return { uri: res.uri, base64: res.base64, width: res.width, height: res.height };
      } finally {
        out.release();
      }
    } finally {
      ctx.release();
    }
  }

  release() {
    this.ref.release();
  }
}

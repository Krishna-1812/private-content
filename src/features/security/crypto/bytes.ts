import { base64 } from '@scure/base';

const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

/** UTF-8 via the platform when available, with a spec-compliant JS fallback. */
export const utf8 = {
  encode(s: string): Uint8Array {
    if (encoder) return encoder.encode(s);
    const bin = unescape(encodeURIComponent(s));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
  decode(b: Uint8Array): string {
    if (decoder) return decoder.decode(b);
    let bin = '';
    for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]!);
    return decodeURIComponent(escape(bin));
  },
};

export const b64 = {
  encode: (b: Uint8Array): string => base64.encode(b),
  decode: (s: string): Uint8Array => base64.decode(s),
};

export function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/** Best-effort zeroing of key material we no longer need. */
export function wipe(...buffers: (Uint8Array | null | undefined)[]): void {
  for (const b of buffers) b?.fill(0);
}

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

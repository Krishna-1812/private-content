import type { IncomingMessage, ServerResponse } from 'node:http';

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const JSON_LIMIT = 8 * 1024 * 1024;

export function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, 'Too large'));
        req.destroy();
        return;
      }
      parts.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

export async function readJson<T>(req: IncomingMessage, limit = JSON_LIMIT): Promise<T> {
  try {
    return JSON.parse((await readBody(req, limit)).toString('utf8')) as T;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Bad JSON');
  }
}

export function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

export function redirect(res: ServerResponse, location: string) {
  res.writeHead(302, { location, 'cache-control': 'no-store' });
  res.end();
}

export const b64 = (s: unknown, max = 16 * 1024 * 1024): Buffer => {
  if (typeof s !== 'string' || s.length > max * 1.4) throw new HttpError(400, 'Bad bytes');
  return Buffer.from(s, 'base64');
};
export const str = (s: unknown, max = 200_000): string => {
  if (typeof s !== 'string' || !s.length || s.length > max) throw new HttpError(400, 'Bad field');
  return s;
};
export const num = (n: unknown): number => {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new HttpError(400, 'Bad number');
  return Math.round(n);
};
export const optStr = (s: unknown, max: number): string | null =>
  typeof s === 'string' && s.length ? s.slice(0, max) : null;

export function clientIp(req: IncomingMessage) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' ? fwd.split(',')[0]?.trim() : '') || req.socket.remoteAddress || '?';
}

export const bearer = (req: IncomingMessage) => {
  const auth = req.headers.authorization ?? '';
  return auth.startsWith('Bearer ') ? auth.slice(7) : '';
};

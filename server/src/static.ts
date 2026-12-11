import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * Serves the web app with strict security headers. The policy lets only this
 * site's own code run; the only outside call is the optional password breach
 * check. The cloud API is same-origin, so `connect-src 'self'` covers it.
 */
export const SECURITY_HEADERS: Record<string, string> = {
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.googleusercontent.com",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "connect-src 'self' data: blob: https://api.pwnedpasswords.com",
    "worker-src 'self'",
    "frame-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  'strict-transport-security': 'max-age=31536000',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(self), microphone=(self), geolocation=(), payment=()',
  'x-robots-tag': 'noindex, nofollow',
};

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.wasm']);

export function createStatic(root: string) {
  const gz = new Map<string, Buffer>();
  const index = join(root, 'index.html');

  return function serve(req: IncomingMessage, res: ServerResponse, urlPath: string) {
    let file = normalize(join(root, decodeURIComponent(urlPath)));
    const cardArt = urlPath.startsWith('/card-art/');
    const dataFile = cardArt || urlPath === '/card-rules.json';
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
      // A missing card picture or rules file is a plain 404, never the app's page.
      if (dataFile) {
        res.writeHead(404, SECURITY_HEADERS);
        return res.end('Not found');
      }
      file = index;
    }
    if (!existsSync(file)) {
      res.writeHead(404, SECURITY_HEADERS);
      return res.end('Not found');
    }
    const ext = extname(file);
    const headers: Record<string, string> = {
      ...SECURITY_HEADERS,
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': urlPath.startsWith('/_expo/static/')
        ? 'public, max-age=31536000, immutable'
        : cardArt
          ? 'public, max-age=86400'
          : 'no-cache',
      vary: 'accept-encoding',
    };
    if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
      let body = gz.get(file);
      if (!body) {
        body = gzipSync(readFileSync(file));
        if (file !== index) gz.set(file, body);
      }
      res.writeHead(200, { ...headers, 'content-encoding': 'gzip', 'content-length': String(body.length) });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    res.writeHead(200, { ...headers, 'content-length': String(statSync(file).size) });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  };
}

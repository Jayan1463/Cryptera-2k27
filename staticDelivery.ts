import express from 'express';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const versioned = 'public, max-age=31536000, immutable';
const artwork = 'public, max-age=86400';

function cacheControl(url: string) {
  if (url.startsWith('/assets/')) return versioned;
  if (/\.(glb|woff2|webp|png|mp3|jpg|svg)$/i.test(url)) return artwork;
  return 'no-cache';
}

function setSecurityHeaders(res: express.Response) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

// The production server runs against a fixed Vite build. Keep the hot files
// in memory and pay for compression once, before accepting connections.
export function staticDelivery(root: string) {
  const router = express.Router();
  router.use((_req, res, next) => {
    setSecurityHeaders(res);
    next();
  });
  const entries = new Map<string, Map<string, { bytes: Buffer; tag: string }>>();
  let remaining = 32 * 1024 * 1024;
  for (const file of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = join(file.parentPath, file.name);
    const url = '/' + relative(root, path).split(sep).join('/');
    if (url.split('/').some(part => part.startsWith('.'))) continue;
    if (!/\.(html|js|css|glb|woff2|webp|png|mp3|jpg|svg)$/i.test(url)) continue;
    if (statSync(path).size > remaining) continue;
    const source = readFileSync(path);
    const variants = new Map<string, { bytes: Buffer; tag: string }>();
    function add(encoding: string, bytes: Buffer) {
      if (bytes.length > remaining) return;
      remaining -= bytes.length;
      const tag = '"' + createHash('sha256').update(bytes).digest('base64url') + '"';
      variants.set(encoding, { bytes, tag });
    }
    add('identity', source);
    if (/\.(js|css|html|glb|svg)$/i.test(url) && source.length > 1024) {
      add('br', brotliCompressSync(source, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 8 },
      }));
      add('gzip', gzipSync(source));
    }
    entries.set(url, variants);
  }
  router.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || req.headers.range) return next();
    const url = req.path === '/' ? '/index.html' : req.path;
    const variants = entries.get(url);
    if (!variants) return next();
    // Browsers often list gzip first with equal weights. Prefer Brotli in
    // that case, but honour explicit quality weights and exclusions.
    const accept = req.headers['accept-encoding'] ?? '';
    const selected = variants.has('br') && !accept.includes(';') && req.acceptsEncodings('br')
      ? 'br'
      : req.acceptsEncodings(...variants.keys());
    if (!selected) {
      res.sendStatus(406);
      return;
    }
    const entry = variants.get(selected)!;
    res.type(extname(url)).set('ETag', entry.tag).set('Cache-Control', cacheControl(url));
    if (variants.size > 1) res.vary('Accept-Encoding');
    if (selected !== 'identity') res.set('Content-Encoding', selected);
    res.send(entry.bytes);
  });
  // Keep range requests (including audio seeking) and less common assets.
  router.use(express.static(root, {
    setHeaders(res, path) {
      res.setHeader('Cache-Control', cacheControl('/' + relative(root, path).split(sep).join('/')));
    },
  }));
  return router;
}

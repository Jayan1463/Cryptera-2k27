import { UTApi } from 'uploadthing/server';
import type { Env } from '../types';

export class ImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageUploadError';
  }
}

export async function validateAndUploadImage(
  env: Env,
  file: File,
  kind: 'qr' | 'receipt',
): Promise<{ url: string; key: string }> {
  const allowedTypes = new Set(['image/webp', 'image/png', 'image/jpeg']);
  if (!allowedTypes.has(file.type)) {
    throw new ImageUploadError('Only WebP, PNG, or JPEG images are allowed.');
  }

  const maxBytes = kind === 'qr' ? 250 * 1024 : 150 * 1024;
  if (file.size > maxBytes) {
    const limit = kind === 'qr' ? '250 KB' : '150 KB';
    throw new ImageUploadError(
      kind === 'receipt'
        ? `Receipt image must be ${limit} or smaller.`
        : `Image is too large. Compress the image below ${limit} before uploading.`,
    );
  }

  const utapi = new UTApi({
    token: env.UPLOADTHING_TOKEN,
    fetch: (url, init) => {
      if (init && 'cache' in init) delete init.cache;
      return fetch(url, init);
    },
  });
  const result = await utapi.uploadFiles(file);

  if (!('data' in result) || !result.data) {
    const message =
      'error' in result && result.error && 'message' in result.error
        ? String(result.error.message)
        : 'Image upload failed.';
    throw new ImageUploadError(message);
  }

  return { url: result.data.ufsUrl, key: result.data.key };
}

export async function deleteUploadedFile(env: Env, key: string): Promise<void> {
  if (!key) return;
  try {
    const utapi = new UTApi({
      token: env.UPLOADTHING_TOKEN,
      fetch: (url, init) => {
        if (init && 'cache' in init) delete init.cache;
        return fetch(url, init);
      },
    });
    await utapi.deleteFiles([key]);
  } catch {
    // Storage cleanup is best-effort and must not block D1 mutations.
  }
}

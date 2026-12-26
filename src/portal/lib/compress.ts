export type CompressKind = 'qr' | 'receipt';

export interface CompressionResult {
  file: File;
  originalKB: number;
  compressedKB: number;
}

function bytesToKB(bytes: number): number {
  return Number((bytes / 1024).toFixed(1));
}

async function decodeImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('The selected image could not be read.'));
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encodeWebP(
  canvas: HTMLCanvasElement,
  quality: number,
  name: string,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', quality),
  );
  if (!blob) throw new Error(`Could not compress ${name}.`);
  if (blob.type !== 'image/webp') {
    throw new Error('This browser does not support WebP compression.');
  }
  return blob;
}

export async function compressImage(
  file: File,
  kind: CompressKind,
): Promise<CompressionResult> {
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(file.type)) {
    throw new Error('Choose a WebP, PNG, or JPEG image.');
  }

  const image = await decodeImage(file);
  const sourceWidth = image.naturalWidth;
  const sourceHeight = image.naturalHeight;
  if (!sourceWidth || !sourceHeight) {
    throw new Error('The selected image has invalid dimensions.');
  }

  let width: number;
  let height: number;

  if (kind === 'qr') {
    const scale = Math.min(1, 800 / Math.max(sourceWidth, sourceHeight));
    width = Math.max(1, Math.round(sourceWidth * scale));
    height = Math.max(1, Math.round(sourceHeight * scale));
  } else {
    const scale = Math.min(1, 1080 / sourceWidth);
    width = Math.max(1, Math.round(sourceWidth * scale));
    height = Math.max(1, Math.round(sourceHeight * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {
    alpha: kind === 'receipt',
  });
  if (!context) throw new Error('Canvas compression is unavailable in this browser.');
  context.imageSmoothingEnabled = kind === 'receipt';
  context.imageSmoothingQuality = kind === 'receipt' ? 'medium' : 'high';
  context.drawImage(image, 0, 0, width, height);

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
  const limitBytes = kind === 'qr' ? 200 * 1024 : 250 * 1024;
  const qualities =
    kind === 'qr'
      ? [0.95, 0.92, 0.89, 0.86, 0.82, 0.78]
      : [0.82, 0.78, 0.74, 0.70, 0.66, 0.62, 0.58];

  let blob: Blob | null = null;
  let currentWidth = width;
  let currentHeight = height;

  for (let pass = 0; pass < 4 && !blob; pass += 1) {
    if (pass > 0) {
      currentWidth = Math.max(1, Math.round(width * Math.pow(0.9, pass)));
      currentHeight = Math.max(1, Math.round(height * Math.pow(0.9, pass)));
      canvas.width = currentWidth;
      canvas.height = currentHeight;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, currentWidth, currentHeight);
    }

    for (const quality of qualities) {
      const candidate = await encodeWebP(canvas, quality, file.name);
      if (candidate.size <= limitBytes) {
        blob = candidate;
        break;
      }
    }
  }

  if (!blob) throw new Error('The image could not be compressed to the size limit.');

  return {
    file: new File([blob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    }),
    originalKB: bytesToKB(file.size),
    compressedKB: bytesToKB(blob.size),
  };
}

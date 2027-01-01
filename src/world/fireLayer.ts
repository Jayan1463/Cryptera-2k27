import { cardFire } from './cardFire';

// Share one painter between the castle and gallery. Each shield can have
// only one pending frame, so a slow device never builds up stale work.
let worker: Worker | undefined;
let serial = 0;
let unsupported = typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined';
const receivers = new Map<number, (image: ImageBitmap) => void>();

function painter() {
  if (!worker && !unsupported) {
    try {
      worker = new Worker(new URL('./fire.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { id, bitmap } }) => {
        receivers.get(id)?.(bitmap);
        bitmap.close();
      };
      worker.onerror = () => {
        unsupported = true;
        worker?.terminate();
        worker = undefined;
      };
    } catch {
      unsupported = true;
    }
  }
  return worker;
}

export function fireLayer(canvas: HTMLCanvasElement, index: number, update?: () => void) {
  const context = canvas.getContext('2d')!;
  const id = ++serial;
  const { width, height } = canvas;
  let pending = false;
  let last = -1;
  let fallback: ReturnType<typeof cardFire> | undefined;
  receivers.set(id, bitmap => {
    pending = false;
    if (last === 0) return;
    context.globalCompositeOperation = 'copy';
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.drawImage(bitmap, 0, 0);
    update?.();
  });

  return {
    draw(time: number) {
      const frame = Math.floor(time * 30);
      if (last === frame) return;
      const thread = frame > 0 && painter();
      if (thread) {
        if (pending) return;
        pending = true;
        thread.postMessage({ id, index, width, height, time });
      } else {
        fallback ??= cardFire(context, index);
        fallback(time);
        update?.();
      }
      last = frame;
    },
    dispose() {
      receivers.delete(id);
      if (receivers.size) worker?.postMessage({ id });
      else {
        worker?.terminate();
        worker = undefined;
      }
    },
  };
}

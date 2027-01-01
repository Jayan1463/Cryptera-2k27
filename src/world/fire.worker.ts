import { cardFire } from './cardFire';

const layers = new Map<number, {
  canvas: OffscreenCanvas;
  draw: ReturnType<typeof cardFire>;
}>();

self.onmessage = ({ data: { id, index, width, height, time } }) => {
  if (time === undefined) {
    layers.delete(id);
    return;
  }
  let layer = layers.get(id);
  if (!layer) {
    const canvas = new OffscreenCanvas(width, height);
    layer = { canvas, draw: cardFire(canvas.getContext('2d')!, index) };
    layers.set(id, layer);
  }
  layer.draw(time);
  const bitmap = layer.canvas.transferToImageBitmap();
  self.postMessage({ id, bitmap }, { transfer: [bitmap] });
};

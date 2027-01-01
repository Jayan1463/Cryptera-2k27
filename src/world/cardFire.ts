// Each plume follows a cubic around an edge of the shield. The points run
// from the trailing end to the rising tip, in the card's 700 × 900 space.
const plumes = [
  [193, 513, 0, 556, 3, 398, 150, 312],
  [503, 501, 650, 447, 696, 336, 548, 308],
  [187, 795, 18, 747, 4, 664, 142, 594],
  [563, 267, 649, 208, 631, 131, 468, 86],
];

function spark(color: string) {
  const sprite = typeof document === 'undefined'
    ? new OffscreenCanvas(48, 48)
    : document.createElement('canvas');
  sprite.width = sprite.height = 48;
  const c = sprite.getContext('2d')!;
  const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, '#fff9d7');
  g.addColorStop(0.17, color);
  g.addColorStop(0.45, color + '78');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(0, 0, 48, 48);
  return sprite;
}

const { sin, cos, PI } = Math;
export function cardFire(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, index: number) {
  const flame = spark(['#ff3011', '#2187ff', '#50f471'][index]);
  const ember = (x: number, y: number, size: number, alpha: number) => {
    c.globalAlpha = alpha;
    c.drawImage(flame, x - size, y - size, size * 2, size * 2);
  };
  return (seconds: number) => {
    c.setTransform(c.canvas.width / 700, 0, 0, c.canvas.height / 900, 0, 0);
    c.globalCompositeOperation = 'lighter';
    c.clearRect(0, 0, 700, 900);
    const t = seconds + index * 1.83;
    plumes.forEach(([x0, y0, x1, y1, x2, y2, x3, y3], j) => {
      const phase = t * (0.42 + j * 0.035) + j * 0.37;
      // Advect the hot core and tongues of flame along the same current.
      for (let i = 0; i < 102; i++) {
        const u = (phase + i / 102) % 1;
        const v = 1 - u;
        const pulse = sin(PI * u);
        const roll = 2 * PI * (3 * u - phase * 2);
        const heat = 0.64 + 0.24 * sin(roll) + 0.12 * sin(roll * 3 + 1);
        const x =
          v * v * v * x0 +
          3 * v * v * u * x1 +
          3 * v * u * u * x2 +
          u * u * u * x3 +
          6 * sin(roll * 0.5) +
          4 * sin(roll * 2.6 + t);
        const y =
          v * v * v * y0 +
          3 * v * v * u * y1 +
          3 * v * u * u * y2 +
          u * u * u * y3 +
          9 * sin(roll * 0.4 + j) +
          4 * cos(roll * 1.4);
        const intensity = pulse * heat;
        ember(x, y, 25 + 13 * heat, 0.085 * intensity);
        ember(x, y, 7 + 6 * heat, 0.54 * intensity);
        // Hot gas curls away from the core, cools and sheds sparks.
        const age = (t * 1.35 + i * 0.618 + j * 0.29) % 1;
        const curl = sin(i * 31 + j + age * 5);
        const dx = age * (32 * curl + 20 * sin(i * 137));
        const dy = -age * (30 + 55 * age);
        ember(
          x + dx * 0.4,
          y + dy * 0.45,
          6 + 9 * (1 - age),
          intensity * (1 - age) * 0.72,
        );
        ember(x + dx, y + dy, 2 + 6 * (1 - age), pulse * (1 - age));
      }
    });
    // Loose embers lift from the rim, independent of the travelling plumes.
    for (let i = 0; i < 100; i++) {
      const age = (t * (0.31 + 0.13 * sin(i)) + i * 0.618) % 1;
      const side = i % 2 ? -1 : 1;
      const x =
        350 +
        side * (247 + age * (46 + 31 * sin(i * 37)) + 11 * cos(8 * age + i));
      const y = 700 - ((i * 229) % 460) - 203 * age;
      ember(x, y, 3 + 3 * (1 - age), sin(PI * age));
    }
  };
}

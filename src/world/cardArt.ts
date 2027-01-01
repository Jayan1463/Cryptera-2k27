// Silhouettes in the coordinates of the three original square portraits.
// Keep the source photographs intact and clip only the in-room card artwork.
const outlines = [
  'M-2 394 Q17 370 69 350 Q79 337 102 333 L120 303 Q123 297 132 294 L130 273 Q115 263 112 244 Q87 219 92 193 Q76 159 91 111 Q105 69 144 67 Q197 38 239 66 Q276 89 269 123 L271 166 L283 169 L278 207 L270 212 Q271 277 248 284 L275 322 Q334 338 379 366 Q405 386 421 426 H-2Z M272 187 L278 175 L275 202 L270 207Z',
  'M-2 331 Q9 273 31 262 L57 242 L71 231 L104 210 L119 190 Q104 183 104 161 L95 108 Q88 68 116 52 Q140 19 187 33 Q239 40 236 82 L230 101 L231 120 L224 130 Q224 184 200 194 L199 211 L216 222 Q267 230 268 296 L272 335 H-2Z',
  'M8 215 L18 174 Q23 144 48 132 L76 117 L86 116 L83 103 L80 94 L82 82 L73 78 L68 64 L78 62 L84 45 L91 30 Q120 20 137 35 Q149 46 145 70 L154 104 L138 106 L139 113 Q159 111 162 132 Q191 140 194 166 L202 215Z',
];
const palettes = [
  ['#520e38', '#ff6327', '#ffdd76', '#a12725', '#540f2b'],
  ['#080d40', '#2456c9', '#8beeff', '#283b87', '#090e3e'],
  ['#032e34', '#008a72', '#b7ffd4', '#0b6550', '#042832'],
];
const sparkle = 'M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1Z';

export function cardScene(
  c: CanvasRenderingContext2D,
  index: number,
  photo: HTMLImageElement,
) {
  const [night, mid, light, far, near] = palettes[index];
  const sky = c.createRadialGradient(406, 235, 25, 406, 235, 397);
  sky.addColorStop(0, light);
  sky.addColorStop(0.48, mid);
  sky.addColorStop(1, night);
  c.fillStyle = sky;
  c.fillRect(0, 0, 560, 560);
  // The same seed keeps the painted sky stable across visits.
  let seed = 517 + index;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (index === 2) {
    for (let i = 0; i < 22; i++) {
      const x = random() * 580;
      c.fillStyle = i % 3 ? '#002b3852' : '#021c317a';
      c.fill(
        new Path2D(
          `M${x} 0l-6 158 -55 109 55 -81 4 185h20l-12 -240 56 -95 -57 71 7 -107Z`,
        ),
      );
    }
    for (let i = 0; i < 14; i++) {
      const x = 350 + 206 * random();
      c.fillStyle = '#c8ffb02e';
      c.fill(new Path2D(`M${x} 0l-270 460 65 0 217 -460Z`));
    }
  } else {
    c.save();
    c.translate(423, 173);
    c.fillStyle = '#fffad4';
    c.shadowColor = light;
    c.shadowBlur = 28;
    c.beginPath();
    if (index === 1) {
      c.arc(0, 0, 72, 0.34, 4.55);
      c.arc(30, -25, 62, 3.98, 0.91, true);
    } else c.arc(0, 0, 72, 0, tau);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = '#fffad697';
    c.lineWidth = 2;
    for (const r of [86, 92, 144]) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    if (!index) {
      c.fillStyle = '#ffeca8ab';
      for (let i = 0; i < 48; i++) {
        c.rotate(tau / 48);
        c.fill(new Path2D(i % 4 ? 'M-2 95L0 131L2 95Z' : 'M-5 95L0 193L5 95Z'));
      }
    }
    c.restore();
    // Broken ridgelines with illuminated rock faces.
    for (let layer = 0; layer < 3; layer++) {
      for (let x = -20; x < 670; x += 55 + random() * 60) {
        const y = 239 + layer * 64 + random() * 101;
        c.save();
        c.translate(x, y);
        c.fillStyle = [far, near, night][layer];
        c.fill(
          new Path2D(
            'M-152 180L-72 64L-56 60L-32 20L-23 24L0 0L38 39L49 37L151 180Z',
          ),
        );
        c.fillStyle = light + '64';
        c.fill(new Path2D('M0 0L38 39L49 37L78 84L39 52L41 64L9 26L19 62Z'));
        c.restore();
      }
    }
  }
  c.save();
  c.translate(16, 26);
  const scale = 528 / photo.naturalWidth;
  c.scale(scale, scale);
  const outline = new Path2D(outlines[index]);
  c.fillStyle = light;
  c.shadowColor = light;
  c.shadowBlur = 26;
  c.fill(outline, 'evenodd');
  c.shadowBlur = 0;
  c.clip(outline, 'evenodd');
  c.drawImage(photo, 0, 0);
  c.restore();

  const fleck = new Path2D(
    index === 2
      ? 'M-1 0Q0 -1.25 1 0Q0 1 -1 0'
      : index
        ? sparkle
        : 'M-.3 0L0 -1L.3 0L0 1Z',
  );
  for (let i = 0; i < 100; i++) {
    const x = random() * 560,
      y = random() * 533;
    if (x > 87 && x < 402 && y < 427) continue;
    c.save();
    c.translate(x, y);
    c.rotate(index === 2 ? random() * 3 : index ? 0 : 0.5);
    const size = (index === 2 ? 16 : 11) * random() ** 3 + 2;
    c.scale(size, size);
    c.fillStyle = i % 3 ? light : '#fff9d7';
    c.fill(fleck);
    c.restore();
  }
}
const tau = 2 * Math.PI;

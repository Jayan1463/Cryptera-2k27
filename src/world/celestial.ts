import * as T from 'three';
import { paint } from './stone';

const tau = Math.PI * 2;
const gems = [
  ['#8c1f37', '#ff935e'],
  ['#174b96', '#8bdcff'],
  ['#17633b', '#89ffcb'],
];

// Engraving is baked once per seal. Only the brass rim and pendant need depth.
function enamel(index: number) {
  return paint(512, 512, (c) => {
    c.translate(256, 256);
    const [ink, light] = gems[index];
    const gold = c.createLinearGradient(-120, -190, 110, 170);
    ['#ae6525', '#fff2b6', '#d39445', '#fff4c8', '#b56a25'].forEach((v, i) =>
      gold.addColorStop(i / 4, v),
    );
    const ring = (radius: number, width: number) => {
      c.lineWidth = width;
      c.beginPath();
      c.arc(0, 0, radius, 0, tau);
      c.stroke();
    };
    const sky = c.createRadialGradient(0, -35, 8, 0, 0, 255);
    sky.addColorStop(0, light);
    sky.addColorStop(0.42, ink);
    sky.addColorStop(0.76, '#100e23');
    sky.addColorStop(1, ink);
    c.fillStyle = sky;
    c.fillRect(-256, -256, 512, 512);
    c.strokeStyle = c.fillStyle = gold;
    ring(246, 6);
    ring(220, 2);
    ring(192, 4);
    ring(182, 1);
    for (let j = 0; j < 120; j++) {
      c.rotate(tau / 120);
      c.fillRect(-1.4, -240, 2.8, j % 5 ? 7 : 16);
      if (j % 5 === 0) {
        c.beginPath();
        c.moveTo(0, -220);
        c.lineTo(6, -206);
        c.lineTo(0, -192);
        c.lineTo(-6, -206);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(0, -206);
        c.quadraticCurveTo(27, -180, 53.32, -199);
        c.stroke();
      }
    }
    c.fillStyle = '#fff4c8';
    for (let j = 0; j < 100; j++) {
      c.rotate(2.4);
      const r = 70 + ((j * 31) % 106);
      const k = j % 9 ? 1.5 : 3;
      c.fillRect(r, 0, k, k);
    }
    c.setTransform(1, 0, 0, 1, 256, 256);
    c.fillStyle = gold;
    c.shadowColor = '#100818';
    c.shadowBlur = 12;
    c.shadowOffsetY = 6;
    if (index === 0) {
      for (let j = 0; j < 16; j++) {
        c.rotate(tau / 16);
        c.beginPath();
        c.moveTo(-11, -82);
        c.lineTo(0, j % 2 ? -124 : -160);
        c.lineTo(11, -82);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.arc(0, 0, 68, 0, tau);
      c.fill();
      ring(76, 3);
    } else if (index === 1) {
      c.fill(
        new Path2D(
          'M 15 -130 A 133 133 0 1 0 131 23 A 111 111 0 0 1 15 -130 Z',
        ),
      );
      c.fill(
        new Path2D(
          'M 66 -130 Q 70 -75 116 -69 Q 70 -64 66 -10 Q 60 -64 16 -69 Q 60 -75 66 -130',
        ),
      );
    } else {
      // Both halves share a single curved midrib, ending in a tapered stem.
      const leaf = new Path2D(
        'M -83 80 C -146 3 -91 -76 -6 -84 Q 70 -92 108 -128 C 121 26 57 130 -83 80 Z',
      );
      c.fill(leaf);
      c.shadowBlur = c.shadowOffsetY = 0;
      c.save();
      c.clip(leaf);
      c.fillStyle = '#89471344';
      c.fill(new Path2D('M -84 83 Q 36 -4 92 -102 L 140 112 L -84 112 Z'));
      c.fillStyle = '#103929';
      c.fill(new Path2D(
        'M -94 79 Q 29 -2 92 -102 Q 45 -7 -76 92 Z ' +
        'M -50 58 Q -62 21 -49 -25 Q -51 21 -39 50 Z ' +
        'M -7 21 Q -13 -24 4 -55 Q -3 -20 2 13 Z ' +
        'M -42 57 Q 14 52 45 25 Q 7 44 -31 47 Z ' +
        'M 6 16 Q 53 9 76 -25 Q 49 2 16 6 Z',
      ));
      c.restore();
      c.fillStyle = gold;
      c.fill(new Path2D('M -121 129 Q -109 69 -9 22 Q -88 72 -109 131 Z'));
    }
  });
}

export function crest(
  group: T.Group,
  index: number,
  brass: T.Material,
  aura: T.Texture,
) {
  const face = new T.Mesh(
    new T.CircleGeometry(0.76, 72),
    new T.MeshBasicMaterial({
      map: enamel(index),
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  group.add(face);
  group.add(new T.Mesh(new T.TorusGeometry(0.77, 0.038, 8, 72), brass));
  const dial = new T.Group();
  dial.name = 'dial';
  group.add(dial);
  dial.add(new T.Mesh(new T.TorusGeometry(0.88, 0.012, 6, 72), brass));
  const gem = new T.MeshBasicMaterial({
    color: gems[index][1],
    toneMapped: false,
  });
  const stars = new T.InstancedMesh(new T.OctahedronGeometry(0.045), gem, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    stars.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationZ(a)
        .scale(new T.Vector3(1, i % 3 ? 1.2 : 2.4, 1))
        .setPosition(-0.88 * Math.sin(a), 0.88 * Math.cos(a), 0.02),
    );
  }
  dial.add(stars);
  const jewel = new T.Mesh(new T.OctahedronGeometry(0.095), gem);
  jewel.scale.y = 1.8;
  jewel.position.y = -1.12;
  group.add(jewel);
  // A billboard would intersect the tilted enamel. Keep the light parallel
  // to its rim and leave the centre open, even when viewed from the back.
  const halo = new T.Mesh(
    new T.RingGeometry(0.77, 1.38, 72),
    new T.MeshBasicMaterial({
      map: aura,
      color: gems[index][1],
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      side: T.DoubleSide,
    }),
  );
  halo.position.z = -0.04;
  halo.raycast = () => {};
  group.add(halo);
}

// A fixed star chart behind the independently floating instruments.
export function skyChart(parent: T.Group) {
  const map = paint(1024, 640, (c) => {
    const sky = c.createRadialGradient(512, 315, 40, 512, 315, 470);
    sky.addColorStop(0, '#090c27fa');
    sky.addColorStop(0.6, '#11102add');
    sky.addColorStop(1, '#10132600');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1024, 640);
    c.translate(512, 320);
    c.strokeStyle = '#ffda8c99';
    for (const r of [213, 226, 282, 286]) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    for (const angle of [-0.38, 0.38]) {
      c.beginPath();
      c.ellipse(0, 0, 390, 133, angle, 0, tau);
      c.stroke();
    }
    for (let i = 0; i < 360; i++) {
      c.rotate(tau / 360);
      c.fillStyle = '#f4cb80aa';
      c.fillRect(0, 214, 1, i % 10 ? 4 : 12);
    }
    c.fillStyle = '#fff0bb';
    for (let i = 0; i < 470; i++) {
      const x = Math.sin(i * 23.7) * 385,
        y = Math.sin(i * 6.17) * 286;
      const size = i % 13 ? 1.6 : 4;
      c.fillRect(x, y, size, size);
      if (i % 13 === 0) {
        c.fillRect(x + 1, y - 5, 1, 14);
        c.fillRect(x - 5, y + 1, 14, 1);
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fade = c.createLinearGradient(0, 0, 0, 640);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(0.24, 'black');
    fade.addColorStop(0.51, 'black');
    fade.addColorStop(0.72, 'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, 1024, 640);
  });
  const chart = new T.Mesh(
    new T.PlaneGeometry(14, 8.75),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  chart.position.set(0.9, 2, -5);
  parent.add(chart);
}

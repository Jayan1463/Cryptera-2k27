import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Masonry is batched by finish. The arch ribs, clustered piers and mouldings
// follow the same measured bays so adjoining chambers share a sight line.
export const pitch = 24,
  rise = 1.44;
export function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const surface = document.createElement('canvas');
  surface.width = w;
  surface.height = h;
  draw(surface.getContext('2d')!);
  const t = new T.CanvasTexture(surface);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function halo() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [x, a] of [
      [0, 1],
      [0.06, 0.67],
      [0.22, 0.25],
      [0.5, 0.07],
      [1, 0],
    ])
      g.addColorStop(x, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export function glass() {
  return paint(768, 768, (c) => {
    c.translate(384, 384);
    c.fillStyle = '#141c3a';
    c.fillRect(-384, -384, 768, 768);
    for (let j = 0; j < 12; j++) {
      const n = 8 * Math.ceil((j + 1) / 2);
      for (let k = 0; k < n; k++) {
        const a = ((k + (j % 2) * 0.5) / n) * Math.PI * 2,
          b = a + (Math.PI * 2) / n;
        c.beginPath();
        c.arc(0, 0, (j + 1) * 32, a, b);
        c.arc(0, 0, j * 32, b, a, true);
        c.closePath();
        c.fillStyle = [
          '#538cff',
          '#ffb958',
          '#bedfff',
          '#3555b5',
          '#fef4bb',
          '#54ccee',
          '#417fe0',
        ][(j * j + 3 * k + j * k) % 7];
        c.fill();
        c.lineWidth = 3;
        c.stroke();
      }
    }
    for (let a = 0; a < 16; a++) {
      c.rotate(Math.PI / 8);
      c.beginPath();
      c.moveTo(0, -52);
      c.bezierCurveTo(-63, -180, -50, -260, 0, -327);
      c.bezierCurveTo(50, -260, 63, -180, 0, -52);
      c.lineWidth = 12;
      c.strokeStyle = '#101830';
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = '#ffe2a8';
      c.stroke();
    }
  });
}
export function standard(flag: string) {
  return paint(384, 1024, (c) => {
    c.fillStyle = flag;
    c.fillRect(0, 0, 384, 1024);
    c.strokeStyle = '#e5bc71';
    c.lineWidth = 5;
    c.strokeRect(18, 18, 348, 990);
    c.lineWidth = 2;
    c.strokeRect(29, 28, 326, 966);
    c.translate(192, 390);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(0, 0, 80 + i * 12, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      c.rotate(Math.PI / 8);
      c.beginPath();
      c.moveTo(-16, -84);
      c.lineTo(0, i % 4 === 0 ? -158 : -119);
      c.lineTo(16, -84);
      c.stroke();
    }
    c.fillStyle = '#ffe4a8';
    c.font = '90px serif';
    c.textAlign = 'center';
    c.fillText('C', 0, 30);
    for (let y = 215; y < 516; y += 70) {
      c.beginPath();
      c.moveTo(0, y - 28);
      c.lineTo(14, y);
      c.lineTo(0, y + 28);
      c.lineTo(-14, y);
      c.closePath();
      c.fill();
    }
  });
}
function relief(segments: number) {
  const points = [
    [0, 0.66],
    [0.12, 0.66],
    [0.17, 0.56],
    [0.24, 0.54],
    [0.29, 0.58],
    [0.34, 0.45],
    [0.49, 0.41],
    [0.55, 0.49],
    [0.63, 0.48],
    [0.67, 0.38],
    [1, 0.34],
    [5.35, 0.34],
    [5.43, 0.42],
    [5.5, 0.44],
    [5.57, 0.39],
    [5.87, 0.58],
    [5.95, 0.58],
    [6, 0.71],
    [6.12, 0.71],
    [6.18, 0.55],
    [6.25, 0.55],
  ];
  return new T.LatheGeometry(
    points.map(([y, r]) => new T.Vector2(r, y)),
    segments,
  );
}
export function structure(phone = false) {
  const batches: Record<string, T.BufferGeometry[]> = {};
  // Each bay needs its own transformed vertices, but the profiles are identical.
  // Keep every arch and column, with fewer subdivisions on small screens.
  const pier = relief(phone ? 10 : 16);
  const ribs = new Map<string, T.TubeGeometry>();
  const copyProfile = (profile: T.BufferGeometry) =>
    new T.BufferGeometry().copy(profile);
  const emit = (
    type: string,
    g: T.BufferGeometry,
    x = 0,
    y = 0,
    z = 0,
    angle = 0,
    curved = false,
  ) => {
    g.rotateY(angle).translate(x, y, z);
    if (type === 'rock' || type === 'tile') {
      const { position: p, uv, normal: n } = g.attributes;
      const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i),
          Y = p.getY(i),
          Z = p.getZ(i);
        const floor = Math.abs(n.getY(i)) > 0.75;
        if (!curved)
          uv.setXY(
            i,
            (Math.abs(n.getX(i)) > 0.7 ? Z : X) / 3,
            (floor ? Z : Y) / 3,
          );
        else uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2);
        const edge = Math.max(0.21, 1 - Math.abs(X) * 0.085),
          occlusion = Math.min(1, 0.48 + Y * 0.34);
        const light = edge * occlusion * (floor ? 1.55 : 1);
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = light;
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
    }
    // Every source primitive is indexed. Preserve shared vertices through
    // the merge so crossing a doorway doesn't shade each corner six times.
    // Keep the ceiling and nearby side piers independently cullable. They
    // account for most of the masonry outside a portrait camera's view.
    const zone = y >= 5.4 && z >= -5 && z !== 0 ? 'upper'
      : Math.abs(x) >= 4 && z > 0 ? (x < 0 ? 'left' : 'right') : 'main';
    (batches[type + ':' + zone] ??= []).push(g);
  };
  const stone = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    type = 'rock',
  ) =>
    emit(
      type,
      new T.BoxGeometry(
        w,
        h,
        d,
        Math.ceil(w / 2),
        Math.ceil(h / 2),
        Math.ceil(d / 2),
      ),
      x,
      y,
      z,
    );
  function rib(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    r: number,
    turn = 0,
    material = 'rock',
  ) {
    for (const s of [-1, 1]) {
      const key = [s, width, height, r].join(',');
      let tube = ribs.get(key);
      if (!tube) {
        const curve = new T.CubicBezierCurve3(
          new T.Vector3(s * width, 0, 0),
          new T.Vector3(s * width, height * 0.44, 0),
          new T.Vector3(s * width * 0.56, height * 0.8, 0),
          new T.Vector3(0, height, 0),
        );
        tube = new T.TubeGeometry(curve, phone ? 10 : 18, r, phone ? 6 : 8);
        ribs.set(key, tube);
      }
      emit(material, copyProfile(tube), x, y, z, turn, true);
    }
  }
  stone(0, -0.21, 1, 14, 0.42, 22, 'tile');
  stone(0, 12.5, 0, 14, 0.6, 24);
  for (const s of [-1, 1]) {
    stone(s * 6.85, 6, 0, 0.6, 12, 24);
    for (const y of [0.3, 0.55, 5.8, 6, 10.9])
      stone(s * 6.52, y, 0, 0.38, 0.18, 24);
    for (const z of [-11, -5, 1, 7, 13]) {
      emit('rock', copyProfile(pier), s * 5, 0, z, 0, true);
      for (const offset of [-0.38, 0.38])
        emit('rock', copyProfile(pier).scale(0.39, 1, 0.39), s * 5 + offset, 0, z, 0, true);
      for (const h of [0.64, 5.46, 6.1])
        emit(
          'gold',
          new T.TorusGeometry(h === 6.1 ? 0.72 : 0.49, 0.038, 6, phone ? 16 : 24).rotateX(
            Math.PI / 2,
          ),
          s * 5,
          h,
          z,
        );
      if (z === 13) continue;
      rib(s * 5, 6, z + 3, 3, 3.9, 0.24, Math.PI / 2);
      rib(s * 5, 6, z + 3, 2.75, 3.5, 0.085, Math.PI / 2, 'gold');
      // Lancet window, mullions and quatrefoil.
      const shape = new T.Shape();
      shape.moveTo(-1.65, 0);
      shape.lineTo(-1.65, 4);
      shape.quadraticCurveTo(-1.65, 5.55, 0, 7);
      shape.quadraticCurveTo(1.65, 5.55, 1.65, 4);
      shape.lineTo(1.65, 0);
      const panel = new T.ShapeGeometry(shape);
      const uv = panel.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getX(i) * 0.2 + 0.5, uv.getY(i) / 8);
      emit('glass', panel, s * 6.47, 1.7, z + 3, Math.PI / 2);
      rib(s * 6.36, 5.7, z + 3, 1.68, 3, 0.16, Math.PI / 2);
      for (const offset of [-1.66, -0.55, 0.55, 1.66])
        stone(s * 6.34, 3.71, z + 3 + offset, 0.24, 4.18, 0.16);
      for (const offset of [-1.1, 0, 1.1])
        rib(s * 6.34, 5.75, z + 3 + offset, 0.54, 0.92, 0.074, Math.PI / 2);
      emit(
        'rock',
        new T.TorusGeometry(0.59, 0.085, 6, 24),
        s * 6.3,
        7.23,
        z + 3,
        Math.PI / 2,
      );
    }
  }
  for (const z of [-11, -5, 1, 7]) {
    rib(0, 6, z, 5, 6, 0.32);
    rib(0, 6, z, 4.68, 5.6, 0.12, 0, 'gold');
    for (const a of [-0.54, 0.54]) rib(0, 6, z + 3, Math.sqrt(34), 6, 0.15, a);
  }
  // Tiered processional stair and brass nosing.
  for (let i = 0; i < 10; i++) {
    const h = (rise * (i + 1)) / 10,
      z = -7.25 - i * 0.5;
    stone(0, h / 2, z, 13.4, h, 0.501, 'tile');
    stone(0, h + 0.015, z + 0.22, 5.9, 0.032, 0.038, 'gold');
    for (const s of [-1, 1]) stone(s * 3.3, h + 0.15, z, 0.5, 0.36, 0.5);
  }
  stone(0, rise - 0.16, -11.95, 13.4, 0.32, 0.1);
  for (const s of [-1, 1]) {
    stone(s * 4.13, 6, -11.96, 5.55, 12, 0.3);
    for (const d of [1.55, 1.83, 2.13])
      emit('rock', copyProfile(pier).scale(0.44, 0.68, 0.44), s * d, rise, -11.64, 0, true);
  }
  rib(0, 4.7, -11.62, 2.16, 2.05, 0.22);
  stone(0, 9.02, -11.96, 2.8, 6, 0.31);
  emit('glass', new T.CircleGeometry(2.64, 96), 0, 8.83, -11.58);
  for (const r of [0.42, 0.54, 2.19, 2.54, 2.68, 2.83])
    emit(
      r === 2.68 ? 'rock' : 'gold',
      new T.TorusGeometry(r, r === 2.68 ? 0.18 : 0.045, 8, phone ? 48 : 72),
      0,
      8.83,
      -11.48,
    );
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    emit(
      'rock',
      new T.TorusGeometry(0.41, 0.048, 6, phone ? 16 : 24),
      1.85 * Math.cos(a),
      8.83 + 1.85 * Math.sin(a),
      -11.42,
    );
  }
  const flag = new T.PlaneGeometry(1.58, 4.35, 32, phone ? 6 : 12);
  const pos = flag.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, 0.09 * Math.sin(x * 14) + 0.045 * Math.sin(x * 9));
    if (pos.getY(i) < -1)
      pos.setY(
        i,
        pos.getY(i) + (Math.abs(x) * 0.74 * (-pos.getY(i) - 1)) / 1.175,
      );
  }
  flag.computeVertexNormals();
  for (const s of [-1, 1])
    for (const z of [-10.6, -4.7, 1.4, 7.4]) {
      emit('flag', flag.clone(), s * 3.58, 4.25, z);
      stone(s * 3.58, 6.46, z, 2.04, 0.07, 0.07, 'gold');
    }
  return Object.entries(batches).map(([key, parts]) => {
    const geometry = mergeGeometries(parts);
    geometry.computeBoundingBox();
    return { finish: key.split(':')[0], geometry };
  });
}

import { SECTION_ORDER } from '../data/symposiumData';
import * as T from 'three';
import { paint } from './stone';
import type { Assets } from './rooms';

// Individual leather bindings use a single instanced draw across all stacks.
function stacks(parent: T.Group, assets: Assets, binding: T.Texture) {
  const map = paint(64, 256, (c) => {
    c.fillStyle = '#fff4da';
    c.fillRect(0, 0, 64, 256);
    c.globalAlpha = 0.7;
    c.drawImage(binding.image as HTMLImageElement, 0, 0, 44, 960, 0, 0, 64, 256);
    c.globalAlpha = 1;
    c.fillStyle = '#56341c';
    c.fillRect(6, 55, 52, 82);
    c.fillStyle = '#f6eab2';
    for (const y of [10, 16, 43, 48, 145, 150, 226, 239, 248])
      c.fillRect(0, y, 64, 4);
    for (const y of [68, 78, 88, 98, 118]) c.fillRect(12, y, 40, 3);
    c.font = '40px serif';
    c.fillText('✧', 10, 204);
  });
  const geo = new T.BoxGeometry(0.075, 0.289, 0.258, 4, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++)
    if (pos.getZ(i) > 0)
      pos.setZ(i, pos.getZ(i) + 0.009 * (1 - (pos.getX(i) / 0.038) ** 2));
  geo.computeVertexNormals();
  const spines = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ map }),
    12 * 5 * 16,
  );
  const book = new T.Object3D();
  let n = 0;
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++)
      for (let level = 0; level < 2; level++) {
        const rack = assets.shelf.scene.clone();
        rack.rotation.y = -side * k * 0.29;
        rack.position.set(
          side * (2.18 + k * 2.02),
          level * 3.31,
          -5.1 + k * k * 0.51,
        );
        rack.scale.setScalar(1.61);
        rack.updateMatrix();
        parent.add(rack);
        rack.userData.action = 'shelf';
        for (let row = 0; row < 5; row++)
          for (let i = 0; i < 16; i++) {
            const h =
              0.78 + 0.29 * Math.abs(Math.sin(i * 25 + row * 14 + level));
            book.position.set(
              -0.61 + 0.081 * i,
              0.088 + row * 0.395 + h * 0.145,
              0.12 + 0.024 * Math.sin(7 * n),
            );
            book.scale.y = h;
            book.updateMatrix();
            spines.setMatrixAt(n, rack.matrix.clone().multiply(book.matrix));
            spines.setColorAt(
              n,
              new T.Color(
                [
                  '#7f271b',
                  '#413947',
                  '#334834',
                  '#915139',
                  '#4f2826',
                  '#75603d',
                  '#763328',
                ][(n * 5 + Math.floor(n / 3)) % 7],
              ),
            );
            n++;
          }
      }
  spines.userData.action = 'shelf';
  parent.add(spines);
}
export function fittings(
  i: number,
  parent: T.Group,
  assets: Assets,
  gold: T.Material,
  binding: T.Texture,
  vellum: T.Texture,
) {
  if (i === 1) stacks(parent, assets, binding);
  if (SECTION_ORDER[i] === 'arena') {
    const squares = new T.InstancedMesh(
      new T.BoxGeometry(1.06, 0.025, 1.06),
      new T.MeshStandardMaterial({ roughness: 0.24 }),
      64,
    );
    for (let j = 0; j < 64; j++) {
      const x = j % 8,
        z = Math.floor(j / 8);
      squares.setMatrixAt(
        j,
        new T.Matrix4().makeTranslation(
          (x - 3.5) * 1.06,
          0.007,
          (z - 3.5) * 1.06 - 1,
        ),
      );
      squares.setColorAt(j, new T.Color((x + z) % 2 ? '#9a8682' : '#191523'));
    }
    squares.receiveShadow = true;
    parent.add(squares);
    for (const side of [-1, 1])
      for (let n = 0; n < 4; n++) {
        const piece = assets.chess.scene.children[[4, 2, 5, 3][n]].clone();
        const bounds = new T.Box3().setFromObject(piece);
        const holder = new T.Group();
        holder.position.set(3.4 * side, 0, -5 + n * 2.5);
        piece.position.y -= bounds.min.y;
        piece.position.x = piece.position.z = 0;
        holder.add(piece);
        holder.scale.setScalar(25);
        holder.userData.action = 'shelf';
        parent.add(holder);
      }
  }
  if (SECTION_ORDER[i] === 'lab') {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const r = 0.85 + 0.08 * j;
        const path = Array.from(
          { length: 96 },
          (_, k) =>
            new T.Vector3(
              s * (3.07 + r * Math.cos(k * 0.18)),
              0.3 + j * 0.45 + k * 0.023,
              -3.8 + r * Math.sin(k * 0.18),
            ),
        );
        const coil = new T.Mesh(
          new T.TubeGeometry(new T.CatmullRomCurve3(path), 96, 0.054, 7),
          gold,
        );
        parent.add(coil);
      }
      const tank = new T.Mesh(
        new T.LatheGeometry(
          [
            [0, 0],
            [0.85, 0],
            [0.96, 0.34],
            [0.96, 0.65],
            [0.74, 0.82],
            [0.69, 0.9],
            [0.67, 3.95],
            [0.84, 4.16],
            [0.83, 4.28],
            [0.37, 4.53],
            [0.19, 4.9],
            [0.2, 6.35],
          ].map(([x, y]) => new T.Vector2(x, y)),
          28,
        ),
        new T.MeshStandardMaterial({
          color: '#144855',
          emissive: '#045463',
          emissiveIntensity: 1.45,
          metalness: 0.2,
        }),
      );
      tank.position.set(3.08 * s, 0, -3.8);
      parent.add(tank);
      tank.userData.action = 'shelf';
    }
  }
  if (SECTION_ORDER[i] === 'oracle') {
    for (let k = 0; k < 11; k++) {
      const hoop = new T.Mesh(
        new T.TorusGeometry(2.1 + k * 0.33, 0.036, 7, 112),
        gold,
      );
      hoop.rotation.set(0.35 + k * 0.095, 0.24 * k, 0);
      hoop.position.set(1, 2.3, -5.6);
      parent.add(hoop);
    }
  }
  if (SECTION_ORDER[i] === 'register') {
    parent.add(postOwl());
    for (let k = 0; k < 18; k++) {
      const bird = new T.BufferGeometry();
      bird.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [
            0, 0, -0.6, 0, 0.12, 0.4, -0.56, 0.2, 0.36, 0, 0, -0.6, 0.56, 0.2,
            0.36, 0, 0.12, 0.4, 0, 0, -0.6, 0, -0.12, 0.34, 0, 0.12, 0.4,
          ],
          3,
        ),
      );
      bird.setAttribute(
        'uv',
        new T.Float32BufferAttribute(
          [
            0.5, 0.04, 0.5, 0.95, 0.05, 0.87, 0.5, 0.04, 0.95, 0.87, 0.5, 0.95,
            0.5, 0.04, 0.95, 0.87, 0.5, 0.95,
          ],
          2,
        ),
      );
      bird.computeVertexNormals();
      const letter = new T.Mesh(
        bird,
        new T.MeshStandardMaterial({ map: vellum, side: T.DoubleSide }),
      );
      letter.position.set(
        3.4 * Math.sin(k * 1.36),
        2 + k * 0.26,
        -2 + Math.cos(k * 1.36) * 2.8,
      );
      letter.rotation.y = k * 1.36;
      letter.rotation.z = Math.sin(k) * 0.45;
      letter.userData.action = 'shelf';
      parent.add(letter);
    }
  }
}

// The post owl banks along an oval above the letters, wings hinged at the shoulders.
function postOwl() {
  const owl = new T.Group();
  owl.name = 'post-owl';
  const sphere = new T.SphereGeometry(1, 12, 8);
  const down = new T.MeshStandardMaterial({ color: '#f4e3c8' });
  const mantle = new T.MeshStandardMaterial({ color: '#98684c' });
  const eyes = new T.MeshStandardMaterial({ color: '#20160e' });
  function shape(
    parent: T.Group,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = new T.Mesh(sphere, material);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    parent.add(o);
    return o;
  }
  shape(owl, mantle, 0, 0, -0.08, 0.22, 0.23, 0.46);
  shape(owl, down, 0, -0.09, 0, 0.195, 0.19, 0.38);
  shape(owl, mantle, 0, 0.1, 0.28, 0.26, 0.235, 0.22);
  shape(owl, eyes, 0, 0.046, 0.485, 0.03, 0.061, 0.035);
  for (const side of [-1, 1]) {
    shape(owl, down, 0.099 * side, 0.105, 0.43, 0.136, 0.158, 0.061);
    shape(owl, eyes, 0.095 * side, 0.12, 0.49, 0.044, 0.052, 0.023);
    const wing = new T.Group();
    wing.name = 'wing';
    wing.position.set(side * 0.145, 0.05, 0);
    owl.add(wing);
    shape(wing, mantle, side * 0.34, 0, 0, 0.42, 0.07, 0.25);
    for (let i = 0; i < 6; i++) {
      const feather = shape(
        wing,
        i % 2 ? down : mantle,
        side * (0.44 + 0.085 * i),
        0,
        -0.31 + i * 0.077,
        0.095,
        0.043,
        0.285,
      );
      feather.rotation.y = -side * (0.35 + i * 0.155);
    }
  }
  return owl;
}

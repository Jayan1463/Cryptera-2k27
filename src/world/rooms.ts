import { developerFrame, skyChart } from './celestial';
import { tour } from '../data/tour';
import { passScroll } from './passScroll';
import { fittings } from './fittings';
import { batchFittings } from './staticBatches';
import * as T from 'three';
import { paint, standard, structure, glass, halo, rise, pitch } from './stone';
import { FACULTY_PORTRAITS, SECTION_ORDER } from '../data/symposiumData';

import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { developers, group, volumes, eventDates, passes } from '../data/programme';
export const names = tour.map(room => room.title);
export const labels = tour.map(room => room.action);
export const colors = [
  '#651123',
  '#12574c',
  '#182e69',
  '#9f2527',
  '#125956',
  '#4a2876',
  '#7c431e',
  '#325469',
  '#373276',
];
export const accents = [
  '#83bdff',
  '#73ffde',
  '#92ccff',
  '#ff9567',
  '#72e8ff',
  '#c08bff',
  '#ffcf8a',
  '#76f4d0',
  '#96baff',
];
const libraryBooks = volumes.map((volume, index) => ({
  volume,
  id: 'volume-' + volume,
  code: ['I', 'II', 'III', 'IV'][index],
  title: volume + ' Events',
  description: group(volume).map(event => event.name).join(' · '),
  date: eventDates,
  mascotTip: 'Open this book to explore ' + group(volume).length + ' events.',
}));
export const items = (i: number) => SECTION_ORDER[i] === 'library' ? libraryBooks : [];
export type RoomItem = ReturnType<typeof items>[number];
export type Assets = Record<string, GLTF>;
const brass = new T.MeshStandardMaterial({
  color: 0xe7a94e,
  roughness: 0.36,
  metalness: 0.54,
});
const dark = new T.MeshStandardMaterial({ color: 0x281612, roughness: 0.5 });
function place<P extends T.Object3D>(
  parent: T.Object3D,
  node: P,
  x = 0,
  y = 0,
  z = 0,
  scale = 1,
) {
  node.position.set(x, y, z);
  node.scale.multiplyScalar(scale);
  parent.add(node);
  return node;
}
function lightmap(map: T.Texture, color: string) {
  return new T.SpriteMaterial({
    map,
    blending: T.AdditiveBlending,
    color,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}
function model(src: T.Object3D) {
  const o = src.clone();
  o.traverse((c) => {
    if (c instanceof T.Mesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return o;
}
export function castle(textures: T.Texture[], assets: Assets, phone: boolean) {
  const geometry = structure(phone),
    rose = glass(),
    aura = halo();
  const [stone, normal, tile, grain, vellum, binding, envelope] = textures;
  envelope.colorSpace =
    vellum.colorSpace =
    binding.colorSpace =
      T.SRGBColorSpace;
  for (const t of textures) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
  }
  stone.colorSpace = tile.colorSpace = T.SRGBColorSpace;
  const materials: Record<string, T.Material> = {
    rock: new T.MeshStandardMaterial({
      map: stone,
      color: 0xc6c4ca,
      normalMap: normal,
      roughness: 0.89,
      vertexColors: true,
    }),
    tile: new T.MeshStandardMaterial({
      map: tile,
      normalMap: grain,
      normalScale: new T.Vector2(0.4, 0.4),
      roughness: 0.34,
      vertexColors: true,
    }),
    gold: brass,
    glass: new T.MeshBasicMaterial({
      map: rose,
      color: new T.Color(1.25, 1.65, 2.6),
      side: T.DoubleSide,
    }),
  };
  const warm = lightmap(aura, '#ff9b39');
  const shade = new T.MeshBasicMaterial({
    map: aura,
    transparent: true,
    color: '#050102',
    opacity: 0.98,
    depthWrite: false,
  });
  const shadow = (
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
  ) => {
    place(
      p,
      new T.Mesh(new T.PlaneGeometry(r, r), shade),
      x,
      y + 0.018,
      z,
    ).rotation.x = -Math.PI / 2;
  };
  // Gently tapered wax and individual flame profiles in a suspended constellation.
  const wax = new T.LatheGeometry(
    [
      [0, 0],
      [0.048, 0],
      [0.055, 0.01],
      [0.055, 0.37],
      [0.052, 0.39],
      [0.028, 0.38],
      [0, 0.38],
    ].map(([x, y]) => new T.Vector2(x, y)),
    10,
  );
  const wick = new T.LatheGeometry(
    [
      [0, 0.39],
      [0.03, 0.415],
      [0.026, 0.455],
      [0.001, 0.54],
    ].map(([x, y]) => new T.Vector2(x, y)),
    8,
  );
  const waxFinish = new T.MeshStandardMaterial({
    color: 0xffc97e,
    emissive: 0xc4752c,
    emissiveIntensity: 0.46,
  });
  const wickFinish = new T.MeshBasicMaterial({ color: 0xfff4ab });
  function build(i: number) {
    const space = new T.Group(),
      wall = new T.Group(),
      props = new T.Group();
    space.add(wall, props);
    space.position.set(0, i * rise, -i * pitch);
    const tint = new T.Color(accents[i]);
    const glassMat = materials.glass.clone() as T.MeshBasicMaterial;
    glassMat.color.copy(tint).multiplyScalar(2.9);
    const cloth = new T.MeshStandardMaterial({
      map: standard(colors[i]),
      side: T.DoubleSide,
      roughness: 0.85,
      emissive: colors[i],
      emissiveIntensity: 0.18,
    });
    const masonry = geometry.map(({ finish: key, geometry: g }) => {
      const m = place(
        wall,
        new T.Mesh(
          g,
          key === 'flag' ? cloth : key === 'glass' ? glassMat : materials[key],
        ),
      );
      m.receiveShadow = true;
      return m;
    });
    const door = place(
      wall,
      model(assets.door.scene),
      0.06,
      rise,
      -11.58,
      1.48,
    );
    door.userData.action = 'door';
    const arch = new T.Shape();
    arch.moveTo(-1.46, 4.95);
    arch.lineTo(-1.46, 3.02);
    arch.quadraticCurveTo(0, 5.04, 1.46, 3.02);
    arch.lineTo(1.46, 4.95);
    place(
      wall,
      new T.Mesh(new T.ShapeGeometry(arch), materials.rock.clone()),
      0,
      rise,
      -11.87,
    ).material.vertexColors = false;
    const doors = ['left', 'right'].map((n, j) => {
      const leaf = door.getObjectByName('large_castle_door_' + n)!;
      const hinge = place(door, new T.Group(), j ? 0.896 : -0.987, 0, 0.02);
      leaf.rotation.y = 0;
      leaf.position.x = j ? -0.46 : 0.46;
      leaf.position.z = 0.01;
      hinge.add(leaf);
      return hinge;
    });
    place(
      wall,
      new T.Sprite(lightmap(aura, accents[i])),
      0,
      8.85,
      -11.07,
      15,
    ).material.opacity = 0.56;
    const torches: T.Object3D[] = [];
    for (const s of [-1, 1]) {
      for (const z of [-6.25, -2.4, 1.45, 5.5]) {
        const stick = place(
          wall,
          model(assets.candle.scene),
          s * 3.08,
          0,
          z,
          1.76,
        );
        stick.children[0].position.x = 0;
        stick.userData.action = 'light';
        torches.push(place(stick, new T.Sprite(warm), 0, 0.82, 0, 2.05));
        shadow(wall, s * 3.08, 0, z, 1.5);
      }
      for (const z of [-10.1, -4, 2]) {
        const st = place(
          wall,
          model(assets.statue.scene),
          s * 4.55,
          z < -7 ? rise : 0,
          z,
          1.32,
        );
        st.rotation.y = -s * 0.57;
        st.userData.action = 'statue';
      }
    }
    // Batch each candle component across the room. Keep transforms off
    // the scene graph so culled candles cost no matrix traversal or draws.
    const flames = Array.from({ length: 42 }, (_, j) => {
      const candle = new T.Object3D();
      candle.position.set(Math.sin(j * 15.177) * 3.91, 3.32 + ((j * 5.7) % 4.8),
        6.5 - ((j * 3.77) % 16));
      candle.scale.setScalar(0.53 + ((j * 7) % 10) * 0.06);
      return candle;
    });
    const bodies = new T.InstancedMesh(wax, waxFinish, flames.length);
    const tips = new T.InstancedMesh(wick, wickFinish, flames.length);
    const glow = new T.InstancedMesh(new T.PlaneGeometry(1.38, 1.38),
      new T.MeshBasicMaterial({ map: aura, color: warm.color, transparent: true,
        blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), flames.length);
    for (const batch of [bodies, tips, glow]) {
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.frustumCulled = false;
      wall.add(batch);
    }
    bodies.userData.action = tips.userData.action = 'light';
    const haloMatrix = new T.Matrix4();
    const bounds = new T.Sphere();
    function updateScenery(camera: T.Camera, lit: boolean, view: T.Frustum) {
      for (const mesh of masonry)
        mesh.visible = view.intersectsBox(mesh.geometry.boundingBox!);
      let count = 0;
      for (const flame of flames) {
        if (!flame.visible) continue;
        // Include the full billboard diagonal even when the wick is offscreen.
        bounds.center.set(0, .457 * flame.scale.y, 0)
          .applyQuaternion(flame.quaternion).add(flame.position);
        bounds.radius = flame.scale.y;
        if (!view.intersectsSphere(bounds)) continue;
        flame.updateMatrix();
        bodies.setMatrixAt(count, flame.matrix);
        if (lit) {
          tips.setMatrixAt(count, flame.matrix);
          glow.setMatrixAt(count, haloMatrix.compose(bounds.center, camera.quaternion, flame.scale));
        }
        count++;
      }
      bodies.visible = count > 0;
      tips.visible = glow.visible = lit && count > 0;
      bodies.count = tips.count = glow.count = count;
      if (!count) return;
      bodies.boundingSphere = tips.boundingSphere = null;
      bodies.instanceMatrix.needsUpdate = true;
      if (lit) tips.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
    }
    const covers: T.Mesh<T.PlaneGeometry>[] = [];
    const icons: T.Group[] = [];
    function icon(j: number, x: number, y: number, z: number) {
      const obj = place(props, new T.Group(), x, y, z);
      obj.userData = { action: 'item', j };
      icons[j] = obj;
      return obj;
    }
    const tables = (x: number, z: number, k: number) => {
      place(props, model(assets.desk.scene), x, 0, z, k);
      shadow(props, x, 0, z, k * 3);
    };
    fittings(i, props, assets, brass, binding, vellum, phone);
    if (SECTION_ORDER[i] === 'pass') {
      passes.forEach((_, j) => {
        const x = (j - 1) * 1.65;
        passScroll(icon(j, x, 1.62, 0), j, vellum, brass);
        shadow(props, x, 0, 0, 1.8);
      });
    }
    if (i === 1) {
      for (let j = 0; j < libraryBooks.length; j++) {
        const book = icon(j, (j - 1.5) * 1.16, 1.6, 0.2);
        const cover = place(
          book,
          model(assets.books.scene.children[j % 3]),
          0,
          0,
          0,
          5.7,
        );
        cover.rotation.y = -Math.PI * 0.46;
        // Match the binding to the 0.93 x 1.35 model and pivot at its spine.
        const hinge = place(book, new T.Group(), -0.46, 0, 0.145);
        hinge.name = 'hinged-cover';
        const page = place(
          book,
          new T.Mesh(
            new T.PlaneGeometry(0.86, 1.27),
            new T.MeshStandardMaterial({
              roughness: 0.94,
              map: paint(384, 600, (c) => {
                c.fillStyle = '#dab379';
                c.fillRect(0, 0, 384, 600);
                c.drawImage(vellum.image as HTMLImageElement, 0, 0, 384, 600);
                c.fillStyle = '#55220d';
                c.textAlign = 'center';
                c.font = 'bold 24px serif';
                const event = items(i)[j];
                c.fillText(event.code, 192, 97);
                c.font = 'italic 21px serif';
                c.fillText(event.title, 192, 137, 285);
                c.font = '18px serif';
                c.textAlign = 'left';
                let line = '',
                  y = 192;
                for (const word of event.description.split(' ')) {
                  if (c.measureText(line + word).width > 288) {
                    c.fillText(line, 48, y);
                    y += 25;
                    line = '';
                  }
                  line += word + ' ';
                }
                c.fillText(line, 48, y);
                c.textAlign = 'center';
                c.fillText(event.date, 192, 519, 275);
              }),
            }),
          ),
          0,
          0,
          0.122,
        );
        page.rotation.y = 0.11;
        const plate = place(
          hinge,
          new T.Mesh(
            new T.PlaneGeometry(0.92, 1.35),
            new T.MeshStandardMaterial({
              map: paint(384, 600, (c) => {
                c.drawImage(binding.image as HTMLImageElement, 0, 0, 384, 600);
                c.fillStyle = ['#752116', '#0d4a31', '#142f65', '#572081'][j];
                c.globalCompositeOperation = 'color';
                c.globalAlpha = 0.92;
                c.fillRect(0, 0, 384, 600);
                c.globalCompositeOperation = 'source-over';
                c.globalAlpha = 1;
                c.fillStyle = '#ffdf94';
                c.textAlign = 'center';
                c.font = '92px serif';
                c.fillText(['✧', '☽', '✵', '♛'][j], 192, 162);
              }),
              side: T.DoubleSide,
            }),
          ),
          0.46,
          0,
          0,
        );
        plate.rotation.y = 0.11;
        covers.push(plate);
      }
    }
    if (SECTION_ORDER[i] === 'lab') {
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 1.53;
        tables(x, 0, 1.04);
        const bottle = icon(j, x, 1.27, 0),
          hue = ['#20ffcc', '#ff5b3e', '#bb68ff'][j];
        const lathe = (p: number[][], m: T.Material) =>
          place(
            bottle,
            new T.Mesh(
              new T.LatheGeometry(
                p.map(([x, y]) => new T.Vector2(x, y)),
                40,
              ),
              m,
            ),
          );
        lathe(
          [
            [0, -0.45],
            [0.25, -0.45],
            [0.35, -0.36],
            [0.38, -0.18],
            [0.36, -0.04],
            [0.24, 0.09],
            [0.11, 0.18],
            [0.105, 0.46],
            [0.17, 0.48],
            [0.17, 0.56],
            [0.08, 0.56],
            [0.08, 0.4],
          ],
          new T.MeshPhysicalMaterial({
            transparent: true,
            opacity: 0.37,
            roughness: 0.12,
            color: hue,
            side: T.DoubleSide,
            depthWrite: false,
          }),
        );
        lathe(
          [
            [0, -0.44],
            [0.24, -0.44],
            [0.34, -0.35],
            [0.37, -0.18],
            [0.36, -0.09],
            [0, -0.09],
          ],
          new T.MeshStandardMaterial({
            color: hue,
            emissive: hue,
            emissiveIntensity: 0.71,
          }),
        );
        lathe(
          [
            [0.11, 0.19],
            [0.134, 0.21],
            [0.132, 0.25],
            [0.11, 0.26],
            [0.104, 0.53],
            [0.14, 0.6],
            [0.13, 0.68],
            [0, 0.68],
          ],
          brass,
        );
        place(bottle, new T.Sprite(lightmap(aura, hue)), 0, -0.2, 0, 2.8);
      }
    }
    if (SECTION_ORDER[i] === 'sponsors') {
      const shield = icon(0, 0, 1.9, 0);
      const outline = new T.Shape();
      outline.moveTo(-0.93, 1);
      outline.lineTo(0.93, 1);
      outline.bezierCurveTo(0.93, -0.5, 0.83, -0.72, 0, -1.18);
      outline.bezierCurveTo(-0.83, -0.72, -0.93, -0.5, -0.93, 1);
      const rim = new T.ExtrudeGeometry(outline, {
        depth: 0.08, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 2,
      });
      place(shield, new T.Mesh(rim, brass));
      place(shield, new T.Mesh(new T.ShapeGeometry(outline), cloth), 0, 0, 0.12, 0.93);
      const crown = new T.Shape();
      crown.moveTo(-0.57, 0.48);
      for (const [x, y] of [[-0.28, 0.12], [0, 0.59], [0.28, 0.12], [0.57, 0.48],
        [0.42, -0.18], [-0.42, -0.18]]) crown.lineTo(x, y);
      crown.closePath();
      place(shield, new T.Mesh(new T.ShapeGeometry(crown), brass), 0, 0, 0.14);
      place(shield, new T.Mesh(new T.BoxGeometry(0.84, 0.08, 0.04), brass), 0, -0.3, 0.17);
    }
    if (SECTION_ORDER[i] === 'developers') {
      skyChart(props);
      developers.forEach((_, j) => {
        const frame = icon(j, (j - 1) * 1.96, j === 1 ? 1.88 : 1.28, 0);
        developerFrame(frame, j);
      });
    }
    if (SECTION_ORDER[i] === 'owl-tower') {
      FACULTY_PORTRAITS.forEach((person, j) => {
        const frame = icon(j, (j - 1) * 1.4, 1.7, -0.35);
        const tex = paint(384, 540, (c) => {
          c.fillStyle = '#191022';
          c.fillRect(0, 0, 384, 540);
          c.strokeStyle = c.fillStyle = '#ecd2a1';
          c.lineWidth = 6;
          c.strokeRect(14, 14, 356, 512);
          c.beginPath();
          c.ellipse(192, 213, 122, 162, 0, 0, 7);
          c.stroke();
          c.textAlign = 'center';
          c.font = '82px serif';
          c.fillText(['✧', '✵', '☽'][j], 192, 241);
          c.font = '32px serif';
          c.fillText(person.role, 192, 455, 322);
        });
        place(
          frame,
          new T.Mesh(
            new T.PlaneGeometry(1.14, 1.63),
            new T.MeshBasicMaterial({ map: tex }),
          ),
        );
        for (const s of [-1, 1]) {
          place(
            frame,
            new T.Mesh(new T.BoxGeometry(0.08, 1.73, 0.12), brass),
            s * 0.59,
            0,
            0,
          );
          place(
            frame,
            new T.Mesh(new T.BoxGeometry(1.25, 0.08, 0.12), brass),
            0,
            s * 0.83,
            0,
          );
        }
      });
    }
    if (SECTION_ORDER[i] === 'register' || SECTION_ORDER[i] === 'contact') {
      tables(1, 0, 1.6);
      const letter = icon(0, 1, 1.65, 0);
      // Match the physical invitation, including the irregular flap and wax seal.
      const sheet = new T.PlaneGeometry(1.58, 0.91, 16, 6);
      const vertices = sheet.attributes.position;
      for (let k = 0; k < vertices.count; k++) {
        const x = vertices.getX(k),
          y = vertices.getY(k);
        vertices.setZ(
          k,
          0.035 * x * x + 0.04 * Math.exp(-18 * (x * x + y * y)),
        );
      }
      sheet.computeVertexNormals();
      place(
        letter,
        new T.Mesh(
          sheet,
          new T.MeshStandardMaterial({
            map: envelope,
            alphaTest: 0.45,
            side: T.DoubleSide,
            roughness: 0.8,
          }),
        ),
      );
    }
    return {
      space,
      updateWall: batchFittings(wall),
      updateShelves: i === 1 ? batchFittings(props) : undefined,
      doors,
      flames,
      updateScenery,
      icons,
      covers,
      torches,
      props,
      cloth,
      glassMat,
    };
  }
  return { build, shadow, aura };
}

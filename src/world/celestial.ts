import * as T from 'three';
import { portraits } from '../data/developerPortraits';
import { cardHeight, cardWidth, drawCard } from './cardArt';
import { fireLayer } from './fireLayer';
import { paint } from './stone';

const tau = Math.PI * 2;
export const portraitWidth = 1.87;

export function developerFrame(group: T.Group, index: number) {
  const texture = paint(cardWidth, cardHeight, (c) => drawCard(c, index));
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.anisotropy = 8;
  const frame = new T.Mesh(
    new T.PlaneGeometry(portraitWidth * cardWidth / 560, portraitWidth * cardHeight / 560),
    new T.MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  // Confine the hover reflection to the gilded details.
  const reflection = { value: new T.Vector3() };
  group.userData.reflection = reflection.value;
  frame.material.onBeforeCompile = shader => {
    shader.uniforms.reflection = reflection;
    shader.fragmentShader = 'uniform vec3 reflection;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec2 pixel = vec2(vMapUv.x, 1. - vMapUv.y) * vec2(${cardWidth}., ${cardHeight}.);
       float frame = step(226., abs(pixel.x - 350.));
       float detail = max(frame, max(step(pixel.y, 65.), step(510., pixel.y)));
       float foil = detail * smoothstep(.22, .64, diffuseColor.r);
       float sweep = vMapUv.x + .4 * vMapUv.y;
       float angle = sweep - .7 - reflection.x - reflection.y * .6;
       vec3 prism = .55 + .45 * cos(12. * angle + vec3(0., 2., 4.));
       outgoingLight += foil * prism * reflection.z;
       outgoingLight += foil * prism * .105 * reflection.z * (1. - smoothstep(0., .48, abs(angle)));
       #include <opaque_fragment>`,
    );
  };
  group.add(frame);

  // Only upload the small transparent fire layer as it changes. Keep the
  // full-resolution gilding and portrait resident on the GPU.
  const fireMap = paint(cardWidth / 2, cardHeight / 2, () => {});
  fireMap.generateMipmaps = false;
  fireMap.minFilter = T.LinearFilter;
  const fire = new T.Mesh(frame.geometry, new T.MeshBasicMaterial({
    map: fireMap,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  fire.raycast = () => {};
  fire.renderOrder = 1;
  frame.add(fire);
  const layer = fireLayer(fireMap.image as HTMLCanvasElement, index, () => {
    fireMap.needsUpdate = true;
  });
  group.userData.fire = layer.draw;
  fireMap.addEventListener('dispose', layer.dispose);
  // The mesh remains a raycast target while its two canvases are on screen.
  group.userData.mountPortrait = (slot: Element) => {
    slot.append(texture.image, fireMap.image);
    frame.visible = false;
    return () => {
      frame.visible = true;
      slot.replaceChildren();
    };
  };
  group.userData.loadPortrait = (invalidate: () => void) => {
    delete group.userData.loadPortrait;
    const photo = new Image();
    photo.onload = () => {
      const canvas = texture.image as HTMLCanvasElement;
      drawCard(canvas.getContext('2d')!, index, photo);
      texture.needsUpdate = true;
      invalidate();
    };
    photo.src = '/portraits/' + portraits[index].file + '.webp';
  };
}

// A fixed star chart behind the portrait frames.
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

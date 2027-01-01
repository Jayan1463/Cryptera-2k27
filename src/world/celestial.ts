import * as T from 'three';
import { cardScene } from './cardArt';
import { paint } from './stone';

const tau = Math.PI * 2;
const suits = [
  ['#8e2039', '#ff9658'],
  ['#193b85', '#79d7ff'],
  ['#075549', '#66f7bc'],
];

export const portraitWidth = 1.87;
export const portraitNameY = 596;
const portraits = ['shankar', 'mrithyunjayan', 'sanjay'];

// The photo, corner suit and star chart share one texture per card.
function mount(
  c: CanvasRenderingContext2D,
  index: number,
  photo?: HTMLImageElement,
) {
  const [ink, light] = suits[index];
  c.clearRect(0, 0, 560, 760);
  c.save();
  const card = new Path2D(
    'M56 26H504L544 66V694L504 734H56L16 694V66Z',
  );
  const foil = c.createLinearGradient(0, 60, 490, 710);
  ['#fff1bf', light, '#fff1bd', '#b78c51', '#fff2c9', light].forEach(
    (color, i) => foil.addColorStop(i / 5, color),
  );
  const stroke = (path: Path2D, color: string | CanvasGradient, width: number) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  };
  c.shadowColor = light;
  c.shadowBlur = 15;
  c.shadowOffsetY = 0;
  c.fillStyle = ink;
  c.fill(card);
  c.shadowColor = 'transparent';
  c.clip(card);
  if (photo) cardScene(c, index, photo);

  // Blend the shoulders into a night sky, leaving the face in natural light.
  const wash = c.createLinearGradient(0, 342, 0, 734);
  wash.addColorStop(0, ink + '00');
  wash.addColorStop(.33, ink + '88');
  wash.addColorStop(.54, ink);
  wash.addColorStop(.86, '#0c1025');
  wash.addColorStop(1, '#101428');
  c.fillStyle = wash;
  c.fillRect(16, 342, 528, 392);
  const stars = new Path2D();
  for (let n = 0; n < 65; n++) {
    const x = 280 + 267 * Math.sin(n * 7.3 + index);
    const y = 493 + (n * 73) % 248;
    if (y > 553 && y < 690 && Math.abs(x - 280) < 225) continue;
    stars.rect(x, y, n % 4 ? 3 : 5, n % 4 ? 3 : 5);
  }
  c.fillStyle = '#fff4d7ac';
  c.fill(stars);
  // Inlaid foil catches the light around each beveled corner.
  stroke(card, '#070e23', 28);
  stroke(card, foil, 16);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(280, 0);
    c.scale(side, 1);
    stroke(new Path2D('M0 45H212L245 78V482L214 512H57L35 526H0 M245 508V684L212 716H0'), foil, 2);
    c.fillStyle = foil;
    c.fill(new Path2D('M250 70L250 191L242 135L235 79L180 43L219 43Z M245 596V687L211 718H111L202 706L231 678Z'));
    c.fill(new Path2D('M234 510L244 498L234 553L225 522L155 532L192 521Z M26 511L72 500L54 508Z'));
    c.restore();
  }
  c.fillStyle = '#ffefbd';
  c.fill(new Path2D('M280 476L288 501L312 508L288 515L280 540L272 515L248 508L272 501Z'));
  c.fillStyle = ink;
  c.fill(new Path2D('M280 496L285 508L280 520L275 508Z'));
  const suit = new Path2D('M35 96L94 37L153 96L94 155Z');
  c.fill(suit);
  stroke(suit, '#170c25', 12);
  stroke(suit, foil, 7);
  c.save();
  c.translate(94, 96);
  c.fillStyle = '#fff1c1';
  if (index === 0) {
    c.beginPath();
    c.arc(0, 0, 17, 0, tau);
    c.fill();
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12);
      c.fill(new Path2D('M-4 -21L0 -36L4 -21Z'));
    }
  } else if (index === 1) {
    c.fill(new Path2D('M-4 -31A31 31 0 1 0 31 5A28 28 0 0 1 -4 -31 M17 -32L21 -21L32 -17L21 -13L17 -2L13 -13L2 -17L13 -21Z'));
  } else {
    c.fill(new Path2D('M-24 24Q-48 -20 31 -35Q42 29 -20 29L-33 39L18 -19Z'));
  }
  c.restore();
  c.restore();
}

export function developerFrame(group: T.Group, index: number) {
  const texture = paint(560, 760, (c) => mount(c, index));
  const frame = new T.Mesh(
    new T.PlaneGeometry(portraitWidth, (portraitWidth * 760) / 560),
    new T.MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  // Keep the glint on the foil and the suit, clear of the photograph.
  const glint = { value: -1 };
  const reflection = { value: new T.Vector3() };
  group.userData.reflection = reflection.value;
  frame.material.onBeforeCompile = shader => {
    shader.uniforms.glint = glint;
    shader.uniforms.reflection = reflection;
    shader.fragmentShader = 'uniform float glint; uniform vec3 reflection;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec2 pixel = vec2(vMapUv.x, 1. - vMapUv.y) * vec2(560., 760.);
       vec2 edge = abs(pixel - vec2(280., 380.));
       float rim = max(max(edge.x - 236., edge.y - 326.), edge.x + edge.y - 547.);
       vec2 corner = abs(pixel - vec2(94., 96.));
       float suit = 1. - smoothstep(60., 65., corner.x + corner.y);
       float border = max(smoothstep(-2., 2., rim), suit);
       float detail = smoothstep(460., 510., pixel.y);
       float foil = max(border, detail) * smoothstep(.13, .57, diffuseColor.r);
       float sweep = vMapUv.x + .4 * vMapUv.y;
       float stripe = 1. - smoothstep(0., .095, abs(sweep - glint));
       float angle = sweep - .7 - reflection.x - reflection.y * .6;
       vec3 prism = .55 + .45 * cos(12. * angle + vec3(0., 2., 4.));
       outgoingLight += foil * (vec3(.8, .66, .42) * stripe + prism * reflection.z);
       outgoingLight += detail * prism * .105 * reflection.z * (1. - smoothstep(0., .48, abs(angle)));
       #include <opaque_fragment>`,
    );
  };
  group.userData.glint = glint;
  group.add(frame);
  group.userData.loadPortrait = (invalidate: () => void) => {
    delete group.userData.loadPortrait;
    const photo = new Image();
    photo.onload = () => {
      const canvas = texture.image as HTMLCanvasElement;
      mount(canvas.getContext('2d')!, index, photo);
      texture.needsUpdate = true;
      invalidate();
    };
    photo.src = '/portraits/' + portraits[index] + '.webp';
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

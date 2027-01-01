import * as T from 'three';
import { paint } from './stone';

const tau = Math.PI * 2;
const gems = [
  ['#8c1f37', '#ff935e'],
  ['#174b96', '#8bdcff'],
  ['#17633b', '#89ffcb'],
];

export const portraitWidth = 1.87;
const portraits = ['shankar', 'mrithyunjayan', 'sanjay'];

// Paint a matched set of carved frames once. The clear space outside the
// scrollwork lets the room show through between the crown and the ribbon.
function mount(
  c: CanvasRenderingContext2D,
  index: number,
  photo?: HTMLImageElement,
) {
  const [ink, jewel] = gems[index];
  c.clearRect(0, 0, 560, 760);
  const gold = c.createLinearGradient(45, 0, 430, 650);
  [
    '#854014',
    '#fff2af',
    '#ca8735',
    '#ffdf85',
    '#8c461c',
    '#ffe298',
    '#b16c29',
    '#ffedb1',
  ].forEach((color, i) => gold.addColorStop(i / 7, color));
  const metal = c.createLinearGradient(0, 0, 560, 0);
  [
    '#703314',
    '#ffd080',
    '#a15c22',
    '#fff1ad',
    '#a15c22',
    '#ffd080',
    '#703314',
  ].forEach((color, i) => metal.addColorStop(i / 6, color));
  const dark = '#2a1009';
  const velvet = c.createLinearGradient(0, 627, 0, 725);
  velvet.addColorStop(0, '#130d1c');
  velvet.addColorStop(0.45, ink);
  velvet.addColorStop(1, '#100917');
  const stroke = (
    path: Path2D,
    color: string | CanvasGradient,
    width: number,
  ) => {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(path);
  };
  const surround = new Path2D(
    'M67 579V220 Q67 148 134 135 Q205 118 280 70 Q355 118 426 135 Q493 148 493 220 V579 Z',
  );
  c.fillStyle = '#180d13';
  c.fill(surround);
  for (const [width, finish] of [
    [66, dark],
    [59, gold],
    [45, '#592e18'],
    [39, metal],
    [29, ink],
    [18, '#32170e'],
    [11, gold],
  ] as const)
    stroke(surround, finish, width);
  if (photo) {
    c.save();
    c.clip(surround);
    c.drawImage(photo, 56, 132, 448, 448);
    const shade = c.createRadialGradient(280, 340, 105, 280, 340, 268);
    shade.addColorStop(0, '#200c0300');
    shade.addColorStop(1, '#1a0903a6');
    c.fillStyle = shade;
    c.fill(surround);
    c.restore();
    stroke(surround, gold, 9);
  }
  // A curved lintel masks the top edge of the square photograph.
  const arch = new Path2D(
    'M67 221Q67 148 134 135Q205 118 280 70Q355 118 426 135Q493 148 493 221Q280 55 67 221Z',
  );
  c.fillStyle = ink;
  c.fill(arch);
  stroke(arch, gold, 8);
  const diamond = (x: number, y: number, r: number) => {
    c.save();
    c.translate(x, y);
    const d = new Path2D('M0 -24L16 0L0 24L-16 0Z');
    c.scale(r / 24, r / 24);
    c.fillStyle = jewel;
    c.fill(d);
    stroke(d, dark, 9);
    stroke(d, gold, 5);
    c.fillStyle = '#ffffff99';
    c.fill(new Path2D('M0 -18L0 0H-11Z'));
    c.restore();
  };
  for (const mirror of [false, true]) {
    c.save();
    if (mirror) {
      c.translate(560, 0);
      c.scale(-1, 1);
    }
    for (const shape of [
      'M48 260C35 172 10 145 42 116C68 92 103 112 88 136C77 154 53 145 65 127',
      'M45 176C93 85 173 137 228 56C202 133 130 110 155 78C169 61 194 77 178 90',
      'M53 432C39 532 6 556 33 594Q54 621 91 594C128 568 91 530 76 555Q67 571 88 574',
      'M78 595Q114 554 168 579Q204 603 237 589',
    ]) {
      const curl = new Path2D(shape);
      stroke(curl, dark, 18);
      stroke(curl, gold, 11);
      stroke(curl, '#fff1b6', 2);
    }
    c.fillStyle = gold;
    c.fill(
      new Path2D(
        'M48 121Q14 94 48 52Q80 94 48 121 M49 155Q97 147 115 88Q70 94 49 155 M46 510Q17 495 18 455Q53 471 46 510 M60 584Q79 497 140 521Q86 532 60 584',
      ),
    );
    for (let i = 0; i < 18; i++) {
      c.beginPath();
      c.arc(47, 238 + i * 14, 3.8, 0, tau);
      c.fill();
    }
    diamond(48, 99, 22);
    diamond(47, 356, 32);
    diamond(48, 578, 24);
    c.restore();
  }
  // Each crest uses the same emblem and enamel as its profile card.
  c.save();
  c.translate(280, 91);
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24);
    c.fillStyle = gold;
    c.fill(new Path2D(i % 2 ? 'M-6 -52L0 -72L6 -52Z' : 'M-8 -52L0 -86L8 -52Z'));
  }
  const medallion = new Path2D();
  medallion.arc(0, 0, 57, 0, tau);
  c.fillStyle = ink;
  c.fill(medallion);
  stroke(medallion, dark, 14);
  stroke(medallion, gold, 9);
  c.fillStyle = '#fff0ad';
  if (index === 0) {
    c.beginPath();
    c.arc(0, 0, 19, 0, tau);
    c.fill();
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12);
      c.fill(new Path2D('M-5 -24L0 -43L5 -24Z'));
    }
  } else if (index === 1) {
    c.fill(
      new Path2D(
        'M-4 -36A36 36 0 1 0 36 5A32 32 0 0 1 -4 -36 M19 -36L23 -23L36 -19L23 -15L19 -2L15 -15L2 -19L15 -23Z',
      ),
    );
  } else {
    c.fill(new Path2D('M-24 24Q-48 -20 31 -35Q42 29 -20 29L-33 39L18 -19Z'));
  }
  c.restore();
  // Folded enamel nameplate, suspended beneath the portrait.
  c.fillStyle = ink;
  const tails = new Path2D(
    'M3 655H557L532 695L557 734L443 720H117L3 734L28 695Z',
  );
  c.fill(tails);
  stroke(tails, gold, 5);
  const ribbon = new Path2D('M32 632Q280 609 528 632V718Q280 698 32 718Z');
  c.fillStyle = velvet;
  c.fill(ribbon);
  stroke(ribbon, dark, 12);
  stroke(ribbon, gold, 6);
  diamond(280, 611, 24);
  diamond(280, 714, 16);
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
  // Sweep the reflected light over the metal only, never across a face.
  const glint = { value: -1 };
  frame.material.onBeforeCompile = shader => {
    shader.uniforms.glint = glint;
    shader.fragmentShader = 'uniform float glint;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec2 pixel = vec2(vMapUv.x, 1. - vMapUv.y) * vec2(560., 760.);
       float arch = 138. + .0018 * pow(abs(pixel.x - 280.), 2.);
       float rim = max(abs(pixel.x - 280.) - 212., max(arch - pixel.y, pixel.y - 578.));
       float stripe = 1. - smoothstep(0., .095, abs(vMapUv.x + .4 * vMapUv.y - glint));
       outgoingLight += vec3(1., .71, .32) * stripe * smoothstep(0., 6., rim)
         * smoothstep(.14, .58, diffuseColor.r);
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

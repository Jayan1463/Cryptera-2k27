import * as T from 'three';
import { paint } from './stone';
import { passes } from '../data/programme';

export function passScroll(
  parent: T.Group,
  index: number,
  parchment: T.Texture,
  brass: T.Material,
) {
  const paper = paint(384, 576, (c) => {
    c.drawImage(parchment.image as HTMLImageElement, 0, 0, 384, 576);
    const shadow = c.createLinearGradient(0, 0, 0, 576);
    shadow.addColorStop(0, '#481903');
    shadow.addColorStop(0.15, '#ffdf9444');
    shadow.addColorStop(0.85, '#ffdf9444');
    shadow.addColorStop(1, '#481903');
    c.fillStyle = shadow;
    c.fillRect(0, 0, 384, 576);
    const ink = ['#741628', '#064840', '#75370c'][index];
    c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = 4;
    c.strokeRect(22, 48, 340, 480);
    c.lineWidth = 1;
    c.strokeRect(30, 56, 324, 464);
    c.textAlign = 'center';
    c.font = 'bold 52px Almendra, serif';
    c.fillText(passes[index].name.replace(' Pass', ''), 192, 181, 304);
    c.font = '42px Almendra, serif';
    c.fillText('Pass', 192, 239);
    c.fillText('✧   ✦   ✧', 192, 310);
    c.beginPath();
    c.arc(192, 410, 66, 0, 2 * Math.PI);
    c.fill();
    c.strokeStyle = c.fillStyle = '#ffe2a1';
    c.beginPath();
    c.arc(192, 410, 56, 0, 2 * Math.PI);
    c.stroke();
    c.font = 'bold 54px serif';
    c.fillText(['I', 'II', 'III'][index], 192, 429);
  });
  const sheet = new T.PlaneGeometry(1.22, 1.83, 18, 32);
  const pos = sheet.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k),
      y = pos.getY(k);
    if (Math.abs(x) > 0.6) pos.setX(k, x + 0.014 * Math.sin(41 * y + x));
    pos.setZ(k, 0.09 * Math.cos(4 * y) + 0.035 * x * x);
  }
  sheet.computeVertexNormals();
  parent.add(
    new T.Mesh(
      sheet,
      new T.MeshBasicMaterial({ map: paper, side: T.DoubleSide }),
    ),
  );
  const roll = new T.CylinderGeometry(0.105, 0.105, 1.25, 20);
  const vellum = new T.MeshStandardMaterial({ map: parchment });
  const finial = new T.LatheGeometry(
    [
      [0, 0],
      [0.115, 0],
      [0.115, 0.04],
      [0.069, 0.06],
      [0.081, 0.09],
      [0, 0.18],
    ].map(([x, y]) => new T.Vector2(x, y)),
    16,
  );
  for (const end of [-1, 1]) {
    const rod = new T.Mesh(roll, vellum);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, end * 0.91, -0.046);
    parent.add(rod);
    for (const side of [-1, 1]) {
      const tip = new T.Mesh(finial, brass);
      tip.rotation.z = (-side * Math.PI) / 2;
      tip.position.set(side * 0.62, end * 0.91, -0.046);
      parent.add(tip);
    }
  }
}

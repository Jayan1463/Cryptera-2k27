import { paint } from './stone';
import * as T from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export function mentor(asset: GLTF) {
  const root = clone(asset.scene),
    mixer = new T.AnimationMixer(root);
  // Bind only clips the tour uses. Keep one mixer and one copy of each action.
  const actions = new Map(
    asset.animations
      .filter((c) => ['idle', 'dance', 'give', 'talk'].includes(c.name))
      .map((c) => [c.name, mixer.clipAction(c)]),
  );
  let action = actions.get('idle')!.play();
  mixer.update(0);
  const head = root.getObjectByName('Head')!;
  const fingers = ['Middle', 'Ring', 'Little'].map((n) =>
    root.getObjectByName('Right' + n + 'Proximal')!,
  );
  const arm = root.getObjectByName('RightUpperArm')!;
  const elbow = root.getObjectByName('RightLowerArm')!;
  const wrist = root.getObjectByName('RightHand')!;
  const from = new T.Vector3(),
    toward = new T.Vector3(),
    rotation = new T.Quaternion();
  function direct(
    bone: T.Object3D,
    end: T.Object3D,
    dy: number,
    blend: number,
    dx = -1,
    dz = -0.21,
  ) {
    bone.parent!.getWorldQuaternion(rotation).invert();
    // Each segment ends at a direct child. Its local offset already
    // describes the rest axis, so no world-matrix walk is needed here.
    from.copy(end.position).normalize().applyQuaternion(bone.quaternion);
    toward.set(dx, dy, dz).normalize().applyQuaternion(rotation);
    rotation.setFromUnitVectors(from, toward).multiply(bone.quaternion);
    bone.quaternion.slerp(rotation, blend);
  }
  const face: T.Mesh[] = [];
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const name = o.material.name;
    if (!['wizard_eyes', 'wizard_brows', 'wizard_skin'].includes(name)) return;
    // Build relative shape keys on the compressed head in its local bind space.
    const g = (o.geometry = o.geometry.clone()),
      p = g.attributes.position;
    const delta = new Float32Array(p.count * 3),
      raise = new Float32Array(delta.length);
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)),
        y = p.getY(i),
        z = p.getZ(i);
      const lid = Math.exp(
        -(((x - 0.16) / 0.112) ** 4 + ((y - 0.427) / 0.073) ** 4),
      );
      if (name === 'wizard_eyes') {
        delta[3 * i + 1] = (0.427 - y) * 0.96;
        delta[3 * i + 2] = -0.09;
      }
      if (name === 'wizard_skin' && z > 0.27)
        delta[3 * i + 1] = (0.427 - y) * lid;
      if (name === 'wizard_brows') raise[3 * i + 1] = 0.043;
    }
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [
      new T.BufferAttribute(delta, 3),
      new T.BufferAttribute(raise, 3),
    ];
    o.updateMorphTargets();
    face.push(o);
  });
  const shoulder = root.getObjectByName('RightShoulder')!;
  const digits = ['Index', 'Middle', 'Ring', 'Little'].flatMap((n) =>
    ['Proximal', 'Intermediate'].map((k) =>
      root.getObjectByName('Right' + n + k)!,
    ),
  );
  // Restore the mixer pose before applying additive offsets, including unkeyed digits.
  const chest = root.getObjectByName('Chest')!;
  const joints = [chest, head, shoulder, arm, elbow, wrist, ...digits];
  const base = joints.map((j) => j.quaternion.clone());
  const previous = joints.map((j) => j.quaternion.clone());
  let transition = 1;
  const frame = new T.Matrix4(),
    normal = new T.Vector3(),
    across = new T.Vector3();
  // The forearm's +Y follows the wrist. Align its roll with the palm so
  // the wrist only adds a small wave or inward bend.
  function raiseHand(
    wave: boolean,
    weight: number,
    sway: number,
    curl: number,
  ) {
    toward
      .set(wave ? -0.32 + sway * 0.18 : -0.34, wave ? 1 : 0.22, wave ? 0.32 : 1)
      .normalize();
    if (wave) normal.set(0, 0, 1);
    else normal.set(0, 1, 0);
    across.crossVectors(normal, toward).normalize();
    normal.crossVectors(toward, across);
    palm.setFromRotationMatrix(frame.makeBasis(normal, toward, across));
    arm.getWorldQuaternion(rotation).invert().multiply(palm);
    elbow.quaternion.slerp(rotation, weight);
    angles.set(0, 0, wave ? 0.08 : -0.08 - 0.23 * curl);
    palm.setFromEuler(angles);
    wrist.quaternion.slerp(palm, weight);
    if (wave) wrist.rotateX(-0.14 * sway * weight);
  }
  const palm = new T.Quaternion(),
    angles = new T.Euler();
  const runes = paint(128, 128, (c) => {
    c.translate(64, 64);
    c.fillStyle = '#ffda77';
    c.font = '21px serif';
    c.textAlign = 'center';
    for (const glyph of '✧ᛟ✦ᚱ✧ᛞ✦ᛉ') {
      c.fillText(glyph, 0, -41);
      c.rotate(Math.PI / 4);
    }
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 64);
    glow.addColorStop(0, '#fff1ba');
    glow.addColorStop(0.22, '#ffa33370');
    glow.addColorStop(1, '#ffb53600');
    c.fillStyle = glow;
    c.fillRect(-64, -64, 128, 128);
  });
  const sigil = new T.Sprite(
    new T.SpriteMaterial({
      map: runes,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sigil.position.y = 0.39;
  sigil.scale.setScalar(0.46);
  wrist.add(sigil);
  const target = new T.Vector3();
  const sparks = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(48 * 3), 3);
  sparks.setAttribute('position', positions);
  const dust = new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffcf68,
      size: 0.028,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  dust.frustumCulled = false;
  const wand = new T.Mesh(
    new T.CylinderGeometry(0.006, 0.014, 0.34, 6),
    new T.MeshBasicMaterial({ color: 0xc18b46 }),
  );
  wand.position.y = 0.22;
  wrist.add(wand, dust);
  let point = 0;
  function act(name: string) {
    const next = actions.get(name)!;
    if (next !== action) {
      action.fadeOut(0.32);
      action = next.reset().fadeIn(0.32).play();
    }
  }
  return {
    root,
    update(
      dt: number,
      t: number,
      state: string,
      look: number,
      elapsed: number,
      quality: string,
      exhibit: T.Object3D | undefined,
      compression: number,
    ) {
      const change = root.userData.pose !== state;
      for (let i = 0; i < joints.length; i++) {
        const q = joints[i].quaternion;
        if (change) previous[i].copy(q);
        q.copy(base[i]);
      }
      if (root.userData.pose !== state) {
        // Capture the displayed joints on interruption, never the old clip's target.
        transition = 0;
        root.userData.pose = state;
        document.documentElement.dataset.pose = state;
      }
      act(
        state === 'point'
          ? 'give'
          : state === 'laugh'
            ? 'talk'
            : state === 'dance'
              ? 'dance'
              : 'idle',
      );
      mixer.update(dt);
      for (let i = 0; i < joints.length; i++)
        base[i].copy(joints[i].quaternion);
      const weight =
        T.MathUtils.smoothstep(elapsed, 0, 0.55) *
        (1 - T.MathUtils.smoothstep(elapsed, 2.5, 3.2));
      const call = state === 'beckon',
        wave = state === 'wave',
        cast = state === 'cast';
      if (wave || call || cast) {
        const sway = Math.sin((elapsed - 0.42) * 5.7);
        const curl =
          0.5 -
          0.5 *
            Math.cos(2 * Math.PI * T.MathUtils.smoothstep(elapsed, 0.58, 2.46));
        shoulder.rotateZ((wave ? 0.1 : 0.05) * weight);
        direct(
          arm,
          elbow,
          wave ? -0.34 : -0.65,
          weight,
          wave ? -0.76 : -0.51,
          0.42,
        );
        if (cast) {
          direct(elbow, wrist, 0.35 + 0.22 * sway, weight, -0.05, 1);
          wrist.parent!.getWorldQuaternion(rotation).invert();
          palm.setFromEuler(angles.set(1.1, -Math.PI / 2, 0, 'ZXY'));
          wrist.quaternion.slerp(rotation.multiply(palm), weight);
        } else raiseHand(wave, weight, sway, curl);
        for (let i = 0; i < digits.length; i++) {
          const digit = digits[i],
            proximal = i % 2 === 0;
          const bend = call
            ? 0.08 + curl * (proximal ? 0.78 : 0.96)
            : cast
              ? 0.83
              : 0.025;
          digit.rotateZ(-weight * bend);
          if (wave && proximal) digit.rotateX(weight * (i - 3) * 0.027);
        }
      }
      if (state === 'laugh')
        head.rotateX(weight * (-0.23 + 0.1 * Math.sin(elapsed * 16)));
      if (compression) {
        chest.rotateX(0.08 * compression);
        head.rotateX(0.08 * compression);
        elbow.rotateX(0.32 * compression);
      }
      dust.visible = wand.visible = (cast || state === 'point') && dt > 0;
      sigil.visible = dust.visible && quality !== 'Low';
      if (sigil.visible) {
        sigil.material.rotation = t * 1.7;
        sigil.material.opacity = cast ? weight : point;
      }
      if (dust.visible) {
        const count = quality === 'Low' ? 10 : quality === 'Medium' ? 26 : 48;
        sparks.setDrawRange(0, count);
        dust.material.opacity = cast ? weight : point;
        for (let i = 0; i < count; i++) {
          const phase = (i / count + t * 0.85) % 1,
            a = i * 2.4 + t * 4;
          positions.setXYZ(
            i,
            Math.sin(a) * phase * 0.14,
            0.39 + phase * 0.42,
            Math.cos(a) * phase * 0.14,
          );
        }
        positions.needsUpdate = true;
      }
      point = T.MathUtils.damp(point, state === 'point' ? 1 : 0, 7, dt);
      head.rotateY(look * 0.34);
      head.rotateX(Math.sin(t * 1.4) * 0.042);
      if (point > 0.01) {
        direct(arm, elbow, -0.13, point);
        direct(elbow, wrist, 0.14, point);
      }
      for (const finger of fingers) finger.rotateZ(-0.75 * point);
      if (exhibit && state === 'point' && point > 0.2 && quality !== 'Low') {
        wrist.worldToLocal(exhibit.getWorldPosition(target));
        for (let i = 0; i < positions.count; i++) {
          const f = (i / positions.count + t * 0.55) % 1;
          positions.setXYZ(
            i,
            target.x * f,
            0.39 * (1 - f) + target.y * f + 0.22 * Math.sin(f * Math.PI),
            target.z * f + 0.04 * Math.sin(9 * f + t * 4),
          );
        }
      }
      transition = dt ? Math.min(1, transition + dt / 0.22) : 1;
      if (transition < 1) {
        const f = 1 - T.MathUtils.smoothstep(transition, 0, 1);
        for (let i = 0; i < joints.length; i++)
          joints[i].quaternion.slerp(previous[i], f);
      }
      for (const mesh of face) {
        const period = (t + Math.sin(t * 0.67) * 0.32) % 4.7;
        mesh.morphTargetInfluences![0] = Math.max(
          0,
          1 - Math.abs(period - 0.5) * 11,
        );
        mesh.morphTargetInfluences![1] =
          state === 'talk' || state === 'wave'
            ? 0.6 + 0.4 * Math.sin(5 * t)
            : point * 0.42;
      }
    },
    dispose() {
      sparks.dispose();
      dust.material.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      face.forEach((m) => m.geometry.dispose());
    },
  };
}

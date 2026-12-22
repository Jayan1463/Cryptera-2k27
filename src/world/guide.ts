import * as T from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export function mentor(asset: GLTF) {
  const root = clone(asset.scene),
    mixer = new T.AnimationMixer(root);
  const actions = new Map(
    asset.animations.map((c) => [c.name, mixer.clipAction(c)]),
  );
  let action = actions.get('idle')!.play();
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
  ) {
    bone.parent!.getWorldQuaternion(rotation).invert();
    bone.getWorldPosition(toward);
    end
      .getWorldPosition(from)
      .sub(toward)
      .normalize()
      .applyQuaternion(rotation);
    toward.set(-1, dy, -0.21).normalize().applyQuaternion(rotation);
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
    update(dt: number, t: number, state: string, look: number) {
      act(
        state === 'point'
          ? 'give'
          : state === 'fly'
            ? 'throw'
            : state === 'land'
              ? 'idle'
              : state,
      );
      mixer.update(dt);
      point = T.MathUtils.damp(point, state === 'point' ? 1 : 0, 7, dt);
      head.rotateY(look * 0.34);
      head.rotateX(Math.sin(t * 1.4) * 0.042);
      if (point > 0.01) {
        direct(arm, elbow, -0.13, point);
        direct(elbow, wrist, 0.14, point);
      }
      for (const finger of fingers) finger.rotateZ(0.75 * point);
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
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      face.forEach((m) => m.geometry.dispose());
    },
  };
}

import {
  AnimationMixer,
  Box3,
  Mesh,
  SkinnedMesh,
  Texture,
  Vector3,
  type Group,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Self-contained, Y-up GLB. Clip names match FSM states, with idle as fallback.
export async function loadApprentice(path: string, parent: Group) {
  const { scene, animations } = await new GLTFLoader().loadAsync(path);
  function release() {
    scene.removeFromParent();
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.geometry.dispose();
      for (const mat of [node.material].flat()) {
        for (const value of Object.values(mat))
          if (value instanceof Texture) value.dispose();
        mat.dispose();
      }
      if (node instanceof SkinnedMesh) node.skeleton?.dispose();
    });
  }
  const bounds = new Box3().setFromObject(scene);
  const height = bounds.getSize(new Vector3()).y;
  const idle = animations.find((c) => c.name.toLowerCase() === 'idle');
  if (!idle || !height) {
    release();
    throw Error('Missing idle clip or empty character');
  }
  scene.scale.multiplyScalar(2.5 / height);
  scene.position.y -= (bounds.min.y * 2.5) / height;
  parent.add(scene);
  const mixer = new AnimationMixer(scene);
  let current = mixer.clipAction(idle).play();
  return {
    update(state: string, dt: number, yaw: number) {
      const clip =
        animations.find((c) => c.name.toLowerCase() === state) ?? idle;
      const next = mixer.clipAction(clip);
      if (next !== current) {
        current.fadeOut(0.28);
        current = next.reset().fadeIn(0.28).play();
      }
      mixer.update(dt);
      scene.rotation.y = yaw;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      release();
    },
  };
}

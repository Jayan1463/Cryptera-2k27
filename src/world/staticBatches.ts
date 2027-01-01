import * as T from 'three';

// Repeated fittings share the GLTF's geometry and material. Keep transparent
// parts separate so Three can still sort glass and flames back to front.
export function batchFittings(parent: T.Group) {
  const copies = new Map<T.BufferGeometry, T.Mesh[]>();
  parent.updateWorldMatrix(true, true);
  const inverse = parent.matrixWorld.clone().invert();
  for (const fixture of parent.children) {
    const action = fixture.userData.action;
    if (action !== 'statue' && action !== 'light' && action !== 'shelf') continue;
    if (fixture instanceof T.InstancedMesh) continue;
    fixture.traverse(mesh => {
      if (!(mesh instanceof T.Mesh) || mesh.material.transparent) return;
      const group = copies.get(mesh.geometry) ?? [];
      group.push(mesh);
      copies.set(mesh.geometry, group);
    });
  }

  const batches: {
    batch: T.InstancedMesh;
    instances: { matrix: T.Matrix4; bounds: T.Box3 }[];
    mask: number;
  }[] = [];
  for (const [geometry, meshes] of copies) {
    // One bit per copy tracks visibility for these small sets (6–12).
    if (meshes.length < 2 || meshes.length > 32) continue;
    const first = meshes[0];
    if (meshes.some(m => m.material !== first.material || m.children.length)) continue;
    let target: T.Object3D = first;
    while (target.parent && target.parent !== parent) target = target.parent;
    const batch = new T.InstancedMesh(geometry, first.material, meshes.length);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.userData.action = target.userData.action;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled = false;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const instances = meshes.map(mesh => {
      const matrix = new T.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
      const bounds = geometry.boundingBox!.clone().applyMatrix4(matrix);
      mesh.removeFromParent();
      return { matrix, bounds };
    });
    parent.add(batch);
    batches.push({ batch, instances, mask: NaN });
  }

  if (!batches.length) return;
  const clip = new T.Matrix4(), frustum = new T.Frustum();
  return (camera: T.Camera, shadows: boolean) => {
    // Cull in local space. An off-camera caster can still cast a visible shadow.
    parent.updateWorldMatrix(true, false);
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(parent.matrixWorld);
    frustum.setFromProjectionMatrix(clip);
    for (const entry of batches) {
      const { batch, instances } = entry;
      let mask = 0;
      for (let i = 0; i < instances.length; i++)
        if ((shadows && batch.castShadow) || frustum.intersectsBox(instances[i].bounds))
          mask |= 1 << i;
      if (mask === entry.mask) continue;
      entry.mask = mask;
      let count = 0;
      for (let i = 0; i < instances.length; i++)
        if (mask & (1 << i)) batch.setMatrixAt(count++, instances[i].matrix);
      batch.count = count;
      batch.visible = count > 0;
      batch.boundingSphere = null;
      batch.instanceMatrix.needsUpdate = true;
    }
  };
}

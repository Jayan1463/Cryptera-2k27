import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  simplify,
  weld,
  prune,
  dedup,
  resample,
  meshopt,
} from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
const root = (process.env.ASSET_DIR || '/tmp/castle') + '/';
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const assets = {
  door: 'large_castle_door',
  statue: 'gothic_statue',
  books: 'book_encyclopedia_set_01',
  desk: 'gothic_coffee_table',
  candle: 'brass_candleholders',
  shelf: 'wooden_bookshelf_worn',
  chess: 'chess_set',
  wizard: 'wizard',
};
for (const [key, name] of Object.entries(assets)) {
  if (process.argv[2] && process.argv[2] !== key) continue;
  const wiz = key === 'wizard';
  const filename = root + (wiz ? 'wizard.glb' : name + '/scene.gltf');
  if (!fs.existsSync(filename)) continue;
  const doc = await io.read(filename),
    scene = doc.getRoot().listScenes()[0];
  const tri = () =>
    doc
      .getRoot()
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
  console.log(
    key,
    getBounds(scene),
    scene
      .listChildren()
      .slice(0, 3)
      .map((n) => [n.getName(), JSON.stringify(getBounds(n))]),
    doc
      .getRoot()
      .listAnimations()
      .map((a) => a.getName()),
  );
  if (key === 'candle')
    scene
      .listChildren()
      .slice(1)
      .forEach((n) => n.dispose());
  if (key === 'books')
    scene
      .listChildren()
      .slice(4)
      .forEach((n) => n.dispose());
  // Match the clips bound by mentor() in src/world/guide.ts.
  if (wiz) {
    for (const clip of doc.getRoot().listAnimations()) {
      if (!['idle', 'dance', 'talk'].includes(clip.getName())) clip.dispose();
    }
  }
  await doc.transform(prune(), dedup(), weld());
  const max = wiz
    ? 47000
    : key === 'statue'
      ? 10000
      : key === 'chess'
        ? 21000
        : 12500;
  if (tri() > max)
    await doc.transform(
      simplify({
        simplifier: MeshoptSimplifier,
        ratio: max / tri(),
        error: wiz ? 0.001 : 0.004,
      }),
    );
  if (wiz) await doc.transform(resample());
  for (const t of doc.getRoot().listTextures()) {
    const img = sharp(t.getImage()),
      dim = wiz || key === 'door' || key === 'books' ? 768 : 512;
    t.setImage(
      await img
        .resize(dim, dim, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
    ).setMimeType('image/webp');
  }
  doc
    .createExtension(
      ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp'),
    )
    .setRequired(true);
  console.log(tri());
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write('public/world/' + key + '.glb', doc);
}
for (const [name, key] of [
  ['monastery_stone_floor', 'floor'],
  ['castle_brick_01', 'stone'],
])
  for (const suffix of ['diff', 'nor_gl']) {
    await sharp(root + name + '/textures/' + name + '_' + suffix + '_1k.jpg')
      .resize(suffix === 'diff' ? 1024 : 512)
      .webp({ quality: 82 })
      .toFile('public/world/' + key + '-' + suffix + '.webp');
  }

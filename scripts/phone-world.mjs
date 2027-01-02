// Generate mobile delivery copies from pack-world.mjs output, keeping the
// animated Meshopt streams (including the skeleton and clips) byte-exact.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const folder = 'public/phone/world';
await mkdir(folder, { recursive: true });

async function compact(image, size) {
  const source = sharp(image);
  const { width, height } = await source.metadata();
  if (Math.max(width, height) <= size) return image;
  return source
    .resize(size, size, { fit: 'inside' })
    .webp({ quality: 82 })
    .toBuffer();
}

async function model(bytes, size) {
  const binStart = 28 + bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, binStart - 8));
  const bin = bytes.subarray(binStart);
  // The packer writes images before the compressed geometry in GLB buffer 0.
  const streams = gltf.bufferViews
    .map((v) => v.extensions?.EXT_meshopt_compression)
    .filter(Boolean);
  const start = Math.min(...streams.map((s) => s.byteOffset));
  if (
    !streams.length ||
    streams.some((s) => s.buffer !== 0) ||
    gltf.bufferViews.filter((v) => v.buffer === 0).length !== gltf.images.length
  )
    throw Error('Unexpected GLB layout. Check pack-world.mjs.');
  const parts = [];
  let offset = 0;
  for (const image of gltf.images) {
    const view = gltf.bufferViews[image.bufferView];
    const from = view.byteOffset ?? 0;
    if (
      view.buffer !== 0 ||
      from + view.byteLength > start ||
      image.mimeType !== 'image/webp'
    )
      throw Error('Expected an embedded WebP before the Meshopt streams.');
    const data = await compact(
      bin.subarray(from, from + view.byteLength),
      size,
    );
    const pad = (4 - (data.length % 4)) % 4;
    view.byteOffset = offset;
    view.byteLength = data.length;
    parts.push(data, Buffer.alloc(pad));
    offset += data.length + pad;
  }
  for (const stream of streams) stream.byteOffset += offset - start;
  gltf.buffers[0].byteLength += offset - start;
  const json = Buffer.from(JSON.stringify(gltf));
  const padding = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
  const header = Buffer.from(bytes.subarray(0, 20));
  const binaryHeader = Buffer.from(bytes.subarray(binStart - 8, binStart));
  binaryHeader.writeUInt32LE(bin.length + offset - start, 0);
  header.writeUInt32LE(json.length + padding.length, 12);
  const result = Buffer.concat([
    header,
    json,
    padding,
    binaryHeader,
    ...parts,
    bin.subarray(start),
  ]);
  result.writeUInt32LE(result.length, 8);
  return result;
}

// These static props repeat across every chamber. Preserve small details
// (including the separate candle flame) and the original material assignments.
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
async function compactProp(bytes) {
  const doc = await io.readBinary(bytes);
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      if (part.getIndices().getCount() < 3000) continue;
      simplifyPrimitive(part, { simplifier: MeshoptSimplifier, ratio: .35, error: .006 });
    }
  }
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  return io.writeBinary(doc);
}

for (const name of [
  'door',
  'candle',
  'statue',
  'wizard',
  'books',
  'shelf',
  'desk',
  'stone-diff',
  'floor-diff',
  'stone-nor_gl',
  'floor-nor_gl',
]) {
  const texture = name.includes('-');
  const file = name + (texture ? '.webp' : '.glb');
  const bytes = await readFile('public/world/' + file);
  const result = texture
    ? await compact(bytes, name.endsWith('diff') ? 640 : 384)
    : await model(bytes, name === 'wizard' || name === 'door' ? 512 : 320);
  const output = ['candle', 'statue', 'shelf'].includes(name) ? await compactProp(result) : result;
  await writeFile(folder + '/' + file, output);
  console.log(file, bytes.length, output.length);
}

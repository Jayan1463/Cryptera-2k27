import sharp from 'sharp';
import { readdirSync } from 'node:fs';
const dir = 'src/assets/images/';
for (const file of readdirSync(dir).filter((f) => f.endsWith('.jpg'))) {
  const name = file.split('_')[0];
  const image = sharp(dir + file);
  if (name === 'hero')
    console.log(
      await image
        .clone()
        .extract({ left: 325, top: 0, width: 600, height: 768 })
        .webp({ quality: 83 })
        .toFile(dir + 'portrait.webp'),
    );
  console.log(
    name,
    await image.webp({ quality: 84 }).toFile(dir + name + '.webp'),
  );
}

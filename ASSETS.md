# CRYPTERA castle asset register

The release uses local, application-integrated assets. It makes no runtime CDN or marketplace requests. The unverified original illustrations remain in the working tree for provenance only. They are excluded from dist and from the live fallback.

## Poly Haven

The following assets are covered by [CC0 1.0](https://polyhaven.com/license). No credit is required. The source links identify the individual creators. The models use 1K glTF source packages, mesh simplification, Meshopt and embedded WebP. The last column describes runtime behaviour, not animation clips included by Poly Haven.

| Output in public/world | Source | Bytes | Max image edge | Use |
| --- | --- | ---: | ---: | --- |
| door.glb | [Large Castle Door](https://polyhaven.com/a/large_castle_door) | 452160 | 768 | Independently pivoted leaves |
| candle.glb | [Brass Candleholders](https://polyhaven.com/a/brass_candleholders) | 300476 | 512 | One holder from set, toggles light |
| statue.glb | [Gothic Statue](https://polyhaven.com/a/gothic_statue) | 413448 | 512 | Reveals the winged collectible |
| books.glb | [Book Encyclopedia Set 01](https://polyhaven.com/a/book_encyclopedia_set_01) | 264400 | 768 | Four volumes retained, interactive covers |
| shelf.glb | [Wooden Bookshelf Worn](https://polyhaven.com/a/wooden_bookshelf_worn) | 208260 | 512 | Instanced bindings in the library |
| desk.glb | [Gothic Coffee Table](https://polyhaven.com/a/gothic_coffee_table) | 310708 | 512 | Supports room exhibits |
| chess.glb | [Chess Set](https://polyhaven.com/a/chess_set) | 819200 | 512 | Rotating board and oversized pieces |
| stone-diff.webp, stone-nor_gl.webp | [Castle Brick 01](https://polyhaven.com/a/castle_brick_01) | 262564, 91316 | 1024, 512 | Masonry colour and normals |
| floor-diff.webp, floor-nor_gl.webp | [Monastery Stone Floor](https://polyhaven.com/a/monastery_stone_floor) | 139342, 63958 | 1024, 512 | Floor colour and normals |

## Character

[Realistic Wizard by hrudmy](https://hrudmy.itch.io/wizard-rigged-3d-character) uses the creator's [custom free project licence](public/licenses/realistic-wizard.txt). Modification and personal and commercial project use are permitted. Do not offer the model separately, as stock, clip art or in an asset pack. No machine-learning training or authorship claims. Credit is appreciated. The packaged character is a derivative of Wizard3D/glb/wizard_lod1.glb with Meshopt, simplification, resampling and WebP at up to 768 pixels. The integrated wizard.glb is 1,828,004 bytes and has about 58,324 triangles. Source clips include idle, walk, run, jump, wave, cheer, clap, dance, sit, throw, give and talk. The browser blends selected clips and adds directed pointing, gaze, brow lift, blink, airborne movement and settling. The author did not supply facial bones, a broom or bespoke flight and landing clips.

## Original and inherited work

The vault profiles, tracery, staircase, glass, flags, shelf bindings, alchemical vessels, orrery and folding covers are built in code. The portrait room has role emblems only. No authorised portrait photographs were supplied. The crest, winged collectible and Web Audio synthesizer are inherited project code. No film footage, franchise models or commercial soundtrack were added.

The headings use [Almendra SC](https://fontsource.org/fonts/almendra-sc) and the body uses Lora. Both Latin WOFF2 files are self-hosted under SIL OFL 1.1 and weigh 11,480 and 21,148 bytes respectively. Timers use the system monospace face. The supplied CRYPTERA artwork is served as public/cryptera.webp with public/hood.png as the favicon. See qa/branding/REPORT.md for the cutout and export details. Keep public/licenses including the Lucide ISC and MIT notices. GSAP uses its [standard no-charge licence](https://gsap.com/standard-license/).

## Rebuilding processed media

No source archive is required to run the application. For offline packing, prepare a private ASSET_DIR outside the web root. For each Poly Haven link use its slug as a directory name, with the 1K glTF saved as scene.gltf and its original relative sidecars. Include the two 1K texture packages' textures directories. Place the licensed LOD1 GLB at ASSET_DIR/wizard.glb. Run ASSET_DIR=/private/path node scripts/pack-world.mjs from the project root. Missing model sources are skipped. Keep the original licence with any permitted project distribution.

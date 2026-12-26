import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        // Compact embedded GLSL only. Keep preprocessor lines, Three's
        // unroll directives and token boundaries intact.
        name: 'compact-world-shaders',
        apply: 'build',
        transform(source, id) {
          if (id.endsWith('/src/world/flight.ts')) {
            // Strip indentation in the embedded shaders, keeping #include on its own line.
            return source.replace(/`[^`]*`/g, (shader) =>
              shader.replace(/^ +/gm, ''),
            );
          }
          if (!id.endsWith('/three/build/three.module.js')) return;
          return source.replace(
            /^(?:var \w+|const (?:vertex|fragment)\$\w+) = ".*\\n.*";$/gm,
            (chunk) =>
              chunk
                .split('\\n')
                .map((line) => {
                  const text = line.replace(/^(?:\\t)+/, '');
                  if (/^(?:#|for\b)/.test(text)) return text;
                  return text
                    .replace(/ (?=[(),;=*{}\[\]])|(?<=[(,;=*{}\[]) /g, '')
                    .replace(/ ([-+\/]) (?=[a-zA-Z0-9(])/g, '$1');
                })
                .join('\\n')
                .replace(/([;{}])\\n(?=[a-zA-Z}])/g, '$1'),
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {
              recursive: true,
              force: true,
              filter: (file) => !/\.(jpg|webp)$/i.test(file),
            });
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      proxy: { '/api': 'http://127.0.0.1:8787' },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

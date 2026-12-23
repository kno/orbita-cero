import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vite';

/**
 * Copy assets/generated/ into dist/assets/generated/ after the build.
 *
 * Vite only copies the configured publicDir, and publicDir='assets'
 * would land the files at dist/generated/ (wrong path: BaseScene loads
 * `assets/generated/...` relative to the served root). This inline,
 * dependency-free plugin copies the generated assets to the exact
 * dist/assets/generated/ location the game loads at runtime.
 */
function copyGeneratedAssets(): Plugin {
  let rootDir = process.cwd();
  return {
    name: 'orbita-cero-copy-generated-assets',
    apply: 'build',
    configResolved(config): void {
      rootDir = config.root;
    },
    async writeBundle(): Promise<void> {
      const source = path.join(rootDir, 'assets', 'generated');
      const destination = path.join(rootDir, 'dist', 'assets', 'generated');
      await mkdir(destination, { recursive: true });
      await cp(source, destination, { recursive: true });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyGeneratedAssets()],
});

import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

function listPublicFiles(dir: string, root = dir): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listPublicFiles(full, root));
    else out.push(relative(root, full).split('\\').join('/'));
  }
  return out;
}

/**
 * Emits sw.js: a small cache-first service worker that precaches every file of the build
 * (hashed bundles + public files) so the game works offline once installed.
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'dsg-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const bundleFiles = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const publicFiles = listPublicFiles('public').filter((f) => f !== 'sw.js');
      const files = Array.from(new Set(['./', ...bundleFiles.map((f) => './' + f), ...publicFiles.map((f) => './' + f)]));
      const hash = createHash('sha256');
      for (const f of bundleFiles.sort()) {
        const item = bundle[f];
        hash.update(f);
        if (item.type === 'chunk') hash.update(item.code);
        else hash.update(typeof item.source === 'string' ? item.source : Buffer.from(item.source));
      }
      for (const f of publicFiles.sort()) hash.update(readFileSync(join('public', f)));
      const version = hash.digest('hex').slice(0, 12);
      const source = readFileSync('scripts/sw-template.js', 'utf8')
        .replace('__CACHE_VERSION__', version)
        .replace('__PRECACHE_FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/** Phaser version loaded from the CDN by the artifact build; must match the installed package. */
const PHASER_CDN = 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js';

/**
 * The `artifact` build is a self-contained preview for a sandboxed page (no service worker allowed there):
 * Phaser comes from a pinned CDN script, there is no service worker, and it builds into dist-artifact/.
 */
function artifactHtmlPlugin(): Plugin {
  return {
    name: 'dsg-artifact-html',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replace(
          '<title>',
          `<script src="${PHASER_CDN}"></script>\n    <title>`,
        )
        .replace(
          /(<title>[^<]*<\/title>)/,
          `$1\n    <meta name="claude:search" content="A preview build of a top-down stick-figure brawler played in landscape on phones or with keyboard and mouse. You see only what is inside your vision cone, grab household weapons, and clear rounds of bots in a dark house. Twin-stick action game." />`,
        )
        .replace(/\s*<link rel="manifest"[^>]*>/, '');
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'artifact' ? [artifactHtmlPlugin()] : [serviceWorkerPlugin()],
  resolve: mode === 'artifact' ? { alias: [{ find: /^phaser$/, replacement: '/src/artifact/phaser-global.ts' }] } : {},
  build: {
    outDir: mode === 'artifact' ? 'dist-artifact' : 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      output: {
        // Phaser in its own content-hashed file: a game update leaves it unchanged, so returning
        // players (and the service worker) keep the cached copy and only download the game code.
        codeSplitting: {
          groups: [{ name: 'phaser', test: /[\\/]node_modules[\\/]phaser[\\/]/ }],
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
}));

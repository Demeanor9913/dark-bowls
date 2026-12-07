import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Files the worker keeps: everything built, but not the worker itself or the iOS launch images. */
export function keepable(path: string): boolean {
  return path !== 'sw.js' && !path.startsWith('splash/') && !path.endsWith('.map');
}

/** A short hash of every kept file's path and bytes. Changes whenever any of them does. */
export function versionOf(files: { path: string; bytes: Buffer }[]): string {
  const hash = createHash('sha256');
  for (const f of [...files].sort((a, b) => (a.path < b.path ? -1 : 1))) {
    hash.update(f.path).update('\0').update(f.bytes).update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

export function renderWorker(template: string, version: string, paths: string[]): string {
  return template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(paths));
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Writes dist/sw.js after the build, listing every file to keep. */
export function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'dark-bowls-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = walk(outDir)
        .map((full) => ({ path: relative(outDir, full).split(sep).join('/'), bytes: readFileSync(full) }))
        .filter((f) => keepable(f.path));
      const paths = files.map((f) => f.path).sort();
      const template = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
      writeFileSync(join(outDir, 'sw.js'), renderWorker(template, versionOf(files), paths));
    },
  };
}

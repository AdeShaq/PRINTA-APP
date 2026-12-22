// Bundle each Appwrite Function into a single minified file with its package.json,
// ready to upload as a deployment (keeps uploads small; node-appwrite stays a dependency).
//   node scripts/bundle-functions.mjs   ->  dist-functions/<name>.tar.gz
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist-functions');
execFileSync(process.execPath, [join(root, 'scripts/sync-functions.mjs'), '--check'], { stdio: 'inherit' });
rmSync(out, { recursive: true, force: true });

for (const name of readdirSync(join(root, 'functions'))) {
  const dir = join(root, 'functions', name);
  if (name.startsWith('_') || !existsSync(join(dir, 'package.json'))) continue;
  const stage = join(out, name);
  mkdirSync(join(stage, 'src'), { recursive: true });
  await build({
    entryPoints: [join(dir, 'src/main.js')], outfile: join(stage, 'src/main.js'), bundle: true, platform: 'node',
    format: 'esm', target: 'node22', external: ['node-appwrite'], minify: true, legalComments: 'none', logLevel: 'warning',
  });
  copyFileSync(join(dir, 'package.json'), join(stage, 'package.json'));
  execFileSync('tar', ['-czf', join(out, `${name}.tar.gz`), '-C', stage, '.']);
  console.log(`dist-functions/${name}.tar.gz`);
}

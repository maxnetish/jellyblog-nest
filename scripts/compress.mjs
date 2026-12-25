import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';

/**
 * Compress files target dir with deep traverse.
 * Add .gz, .br of each file.
 *
 * To allow nginx serve precompressed files
 *
 * Usage: compress.mjs target_dir
 *
 * @type {string}
 */

const targetDir = process.argv[2];
const EXTENSIONS = new Set(['.js', '.css', '.html', '.svg', '.json', '.xml', '.txt', '.ico', '.wasm']);
const MIN_SIZE = 1024;

if (!targetDir) {
  console.error('Укажите директорию: node compress.mjs <path>');
  process.exit(1);
}

const files = await readdir(targetDir, { recursive: true });

console.log(`Compress ${files?.length ?? 0} file(s)...`);

let count = 0;

for (const relativePath of files) {
  const fullPath = join(targetDir, relativePath);

  if (!EXTENSIONS.has(extname(fullPath))) continue;

  const info = await stat(fullPath);
  if (!info.isFile() || info.size < MIN_SIZE) continue;

  const content = await readFile(fullPath);

  const gz = gzipSync(content, { level: 9 });
  const br = brotliCompressSync(content, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  });

  await Promise.all([
    writeFile(`${fullPath}.gz`, gz),
    writeFile(`${fullPath}.br`, br),
  ]);

  count++;
}

console.log(`Compressed ${count} file(s) in ${targetDir}`);


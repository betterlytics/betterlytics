import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';
import { isPrecompressedBundle, listPrecompressedDataFiles } from '@/lib/precompression';

const compress = promisify(brotliCompress);

async function listBundles(staticDir: string) {
  const files = await readdir(staticDir, { recursive: true, encoding: 'utf8' });
  return files.filter(isPrecompressedBundle).map((file) => path.join(staticDir, file));
}

async function writeBrotliCopy(file: string) {
  const raw = await readFile(file);
  const compressed = await compress(raw, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
      [constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
    },
  });
  await writeFile(`${file}.br`, compressed);
  return { raw: raw.length, compressed: compressed.length };
}

function megabytes(bytes: number) {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

async function main() {
  const started = performance.now();
  const publicDir = path.join(process.cwd(), 'public');
  const bundles = await listBundles(path.join(process.cwd(), '.next', 'static'));
  if (bundles.length === 0) throw new Error('No bundles under .next/static');
  const dataFiles = listPrecompressedDataFiles(publicDir).map((file) => path.join(publicDir, 'data', file));

  const sizes = await Promise.all([...bundles, ...dataFiles].map(writeBrotliCopy));
  const raw = sizes.reduce((sum, size) => sum + size.raw, 0);
  const compressed = sizes.reduce((sum, size) => sum + size.compressed, 0);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.info(
    `Wrote ${bundles.length} bundle and ${dataFiles.length} data brotli copies: ${megabytes(raw)} to ${megabytes(compressed)} in ${seconds}s`,
  );
}

main().catch((error) => {
  console.error('Writing the brotli copies failed:', error);
  process.exitCode = 1;
});

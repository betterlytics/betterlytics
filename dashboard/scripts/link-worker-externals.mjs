// worker.js loads the packages esbuild leaves out of the bundle by name. Turbopack's standalone output only has those
// under hashed aliases in .next/node_modules, so each one gets a link to its traced copy.
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';

const standalone = resolve('.next/standalone');
const { outputs } = JSON.parse(readFileSync('.next/worker-meta.json', 'utf8'));
const packages = new Set(
  Object.values(outputs)
    .flatMap((output) => output.imports)
    .filter(({ external, path }) => external && !isBuiltin(path))
    .map(({ path }) => path.split('/', path.startsWith('@') ? 2 : 1).join('/')),
);

for (const name of packages) {
  const installed = join('node_modules', name);
  // Optional packages that aren't installed, such as pg-native
  if (!existsSync(installed)) continue;

  const traced = join(standalone, relative(resolve('..'), realpathSync(installed)));
  if (!existsSync(join(traced, 'package.json'))) {
    throw new Error(`worker.js needs ${name}, but the standalone output doesn't contain it`);
  }
  const link = join(standalone, 'dashboard/node_modules', name);
  rmSync(link, { recursive: true, force: true });
  mkdirSync(dirname(link), { recursive: true });
  symlinkSync(relative(dirname(link), traced), link);
}

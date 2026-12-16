// Writes each changelog item's merge date for the image build, where git history isn't available.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MERGE_DATES_FILE, isShallowClone, readMergeDates } from '../src/content/changelog/merge-dates.mjs';

const dashboardDir = fileURLToPath(new URL('..', import.meta.url));

if (isShallowClone(dashboardDir)) {
  console.error(
    'Changelog items are dated from git history, and this clone is shallow. Check out with fetch-depth: 0.',
  );
  process.exit(1);
}

const dates = readMergeDates(dashboardDir);
writeFileSync(path.join(dashboardDir, MERGE_DATES_FILE), `${JSON.stringify(dates, null, 2)}\n`);
console.log(`Dated ${Object.keys(dates).length} changelog items`);

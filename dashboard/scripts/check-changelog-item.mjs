// Usage: PR_LABELS='["a-label"]' node check-changelog-item.mjs [diff range]
// The range defaults to the PR's merge commit against its base, which is what a pull_request checkout holds.
import { execFileSync } from 'node:child_process';
import {
  NO_CHANGELOG_LABEL,
  checkChangelogItem,
  parseNameStatus,
} from '../src/content/changelog/changelog-check.mjs';
import { ITEMS_DIR } from '../src/content/changelog/merge-dates.mjs';

const range = process.argv[2] ?? 'HEAD^1...HEAD';
const diff = execFileSync('git', ['diff', '--name-status', '--no-renames', '-z', range], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
const result = checkChangelogItem(parseNameStatus(diff), JSON.parse(process.env.PR_LABELS || '[]'));

if (result.addsItem) {
  console.log('Adds a changelog item.');
} else if (result.labelled) {
  console.log(`Labelled ${NO_CHANGELOG_LABEL}, so no changelog item is needed.`);
} else if (result.passes) {
  console.log('Changes nothing users see, so no changelog item is needed.');
} else {
  const message = `This PR changes what users see but adds no changelog item. Add one to dashboard/${ITEMS_DIR} (see the README next to it), or label the PR ${NO_CHANGELOG_LABEL} if users won't notice the change.`;
  console.error(process.env.GITHUB_ACTIONS ? `::error title=Changelog item missing::${message}` : message);
  console.error(`\nUser-facing changes:\n${result.userFacing.map((file) => `  ${file}`).join('\n')}`);
  process.exit(1);
}

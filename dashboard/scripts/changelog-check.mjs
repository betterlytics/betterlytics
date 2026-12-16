import { ITEMS_DIR } from '../src/content/changelog/merge-dates.mjs';

export const NO_CHANGELOG_LABEL = 'no-changelog';

const ITEM_FILE = new RegExp(`^dashboard/${ITEMS_DIR}/[^/]+\\.json$`);
const USER_FACING = /^(dashboard\/(src|messages|public)|static|backend\/src)\//;
const NOT_USER_FACING = [
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /\.md$/,
  /^dashboard\/src\/test\//,
  /^dashboard\/src\/content\/(blog\/posts|changelog\/items)\//,
  /^dashboard\/public\/(blog|changelog)\//,
];

/**
 * @param {string} output `git diff --name-status --no-renames -z` output
 * @returns {{ status: string, file: string }[]}
 */
export function parseNameStatus(output) {
  const fields = output.split('\0').filter(Boolean);
  const changes = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    changes.push({ status: fields[i], file: fields[i + 1] });
  }
  return changes;
}

/**
 * A PR that changes what users see adds a changelog item, unless it is labelled no-changelog.
 * @param {{ status: string, file: string }[]} changes paths from the repo root
 * @param {string[]} labels
 */
export function checkChangelogItem(changes, labels) {
  const userFacing = changes
    .map(({ file }) => file)
    .filter((file) => USER_FACING.test(file) && !NOT_USER_FACING.some((pattern) => pattern.test(file)));
  const addsItem = changes.some(({ status, file }) => status === 'A' && ITEM_FILE.test(file));
  const labelled = labels.includes(NO_CHANGELOG_LABEL);
  return { userFacing, addsItem, labelled, passes: addsItem || labelled || userFacing.length === 0 };
}

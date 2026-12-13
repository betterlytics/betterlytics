import { execFileSync } from 'node:child_process';

export const ITEMS_DIR = 'src/content/changelog/items';
export const MERGE_DATES_FILE = 'src/content/changelog/merge-dates.json';

/** @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** @param {string} dashboardDir */
export function isShallowClone(dashboardDir) {
  return git(dashboardDir, ['rev-parse', '--is-shallow-repository']).trim() === 'true';
}

/**
 * Parses `git log --format=%x00%cI --name-only` output, newest commit first.
 * @param {string} log
 * @returns {Record<string, string>} item id to the UTC time of the newest commit that added its file
 */
export function parseMergeLog(log) {
  /** @type {Record<string, string>} */
  const dates = {};
  for (const commit of log.split('\0').slice(1)) {
    const [committedAt, ...files] = commit.trim().split('\n');
    for (const file of files) {
      const id = /\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(file.trim())?.[1];
      if (id && !(id in dates)) {
        dates[id] = new Date(committedAt).toISOString();
      }
    }
  }
  return dates;
}

/**
 * Dates each changelog item by the commit that added it to this branch. On main that is the squash or merge
 * commit, so the date is the day its PR merged.
 * @param {string} dashboardDir
 */
export function readMergeDates(dashboardDir) {
  return parseMergeLog(
    git(dashboardDir, [
      'log',
      '--first-parent',
      '--no-renames',
      '--diff-filter=A',
      '--name-only',
      '--format=%x00%cI',
      'HEAD',
      '--',
      ITEMS_DIR,
    ]),
  );
}

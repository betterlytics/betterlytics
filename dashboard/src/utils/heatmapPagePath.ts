/**
 * The values a real page path gives a heatmap page path's wildcards, or null when it doesn't
 * belong to it. The tracker's `data-dynamic-urls` grouping stores each wildcard as `*`, also
 * for `**` patterns that span several segments, so a `*` stands for one or more characters.
 * wildcardValues in static/capture.js reads them the same way.
 */
export function matchPagePath(pagePath: string, path: string): string[] | null {
  const parts = pagePath.split('*');
  if (parts.length === 1) return path === pagePath ? [] : null;

  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!path.startsWith(first)) return null;

  const values: string[] = [];
  let position = first.length;
  for (const part of parts.slice(1, -1)) {
    const found = path.indexOf(part, position + 1);
    if (found === -1) return null;
    values.push(path.slice(position, found));
    position = found + part.length;
  }
  const end = path.length - last.length;
  if (end <= position || !path.endsWith(last)) return null;
  values.push(path.slice(position, end));
  return values;
}

export function matchesPagePath(pagePath: string, path: string): boolean {
  return matchPagePath(pagePath, path) !== null;
}

// A page path with its wildcards filled in from a real address of another page path, as far as
// the two share the text before each wildcard. The tracker groups pages by the start of their
// path and appends the rest, so `/dashboard/*` and `/dashboard/*/pages` come from one pattern
// and share their `*`. Only single path segments are taken; null when no wildcard gets a value.
// coveredPage in static/capture.js fills the same way on the captured site, but only offers a page
// with every wildcard filled; the scripts can't share code with the dashboard.
export function fillPagePath(pagePath: string, otherPagePath: string, otherAddress: string): string | null {
  const values = matchPagePath(otherPagePath, pathnameOf(otherAddress));
  if (!values) return null;

  const parts = pagePath.split('*');
  const otherParts = otherPagePath.split('*');
  let filled = 0;
  while (
    filled < parts.length - 1 &&
    filled < values.length &&
    parts[filled] === otherParts[filled] &&
    !values[filled].includes('/')
  ) {
    filled++;
  }
  if (filled === 0) return null;
  return parts.reduce((path, part, index) => path + (index <= filled ? values[index - 1] : '*') + part);
}

/** The path part of a page address such as `/profile/betterlytics/posts?tab=new`, encoded like the tracker's */
export function pathnameOf(pageAddress: string): string {
  return new URL(pageAddress, 'https://page.invalid').pathname;
}

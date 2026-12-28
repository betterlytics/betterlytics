// Params that are page-specific and should NOT be persisted across navigations
const EXCLUDED_PARAMS = ['occurrence', 'tab', 'sessionId', 'path', 'device', 'capture'];

/* Carries the current search params over to href, minus the page-specific ones. Params href carries itself win. */
export function preserveSearchParams(href: string, currentSearch: string): string {
  const url = new URL(href, 'http://placeholder');

  const params = new URLSearchParams(currentSearch);
  EXCLUDED_PARAMS.forEach((param) => params.delete(param));
  url.searchParams.forEach((value, key) => params.set(key, value));
  url.search = params.toString();

  return url.pathname + url.search + url.hash;
}

/* The query string with one param set, or removed when value is empty. Null when that changes nothing. */
export function setSearchParam(currentSearch: string, key: string, value: string | undefined): string | null {
  const currentParams = new URLSearchParams(currentSearch);
  const nextParams = new URLSearchParams(currentSearch);
  if (value === undefined || value === '') {
    nextParams.delete(key);
  } else {
    nextParams.set(key, value);
  }
  if (nextParams.toString() === currentParams.toString()) return null;
  return `?${nextParams.toString()}`;
}

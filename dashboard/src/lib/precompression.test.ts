import type { IncomingMessage } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkCustomRoutes, type RouteHas } from 'next/dist/lib/load-custom-routes';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { matchHas, prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isPrecompressedBundle,
  listPrecompressedDataFiles,
  precompressedHeaders,
  precompressedRewrites,
} from '@/lib/precompression';

const DATA_FILES = ['countries.geo.json', 'regions/DK.geo.json', 'regions/SE.geo.json'];

function match(source: string, pathname: string) {
  return getPathMatch(source, { strict: true, removeUnnamedParams: true, sensitive: false })(pathname);
}

function matching<T extends { source: string }>(rules: T[], pathname: string) {
  return rules.filter((rule) => match(rule.source, pathname));
}

function rewriteTarget(rule: { source: string; destination: string }, pathname: string) {
  const params = match(rule.source, pathname);
  if (!params) return null;
  return prepareDestination({ appendParamsToQuery: true, destination: rule.destination, params, query: {} })
    .parsedDestination.pathname;
}

function acceptsBrotli(rule: { has?: RouteHas[] }, acceptEncoding: string) {
  const request = { headers: { 'accept-encoding': acceptEncoding } } as IncomingMessage;
  return matchHas(request, {}, rule.has) !== false;
}

function nextRejects(check: () => void) {
  const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    check();
    return exit.mock.calls.length > 0;
  } finally {
    exit.mockRestore();
    error.mockRestore();
  }
}

function headerValue(rule: { headers: { key: string; value: string }[] }, key: string) {
  return rule.headers.find((header) => header.key === key)?.value;
}

describe('precompressedRewrites', () => {
  const rewrites = precompressedRewrites(DATA_FILES);

  it.each([
    ['/_next/static/chunks/main-app-0a1b2c.js', '/_next/static/chunks/main-app-0a1b2c.js.br'],
    ['/_next/static/css/44d3d301709d29e7.css', '/_next/static/css/44d3d301709d29e7.css.br'],
    [
      '/_next/static/chunks/app/(app)/dashboard/%5BdashboardId%5D/layout-b5fe.js',
      '/_next/static/chunks/app/(app)/dashboard/%5BdashboardId%5D/layout-b5fe.js.br',
    ],
    ['/data/countries.geo.json', '/data/countries.geo.json.br'],
    ['/data/regions/DK.geo.json', '/data/regions/DK.geo.json.br'],
  ])('sends %s to its brotli copy', (pathname, expected) => {
    const [rule, ...others] = matching(rewrites, pathname);
    expect(others).toHaveLength(0);
    expect(rewriteTarget(rule, pathname)).toBe(expected);
  });

  it.each([
    '/_next/static/chunks/main-app-0a1b2c.js.map',
    '/_next/static/media/inter-latin.woff2',
    '/_next/static/chunks/main-app-0a1b2c.js.br',
    '/_next/image',
    '/data/regions/XX.geo.json',
    '/data/countriesXgeo.json',
    '/data/countries.geo.json.br',
    '/dashboard/data/countries.geo.json',
    '/en/pricing',
  ])('leaves %s alone', (pathname) => {
    expect(matching(rewrites, pathname)).toHaveLength(0);
  });

  it.each([
    'br, gzip',
    'gzip, deflate, br, zstd',
    'gzip, deflate, br',
    'br',
    'BR, gzip',
    'br;q=1.0, gzip;q=0.8',
    'gzip;q=0, br',
    'gzip, br ; q=0.05',
  ])('applies when the client sends Accept-Encoding: %s', (acceptEncoding) => {
    expect(rewrites.every((rule) => acceptsBrotli(rule, acceptEncoding))).toBe(true);
  });

  it.each([
    'gzip, deflate',
    'gzip',
    'identity',
    'gzip, brotli',
    'xbr',
    '*',
    '',
    'gzip, br;q=0',
    'br;q=0.0, gzip',
    'gzip, br ; q=0',
  ])('does not apply when the client sends Accept-Encoding: %s', (acceptEncoding) => {
    expect(rewrites.some((rule) => acceptsBrotli(rule, acceptEncoding))).toBe(false);
  });

  it('matches a data file with regex characters in its name literally', () => {
    const odd = precompressedRewrites(['odd+name(1).geo.json']);
    expect(matching(odd, '/data/odd+name(1).geo.json')).toHaveLength(1);
    expect(matching(odd, '/data/odddname(1).geo.json')).toHaveLength(0);
    expect(matching(odd, '/data/odd+name1.geo.json')).toHaveLength(0);
  });

  it('adds no data rule when there are no data files', () => {
    expect(matching(precompressedRewrites([]), '/data/countries.geo.json')).toHaveLength(0);
    expect(matching(precompressedRewrites([]), '/_next/static/chunks/a.js')).toHaveLength(1);
  });
});

describe('precompressedHeaders', () => {
  const headers = precompressedHeaders(DATA_FILES);

  it('covers exactly the requests the rewrites cover', () => {
    const rewrites = precompressedRewrites(DATA_FILES);
    expect(headers.map(({ source, has }) => ({ source, has }))).toEqual(
      rewrites.map(({ source, has }) => ({ source, has })),
    );
  });

  it.each([
    ['/_next/static/chunks/main-app-0a1b2c.js', 'application/javascript; charset=UTF-8'],
    ['/_next/static/css/44d3d301709d29e7.css', 'text/css; charset=UTF-8'],
    ['/data/regions/SE.geo.json', 'application/json; charset=UTF-8'],
  ])('labels %s as brotli with its own content type', (pathname, contentType) => {
    const [rule, ...others] = matching(headers, pathname);
    expect(others).toHaveLength(0);
    expect(headerValue(rule, 'Content-Encoding')).toBe('br');
    expect(headerValue(rule, 'Content-Type')).toBe(contentType);
    expect(headerValue(rule, 'Vary')).toBe('Accept-Encoding');
  });
});

describe('many data files', () => {
  const files = Array.from({ length: 600 }, (_, index) => `regions/R${index}.geo.json`);
  const rewrites = precompressedRewrites(files);

  it('produces routes Next accepts, which a single rule for all of them would not be', () => {
    const tooLong = `/data/:path(${files.join('|')})`;
    expect(
      nextRejects(() => checkCustomRoutes([{ source: tooLong, destination: '/data/:path.br' }], 'rewrite')),
    ).toBe(true);
    expect(nextRejects(() => checkCustomRoutes(rewrites, 'rewrite'))).toBe(false);
    expect(nextRejects(() => checkCustomRoutes(precompressedHeaders(files), 'header'))).toBe(false);
  });

  it('still matches every file exactly once', () => {
    for (const file of files) {
      expect(matching(rewrites, `/data/${file}`)).toHaveLength(1);
    }
  });
});

describe('listPrecompressedDataFiles', () => {
  const created: string[] = [];

  afterEach(() => {
    created.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
  });

  function publicDirWith(files: string[]) {
    const publicDir = mkdtempSync(path.join(tmpdir(), 'precompression-'));
    created.push(publicDir);
    for (const file of files) {
      const target = path.join(publicDir, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, '{}');
    }
    return publicDir;
  }

  it('lists the json files under data, nested ones included, with forward slashes', () => {
    const publicDir = publicDirWith([
      'data/regions/SE.geo.json',
      'data/countries.geo.json',
      'data/regions/DK.geo.json',
      'data/countries.geo.json.br',
      'data/readme.txt',
      'other/ignored.json',
    ]);
    expect(listPrecompressedDataFiles(publicDir)).toEqual([
      'countries.geo.json',
      'regions/DK.geo.json',
      'regions/SE.geo.json',
    ]);
  });

  it('returns nothing when there is no data folder', () => {
    expect(listPrecompressedDataFiles(publicDirWith(['favicon.ico']))).toEqual([]);
  });
});

describe('isPrecompressedBundle', () => {
  it.each(['main-app-0a1b2c.js', '44d3d301709d29e7.css', '_buildManifest.js'])('accepts %s', (name) => {
    expect(isPrecompressedBundle(name)).toBe(true);
  });

  it.each(['main-app-0a1b2c.js.map', 'main-app-0a1b2c.js.br', 'inter-latin.woff2', 'icon.png', 'data.json'])(
    'rejects %s',
    (name) => {
      expect(isPrecompressedBundle(name)).toBe(false);
    },
  );
});

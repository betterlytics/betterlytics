import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { Header, Rewrite, RouteHas } from 'next/dist/lib/load-custom-routes';

type Target = { prefix: string; pattern: string; contentType: string };

const BUNDLE_CONTENT_TYPES = {
  js: 'application/javascript; charset=UTF-8',
  css: 'text/css; charset=UTF-8',
};
const DATA_CONTENT_TYPE = 'application/json; charset=UTF-8';

// Next rejects a route whose compiled source is longer than 4096 characters
const MAX_PATTERN_LENGTH = 2000;

// A br entry in Accept-Encoding, in any case, unless the client rules it out with q=0
const ACCEPTS_BROTLI: RouteHas[] = [
  {
    type: 'header',
    key: 'accept-encoding',
    value: '(?:.*,)?\\s*[bB][rR]\\s*(?!;\\s*[qQ]=0(?:\\.0*)?(?![\\d.]))(?:[;,].*)?',
  },
];

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dataPatterns(dataFiles: string[]) {
  return dataFiles.map(escapeRegex).reduce<string[]>((patterns, file) => {
    const last = patterns.at(-1);
    return last !== undefined && last.length + file.length < MAX_PATTERN_LENGTH
      ? [...patterns.slice(0, -1), `${last}|${file}`]
      : [...patterns, file];
  }, []);
}

function targets(dataFiles: string[]): Target[] {
  return [
    ...Object.entries(BUNDLE_CONTENT_TYPES).map(([extension, contentType]) => ({
      prefix: '/_next/static',
      pattern: `.+\\.${extension}`,
      contentType,
    })),
    ...dataPatterns(dataFiles).map((pattern) => ({ prefix: '/data', pattern, contentType: DATA_CONTENT_TYPE })),
  ];
}

function source({ prefix, pattern }: Target) {
  return `${prefix}/:path(${pattern})`;
}

/* Whether a file under .next/static gets a brotli copy at build time. */
export function isPrecompressedBundle(fileName: string) {
  return Object.keys(BUNDLE_CONTENT_TYPES).some((extension) => fileName.endsWith(`.${extension}`));
}

/* The json files under public/data, relative to that folder, that get a brotli copy at build time. */
export function listPrecompressedDataFiles(publicDir: string) {
  const dataDir = path.join(publicDir, 'data');
  if (!existsSync(dataDir)) return [];
  return readdirSync(dataDir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.split(path.sep).join('/'))
    .toSorted();
}

/* Rewrites that send clients accepting brotli to the .br copy written next to each bundle and data file. */
export function precompressedRewrites(dataFiles: string[]): Rewrite[] {
  return targets(dataFiles).map((target) => ({
    source: source(target),
    has: ACCEPTS_BROTLI,
    destination: `${target.prefix}/:path.br`,
  }));
}

/* Headers for the same requests: Next matches headers on the requested path, before the rewrite runs. */
export function precompressedHeaders(dataFiles: string[]): Header[] {
  return targets(dataFiles).map((target) => ({
    source: source(target),
    has: ACCEPTS_BROTLI,
    headers: [
      { key: 'Content-Encoding', value: 'br' },
      { key: 'Content-Type', value: target.contentType },
      { key: 'Vary', value: 'Accept-Encoding' },
    ],
  }));
}

import fs from 'node:fs';
import path from 'node:path';
import { imageSize } from 'image-size';

export function readImageSize(bytes: Uint8Array) {
  try {
    return imageSize(bytes);
  } catch {
    return undefined;
  }
}

export function readPublicAsset(publicDir: string, src: string): Uint8Array | undefined {
  const assetPath = path.join(publicDir, src);
  return fs.existsSync(assetPath) ? fs.readFileSync(assetPath) : undefined;
}

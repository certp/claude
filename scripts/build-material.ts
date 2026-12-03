import { createHmac } from 'node:crypto';

import { PREVIEW_BANK } from '../src/catalog/bank-profile.ts';
import { deriveBuildMaterial as privateMaterial } from './private/build-material.ts';

export function deriveBuildMaterial(seed: string) {
  const material = privateMaterial(seed);
  if (PREVIEW_BANK) {
    material.masks.synthetic = createHmac('sha256', seed)
      .update('preview-synthetic-bank-v1')
      .digest('base64');
  }

  return material;
}

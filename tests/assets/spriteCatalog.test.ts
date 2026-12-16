import { existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CAR_COLORS,
  CAR_VIEWS,
  TUNNEL_DIRECTIONS,
  getCarSpriteUrl,
  getKeySpriteUrl,
  getLongTunnelSpriteUrl,
  getObstacleSpriteUrl,
} from '../../src/assets/spriteCatalog';

const PUBLIC_DIR = resolve(__dirname, '../../public');

function expectSpriteExists(urlPath: string) {
  const rel = urlPath.replace(/^\//, '');
  const fullPath = join(PUBLIC_DIR, rel);
  expect(existsSync(fullPath), `Missing sprite: ${fullPath}`).toBe(true);
  expect(statSync(fullPath).size, `Empty sprite: ${fullPath}`).toBeGreaterThan(500);
}

describe('Gate 1 — Extracted Sprite Asset Catalog', () => {
  it('provides all 24 car sprites (6 colors × 4 views)', () => {
    for (const color of CAR_COLORS) {
      for (const view of CAR_VIEWS) {
        expectSpriteExists(getCarSpriteUrl(color, view));
      }
    }
  });

  it('provides wall, blind-box, and 4-direction single tunnel sprites', () => {
    expectSpriteExists(getObstacleSpriteUrl('wall'));
    expectSpriteExists(getObstacleSpriteUrl('blind-box'));
    for (const dir of TUNNEL_DIRECTIONS) {
      expectSpriteExists(getObstacleSpriteUrl(`tunnel-${dir}`));
    }
  });

  it('provides all 6 key sprites and 24 long-tunnel sprites (full + 3 modular parts)', () => {
    for (const color of CAR_COLORS) {
      expectSpriteExists(getKeySpriteUrl(color));
      for (const part of ['full', 'tail', 'body', 'door'] as const) {
        expectSpriteExists(getLongTunnelSpriteUrl(color, part));
      }
    }
  });
});

import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('GitHub Pages の公開先に合わせて base が /ai-flagpedia になっている', () => {
  const config = readFileSync(new URL('../../astro.config.mjs', import.meta.url), 'utf-8');
  expect(config).toMatch(/base:\s*'\/ai-flagpedia'/);
  expect(config).toMatch(/site:\s*'https:\/\/taku0310\.github\.io'/);
});

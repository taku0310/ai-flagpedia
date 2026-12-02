import { expect, test } from 'vitest';
import { joinBase } from '../../src/lib/url';

test.each([
  ['/ai-flagpedia/', 'europe/', '/ai-flagpedia/europe/'],
  ['/ai-flagpedia', '/europe/', '/ai-flagpedia/europe/'],
  ['/ai-flagpedia/', '/flags/dk.svg', '/ai-flagpedia/flags/dk.svg'],
  ['/ai-flagpedia/', '', '/ai-flagpedia/'],
  ['/', '/europe/', '/europe/'],
])('joinBase(%s, %s) は %s', (base, path, expected) => {
  expect(joinBase(base, path)).toBe(expected);
});

import { expect, test } from 'vitest';
import { LINKABLE_SELECTOR } from '../../src/lib/map-link-selector';

test('連動の対象は data-code を持つ要素のうち inert を除いたもの', () => {
  expect(LINKABLE_SELECTOR).toContain('[data-code]');
  expect(LINKABLE_SELECTOR).toContain(':not([data-state="inert"])');
});

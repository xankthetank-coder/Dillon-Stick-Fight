import { describe, expect, it } from 'vitest';
import { canShowUpdate } from '../src/render/updateBanner';

describe('update banner', () => {
  it('waits while a fight (or its pause menu) is on screen', () => {
    expect(canShowUpdate(['Game'])).toBe(false);
    expect(canShowUpdate(['Pause'])).toBe(false);
    expect(canShowUpdate(['Settings', 'Pause'])).toBe(false);
  });
  it('shows on menus', () => {
    expect(canShowUpdate(['Title'])).toBe(true);
    expect(canShowUpdate(['RoundClear'])).toBe(true);
    expect(canShowUpdate(['GameOver'])).toBe(true);
    expect(canShowUpdate([])).toBe(true);
  });
});

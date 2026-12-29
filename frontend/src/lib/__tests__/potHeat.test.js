import { expect, it } from 'vitest';
import { potHeat } from '../potHeat';

it('grows with the pot, measured in big blinds, up to 1', () => {
  expect(potHeat(0, 100)).toBe(0);
  expect(potHeat(1450, 0)).toBe(0);
  expect(potHeat(undefined, undefined)).toBe(0);
  expect(potHeat(1450, 100)).toBeCloseTo(0.594, 2);
  expect(potHeat(1_000_000, 100)).toBe(1);
});

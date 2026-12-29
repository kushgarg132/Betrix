import { describe, expect, it } from 'vitest';
import { seatLayout } from '../seatLayout';

describe('seatLayout', () => {
  for (const orientation of ['portrait', 'landscape']) {
    for (let n = 2; n <= 6; n++) {
      it(`${orientation}, ${n} seats: everyone but the hero, clockwise, clear of the hero's cards`, () => {
        for (let hero = 0; hero < n; hero++) {
          const seats = seatLayout(n, hero, orientation);
          expect(seats).toHaveLength(n);
          expect(seats[hero]).toBeNull();
          const others = Array.from({ length: n - 1 }, (_, i) => seats[(hero + 1 + i) % n]);
          others.forEach((s, i) => {
            expect(s.left).toBeGreaterThan(4);
            expect(s.left).toBeLessThan(96);
            expect(s.top).toBeGreaterThan(4);
            expect(Math.hypot(s.left - 50, s.top - 100)).toBeGreaterThan(25);
            if (i) expect(s.left).toBeGreaterThan(others[i - 1].left); // the hero's left, over the top, to the right
          });
        }
      });
    }
  }

  it('puts a single opponent opposite the hero', () => {
    expect(seatLayout(2, 0)[1].left).toBeCloseTo(50, 5);
  });

  it('gives a watcher a seat for everyone', () => {
    const seats = seatLayout(6, -1, 'landscape');
    expect(seats.every(Boolean)).toBe(true);
    expect(seats[0].left).toBeLessThan(50);
  });

  it('puts everyone in one row on a phone on its side', () => {
    const others = seatLayout(6, 2, 'short').filter(Boolean);
    expect(new Set(others.map((s) => s.top)).size).toBe(1);
    expect(Math.min(...others.map((s) => s.left))).toBeGreaterThan(5);
    expect(Math.max(...others.map((s) => s.left))).toBeLessThan(95);
  });

  it('keeps all six in view for a watcher on a phone on its side', () => {
    const lefts = seatLayout(6, -1, 'short').map((s) => s.left);
    expect(Math.min(...lefts)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...lefts)).toBeLessThanOrEqual(90);
  });

  it('seats people all round an upright table for a watcher, never beside the board', () => {
    for (let n = 1; n <= 6; n++) {
      for (const s of seatLayout(n, -1)) {
        expect(s.left).toBeGreaterThan(10);
        expect(s.left).toBeLessThan(90);
        expect(s.top < 45 || s.top > 70).toBe(true); // the board lies between
      }
    }
  });

  it('is empty for no seats', () => {
    expect(seatLayout(0, -1)).toEqual([]);
  });
});

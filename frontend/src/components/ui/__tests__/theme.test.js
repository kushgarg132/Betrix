import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = readdirSync('src', { recursive: true }).filter((f) => /\.(jsx?|css)$/.test(f) && !f.includes('__tests__'));
const css = readFileSync('src/index.css', 'utf8');
const color = (name) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`))?.[1];

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('the Lamplight theme', () => {
  it('has nothing left of the neon look, and no ember text', () => {
    const old = files.filter((f) => /neon|glow|text-ember(?!-ink)|text-(success|warning|danger|text-dim)\b/.test(readFileSync(join('src', f), 'utf8')));
    expect(old).toEqual([]);
  });

  it('keeps out catch-all transitions, blurred backdrops and heavy type', () => {
    expect(files.filter((f) => /transition-all|backdrop-blur|font-(bold|extrabold|black)\b/.test(readFileSync(join('src', f), 'utf8')))).toEqual([]);
  });

  it.each([
    ...['background', 'surface', 'surface-elevated', 'surface-warm', 'seat'].flatMap((s) => [['text', s], ['text-muted', s]]),
    ['ember-ink', 'ember'], ['text', 'oxblood'], ['card-red', 'card-face'], ['card-black', 'card-face'],
  ])('%s can be read on %s', (text, surface) => {
    expect(contrast(color(text), color(surface))).toBeGreaterThanOrEqual(4.5);
  });
});

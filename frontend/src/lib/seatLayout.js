// The arc everyone else sits on, in % of the table's box, and how far it reaches round from the top in degrees.
const ARC = {
  portrait: { cy: 43, rx: 38, ry: 34.5, reach: 75 },
  landscape: { cy: 47.5, rx: 43, ry: 41, reach: 104 },
};
const MAX_GAP = 70; // two or three people sit together, not at the far ends

/**
 * Where every seat is on screen, by player index: clockwise from the hero (the order the action
 * moves), along the far side of the table. The hero has no seat here: their cards lie at the near
 * edge. Someone watching (heroIndex -1) sees everyone on the arc.
 */
export function seatLayout(seatCount, heroIndex, orientation = 'portrait') {
  const { cy, rx, ry, reach } = ARC[orientation] ?? {}; // 'short', a phone on its side, has everyone in one row
  const others = heroIndex >= 0 ? seatCount - 1 : seatCount;
  // Someone watching has no cards at the near edge of an upright table: a fifth and sixth player sit there
  const near = heroIndex < 0 && orientation === 'portrait' ? Math.max(0, others - 4) : 0;
  const far = others - near;
  const gap = far > 1 ? Math.min((2 * reach) / (far - 1), MAX_GAP) : 0;
  return Array.from({ length: seatCount }, (_, i) => {
    if (i === heroIndex) return null;
    const place = heroIndex >= 0 ? (i - heroIndex - 1 + seatCount) % seatCount : i;
    if (orientation === 'short') {
      const step = others > 5 ? 16 : 19;
      return { left: 50 + (place - (others - 1) / 2) * step, top: 17, step };
    }
    if (near && place === 0) return { left: near === 1 ? 50 : 32, top: 74 };
    if (near === 2 && place === 5) return { left: 68, top: 74 };
    const angle = ((place - (near ? 1 : 0) - (far - 1) / 2) * gap * Math.PI) / 180;
    return { left: 50 + rx * Math.sin(angle), top: cy - ry * Math.cos(angle) };
  });
}

/** How hot the rim of the table is, 0 to 1. A hundred big blinds in the pot is as hot as it gets. */
export function potHeat(pot, bigBlind) {
  if (!(pot > 0) || !(bigBlind > 0)) return 0;
  return Math.min(1, Math.log(1 + pot / bigBlind) / Math.log(101));
}

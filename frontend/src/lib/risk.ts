/** Matches NoctRiskEngine LTV_BPS (75%). */
export const LTV_BPS = 7500n;
export const BPS_DENOM = 10000n;

export function computeBorrowCapacity(collateral: bigint, borrowed: bigint) {
  const borrowPower = (collateral * LTV_BPS) / BPS_DENOM;
  const available = borrowPower > borrowed ? borrowPower - borrowed : 0n;
  return { borrowPower, available, ltvPercent: 75 };
}

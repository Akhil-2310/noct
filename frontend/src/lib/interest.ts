/** Default APY rates — mirrors NoctInterestEngine constructor defaults. */
export const DEFAULT_SUPPLY_RATE_BPS: Record<number, number> = {
  0: 500, // USDC 5%
  1: 400, // ETH 4%
};

export const DEFAULT_BORROW_RATE_BPS: Record<number, number> = {
  0: 1000, // USDC 10%
  1: 800, // ETH 8%
};

export const SECONDS_PER_YEAR = 365 * 24 * 60 * 60;

export function bpsToApyPercent(bps: number): string {
  return (bps / 100).toFixed(2);
}

/** Estimate accrued balance client-side from last on-chain balance and timestamp. */
export function estimateAccruedBalance(
  balance: bigint,
  rateBps: number,
  lastAccrual: bigint,
  nowSeconds: bigint = BigInt(Math.floor(Date.now() / 1000)),
): bigint {
  if (balance === 0n || rateBps === 0) return balance;
  const elapsed = nowSeconds > lastAccrual ? nowSeconds - lastAccrual : 0n;
  if (elapsed === 0n) return balance;

  const factorBps = (BigInt(rateBps) * elapsed) / BigInt(SECONDS_PER_YEAR);
  if (factorBps === 0n) return balance;

  const interest = (balance * factorBps) / 10000n;
  return balance + interest;
}

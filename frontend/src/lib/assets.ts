export const ASSETS = [
  { id: 0, symbol: "USDC", name: "USD Coin", decimals: 6 },
  /** On-chain ETH uses 6-decimal confidential units (1 unit = 1e-6 ETH / 1e12 wei). */
  { id: 1, symbol: "ETH", name: "Ethereum", decimals: 6 },
] as const;

export type AssetId = (typeof ASSETS)[number]["id"];

export function getAsset(id: number) {
  return ASSETS.find((asset) => asset.id === id) ?? ASSETS[0];
}

export function formatAmount(value: bigint, decimals: number): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / 10n ** BigInt(decimals);
  const fraction = abs % 10n ** BigInt(decimals);
  const fractionStr = fraction.toString().padStart(decimals, "0").replace(/0+$/, "");
  const formatted = fractionStr ? `${whole}.${fractionStr}` : whole.toString();
  return negative ? `-${formatted}` : formatted;
}

export function parseAmount(value: string, decimals: number): bigint {
  const trimmed = value.trim();
  if (!trimmed) return 0n;
  const [whole, fraction = ""] = trimmed.split(".");
  const paddedFraction = fraction.padEnd(decimals, "0").slice(0, decimals);
  return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(paddedFraction || "0");
}

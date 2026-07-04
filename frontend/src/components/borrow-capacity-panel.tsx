"use client";

import { useState } from "react";
import { Eye, EyeOff, Info } from "lucide-react";
import { useEncryptedBalance } from "@/hooks/useNoctVault";
import { ASSETS, formatAmount } from "@/lib/assets";
import { computeBorrowCapacity } from "@/lib/risk";
import { Badge, Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";

const COLLATERAL_ASSET = 0;

export function BorrowCapacityPanel() {
  const asset = ASSETS[COLLATERAL_ASSET];
  const collateral = useEncryptedBalance("collateral", COLLATERAL_ASSET);
  const borrowed = useEncryptedBalance("borrowed", COLLATERAL_ASSET);

  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collateralAmount, setCollateralAmount] = useState<bigint | null>(null);
  const [borrowedAmount, setBorrowedAmount] = useState<bigint | null>(null);

  const hasPositions = collateral.hasBalance || borrowed.hasBalance;

  async function onReveal() {
    if (visible) {
      setVisible(false);
      return;
    }

    if (collateralAmount !== null && borrowedAmount !== null) {
      setVisible(true);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [collateralValue, borrowedValue] = await Promise.all([
        collateral.decrypt(),
        borrowed.decrypt(),
      ]);
      setCollateralAmount(collateralValue ?? 0n);
      setBorrowedAmount(borrowedValue ?? 0n);
      setVisible(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Decrypt failed";
      setError(
        message.includes("permit_denied")
          ? "CoFHE permit rejected. Reconnect on Sepolia and approve the permit signature."
          : message,
      );
      setVisible(false);
    } finally {
      setLoading(false);
    }
  }

  const capacity =
    visible && collateralAmount !== null && borrowedAmount !== null
      ? computeBorrowCapacity(collateralAmount, borrowedAmount)
      : null;

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Borrowing power</h2>
          <p className="mt-1 text-sm text-slate-500">
            Based on your USDC collateral at 75% LTV, minus existing USDC debt.
          </p>
        </div>
        <Badge variant="blue">75% LTV</Badge>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#ebf2ff] p-3 text-xs text-[#0052cc]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Collateral comes from your wallet via <strong>Add collateral</strong>, not from Lending
          supply. Only USDC collateral counts toward the borrow limit today.
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Metric
          label="USDC collateral"
          value={
            visible && collateralAmount !== null
              ? `${formatAmount(collateralAmount, asset.decimals)} ${asset.symbol}`
              : collateral.hasBalance
                ? "Encrypted on-chain"
                : "None posted"
          }
        />
        <Metric
          label="USDC borrowed"
          value={
            visible && borrowedAmount !== null
              ? `${formatAmount(borrowedAmount, asset.decimals)} ${asset.symbol}`
              : borrowed.hasBalance
                ? "Encrypted on-chain"
                : "None"
          }
        />
        <Metric
          label="Available to borrow"
          value={
            capacity
              ? `${formatAmount(capacity.available, asset.decimals)} ${asset.symbol}`
              : hasPositions
                ? "Decrypt to view"
                : "Add collateral first"
          }
          highlight
        />
      </div>

      {capacity ? (
        <p className="mt-3 text-xs text-slate-500">
          Max borrow power: {formatAmount(capacity.borrowPower, asset.decimals)} {asset.symbol}{" "}
          (75% of collateral). Pool liquidity may cap the actual borrow amount.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" disabled={loading} onClick={onReveal}>
          {loading ? (
            "Decrypting..."
          ) : visible ? (
            <>
              <EyeOff className="h-4 w-4" />
              Hide
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" />
              Reveal borrowing power
            </>
          )}
        </Button>
        {!hasPositions ? (
          <p className="text-xs text-slate-500">
            Shield mUSDC on Payments, then use Add collateral below.
          </p>
        ) : null}
      </div>

      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </Card>
  );
}

function Metric({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={cn("mt-1 font-semibold", highlight ? "text-[#0052cc]" : "text-slate-900")}>
        {value}
      </p>
    </div>
  );
}

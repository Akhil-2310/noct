"use client";

import { ASSETS } from "@/lib/assets";
import {
  bpsToApyPercent,
  DEFAULT_BORROW_RATE_BPS,
  DEFAULT_SUPPLY_RATE_BPS,
} from "@/lib/interest";
import { Card } from "@/components/ui";

export function InterestRatesPanel({ variant }: { variant: "lending" | "borrowing" }) {
  const rates = variant === "lending" ? DEFAULT_SUPPLY_RATE_BPS : DEFAULT_BORROW_RATE_BPS;
  const title = variant === "lending" ? "Supply APY" : "Borrow APY";

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {variant === "lending"
          ? "Earn yield on supplied liquidity. Interest accrues on-chain when you interact."
          : "Borrowers pay interest on outstanding debt. Repayments return principal + interest to the pool."}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {ASSETS.map((asset) => (
          <div
            key={asset.id}
            className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-4 py-3"
          >
            <span className="text-sm font-medium text-slate-700">{asset.symbol}</span>
            <span className="text-sm font-semibold text-[#0052cc]">
              {bpsToApyPercent(rates[asset.id])}% APY
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

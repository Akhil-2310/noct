"use client";

import { ArrowRight, Info } from "lucide-react";
import { Card } from "@/components/ui";

export function LendingPoolInfo() {
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold text-slate-900">How the lending pool works</h2>
      <p className="mt-2 text-sm text-slate-600">
        The pool is the shared pot of encrypted liquidity that borrowers draw from. When you{" "}
        <strong>supply</strong>, you move assets from your private wallet into that pool and track
        your own <strong>supplied balance</strong> separately.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <Step label="Wallet" />
        <ArrowRight className="h-4 w-4 text-slate-400" />
        <Step label="Supply" highlight />
        <ArrowRight className="h-4 w-4 text-slate-400" />
        <Step label="Pool liquidity" />
        <ArrowRight className="h-4 w-4 text-slate-400" />
        <Step label="Borrowers withdraw" />
      </div>

      <ul className="mt-5 space-y-2 text-sm text-slate-600">
        <li>
          <strong>Pool</strong> — total encrypted liquidity available for loans (USDC or ETH per
          asset).
        </li>
        <li>
          <strong>Your supply</strong> — how much you deposited; withdraw pulls it back to your
          wallet.
        </li>
        <li>
          <strong>Why supply?</strong> — suppliers earn encrypted interest paid by borrowers (5% USDC / 4%
          ETH APY by default). Yield accrues on-chain when you supply, withdraw, or decrypt.
        </li>
      </ul>

      <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Supplying is separate from borrowing collateral. To borrow against your assets, use the
          Borrowing page and post collateral from your wallet.
        </p>
      </div>
    </Card>
  );
}

function Step({ label, highlight }: { label: string; highlight?: boolean }) {
  return (
    <span
      className={
        highlight
          ? "rounded-full bg-[#ebf2ff] px-3 py-1 font-medium text-[#0052cc]"
          : "rounded-full border border-slate-200 bg-white px-3 py-1"
      }
    >
      {label}
    </span>
  );
}

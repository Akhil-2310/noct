"use client";

import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Lock } from "lucide-react";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/ui";
import { ApyComparisonChart, PoolFlowDiagram, YieldProjectionChart } from "@/components/lending-charts";
import { AmountForm, EncryptedBalancePanel, useParsedAmount } from "@/components/vault-forms";
import { useNoctProtocol } from "@/hooks/useNoctVault";
import { type AssetId } from "@/lib/assets";

export default function LendingPage() {
  const { protocolReady, supply, withdrawSupply } = useNoctProtocol();

  const [supplyAssetId, setSupplyAssetId] = useState<AssetId>(0);
  const [supplyAmount, setSupplyAmount] = useState("");
  const [withdrawAssetId, setWithdrawAssetId] = useState<AssetId>(0);
  const [withdrawAmount, setWithdrawAmount] = useState("");

  const parsedSupplyAmount = useParsedAmount(supplyAmount, supplyAssetId);
  const parsedWithdrawAmount = useParsedAmount(withdrawAmount, withdrawAssetId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lending"
        subtitle="Supply encrypted wallet funds to the shared lending pool. Borrowers draw from this liquidity when they take loans."
        badge={
          <Badge variant="blue">
            <Lock className="h-3 w-3" />
            Encrypted pool
          </Badge>
        }
      />

      <PoolFlowDiagram />

      <div className="grid gap-5 xl:grid-cols-2">
        <ApyComparisonChart />
        <YieldProjectionChart />
      </div>

      <div className="noct-animate-in" style={{ animationDelay: "240ms" }}>
        <SectionTitle title="Your supplied balances" />
        <div className="grid gap-4 md:grid-cols-2">
          <EncryptedBalancePanel assetId={0} kind="supplied" title="USDC supplied" compact />
          <EncryptedBalancePanel assetId={1} kind="supplied" title="ETH supplied" compact />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="noct-animate-in noct-card-hover p-6" style={{ animationDelay: "320ms" }}>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ebf2ff] text-[#0052cc]">
              <ArrowUpFromLine className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-semibold text-slate-900">Supply to pool</h2>
              <p className="text-sm text-slate-500">Move wallet funds into the encrypted lending pool.</p>
            </div>
          </div>
          <div className="mt-5">
            <AmountForm
              assetId={supplyAssetId}
              onAssetChange={setSupplyAssetId}
              amount={supplyAmount}
              onAmountChange={setSupplyAmount}
              submitLabel="Supply"
              disabled={!protocolReady}
              layout="stacked"
              onSubmit={async () => {
                await supply(supplyAssetId, parsedSupplyAmount);
                setSupplyAmount("");
              }}
            />
          </div>
        </Card>

        <Card className="noct-animate-in noct-card-hover p-6" style={{ animationDelay: "400ms" }}>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <ArrowDownToLine className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-semibold text-slate-900">Withdraw supply</h2>
              <p className="text-sm text-slate-500">Pull supplied liquidity back into your private wallet.</p>
            </div>
          </div>
          <div className="mt-5">
            <AmountForm
              assetId={withdrawAssetId}
              onAssetChange={setWithdrawAssetId}
              amount={withdrawAmount}
              onAmountChange={setWithdrawAmount}
              submitLabel="Withdraw"
              disabled={!protocolReady}
              layout="stacked"
              onSubmit={async () => {
                await withdrawSupply(withdrawAssetId, parsedWithdrawAmount);
                setWithdrawAmount("");
              }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

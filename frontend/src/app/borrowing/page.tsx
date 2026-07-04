"use client";

import { useState } from "react";
import { Shield } from "lucide-react";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/ui";
import { BorrowCapacityPanel } from "@/components/borrow-capacity-panel";
import { InterestRatesPanel } from "@/components/interest-rates-panel";
import { AmountForm, EncryptedBalancePanel, useParsedAmount } from "@/components/vault-forms";
import { useNoctProtocol } from "@/hooks/useNoctVault";
import { ASSETS, type AssetId } from "@/lib/assets";

export default function BorrowingPage() {
  const { protocolReady, addCollateral, borrow, repay } = useNoctProtocol();

  const [collateralAssetId, setCollateralAssetId] = useState<AssetId>(0);
  const [collateralAmount, setCollateralAmount] = useState("");
  const [borrowAssetId, setBorrowAssetId] = useState<AssetId>(0);
  const [borrowAmount, setBorrowAmount] = useState("");
  const [repayAssetId, setRepayAssetId] = useState<AssetId>(0);
  const [repayAmount, setRepayAmount] = useState("");

  const parsedCollateral = useParsedAmount(collateralAmount, collateralAssetId);
  const parsedBorrow = useParsedAmount(borrowAmount, borrowAssetId);
  const parsedRepay = useParsedAmount(repayAmount, repayAssetId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Borrowing"
        subtitle="Post encrypted collateral from your wallet, then borrow from the lending pool. LTV is checked on-chain over ciphertext."
        badge={
          <Badge variant="blue">
            <Shield className="h-3 w-3" />
            Encrypted risk engine
          </Badge>
        }
      />

      <BorrowCapacityPanel />

      <InterestRatesPanel variant="borrowing" />

      <div>
        <SectionTitle title="Your positions" />
        <div className="grid gap-4 md:grid-cols-2">
          {ASSETS.map((asset) => (
            <EncryptedBalancePanel
              key={`c-${asset.id}`}
              assetId={asset.id}
              kind="collateral"
              title={`${asset.symbol} collateral`}
              compact
            />
          ))}
          {ASSETS.map((asset) => (
            <EncryptedBalancePanel
              key={`b-${asset.id}`}
              assetId={asset.id}
              kind="borrowed"
              title={`${asset.symbol} borrowed`}
              compact
            />
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="noct-card-hover p-6">
          <h2 className="font-semibold text-slate-900">Add collateral</h2>
          <p className="mt-1 text-sm text-slate-500">
            Lock wallet funds as collateral. Required before you can borrow.
          </p>
          <div className="mt-4">
            <AmountForm
              assetId={collateralAssetId}
              onAssetChange={setCollateralAssetId}
              amount={collateralAmount}
              onAmountChange={setCollateralAmount}
              submitLabel="Add collateral"
              disabled={!protocolReady}
              layout="stacked"
              onSubmit={async () => {
                await addCollateral(collateralAssetId, parsedCollateral);
                setCollateralAmount("");
              }}
            />
          </div>
        </Card>
        <Card className="noct-card-hover p-6">
          <h2 className="font-semibold text-slate-900">Borrow</h2>
          <p className="mt-1 text-sm text-slate-500">
            Draw from the lending pool up to your encrypted LTV limit.
          </p>
          <div className="mt-4">
            <AmountForm
              assetId={borrowAssetId}
              onAssetChange={setBorrowAssetId}
              amount={borrowAmount}
              onAmountChange={setBorrowAmount}
              submitLabel="Borrow"
              disabled={!protocolReady}
              layout="stacked"
              onSubmit={async () => {
                await borrow(borrowAssetId, parsedBorrow);
                setBorrowAmount("");
              }}
            />
          </div>
        </Card>
        <Card className="noct-card-hover p-6">
          <h2 className="font-semibold text-slate-900">Repay</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pay debt from your wallet. Frees up borrowing power.
          </p>
          <div className="mt-4">
            <AmountForm
              assetId={repayAssetId}
              onAssetChange={setRepayAssetId}
              amount={repayAmount}
              onAmountChange={setRepayAmount}
              submitLabel="Repay"
              disabled={!protocolReady}
              layout="stacked"
              onSubmit={async () => {
                await repay(repayAssetId, parsedRepay);
                setRepayAmount("");
              }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

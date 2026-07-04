"use client";

import { Plus, Wallet } from "lucide-react";
import { Button, PageHeader, SectionTitle } from "@/components/ui";
import {
  AssetAllocationChart,
  AssetPositionHeatmap,
  AssetsHero,
  PublicMusdcChart,
  ShieldPipelineDiagram,
} from "@/components/assets-charts";
import { EncryptedBalancePanel } from "@/components/vault-forms";
import { ASSETS } from "@/lib/assets";
import { cn } from "@/lib/utils";
import Link from "next/link";

const SECTIONS = [
  {
    title: "Wallet",
    subtitle: "Shielded balances ready to use across Noct.",
    kind: "wallet" as const,
    prefix: "wallet",
    delay: 400,
    cols: "md:grid-cols-2",
  },
  {
    title: "Lending",
    subtitle: "Encrypted liquidity supplied to the pool.",
    kind: "supplied" as const,
    prefix: "supplied",
    delay: 480,
    cols: "md:grid-cols-2",
  },
  {
    title: "Borrowing",
    subtitle: "Collateral posted and debt outstanding.",
    kind: "collateral" as const,
    prefix: "collateral",
    delay: 560,
    cols: "md:grid-cols-2 xl:grid-cols-4",
    extra: "borrowed" as const,
  },
];

export default function AssetsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Assets"
        subtitle="All encrypted balances across wallet, lending, and borrowing. Decrypt locally to view."
        actions={
          <Link href="/payments">
            <Button>
              <Plus className="h-4 w-4" />
              Shield assets
            </Button>
          </Link>
        }
      />

      <AssetsHero />

      <ShieldPipelineDiagram />

      <div className="grid gap-5 xl:grid-cols-2">
        <AssetPositionHeatmap />
        <AssetAllocationChart />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PublicMusdcChart />
        </div>
        <div className="noct-animate-in flex flex-col justify-center rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-6" style={{ animationDelay: "300ms" }}>
          <Wallet className="h-8 w-8 text-[#0052cc]" />
          <h3 className="mt-3 font-semibold text-slate-900">Two layers per asset</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>
              <strong className="text-slate-800">Public</strong> — mUSDC on Sepolia (visible on Etherscan)
            </li>
            <li>
              <strong className="text-slate-800">Encrypted</strong> — shielded balances in Noct modules
            </li>
          </ul>
          <Link href="/payments" className="mt-4 text-sm font-medium text-[#0052cc] hover:underline">
            Go to Payments →
          </Link>
        </div>
      </div>

      {SECTIONS.map((section) => (
        <div key={section.title} className="noct-animate-in" style={{ animationDelay: `${section.delay - 80}ms` }}>
          <SectionTitle title={section.title} />
          <p className="-mt-3 mb-4 text-sm text-slate-500">{section.subtitle}</p>

          {section.extra ? (
            <div className="space-y-6">
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Collateral
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  {ASSETS.map((asset, index) => (
                    <EncryptedBalancePanel
                      key={`c-${asset.id}`}
                      assetId={asset.id}
                      kind="collateral"
                      title={`${asset.symbol} collateral`}
                      compact
                      animationDelay={section.delay + index * 50}
                    />
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Borrowed
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  {ASSETS.map((asset, index) => (
                    <EncryptedBalancePanel
                      key={`b-${asset.id}`}
                      assetId={asset.id}
                      kind="borrowed"
                      title={`${asset.symbol} borrowed`}
                      compact
                      animationDelay={section.delay + 100 + index * 50}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className={cn("grid gap-4", section.cols)}>
              {ASSETS.map((asset, index) => (
                <EncryptedBalancePanel
                  key={`${section.prefix}-${asset.id}`}
                  assetId={asset.id}
                  kind={section.kind}
                  title={`${asset.symbol} ${section.prefix}`}
                  compact
                  animationDelay={section.delay + index * 60}
                />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

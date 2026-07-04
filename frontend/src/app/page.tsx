"use client";

import { Shield } from "lucide-react";
import { Badge, PageHeader, SectionTitle } from "@/components/ui";
import {
  DashboardHero,
  PositionOverviewChart,
  QuickActions,
} from "@/components/dashboard-overview";
import { EncryptedBalancePanel } from "@/components/vault-forms";
import { ASSETS } from "@/lib/assets";

const POSITION_SECTIONS = [
  {
    title: "Wallet balances",
    subtitle: "Shielded funds ready to spend, supply, or collateralize.",
    kind: "wallet" as const,
    prefix: "wallet",
    delay: 280,
  },
  {
    title: "Supplied",
    subtitle: "Liquidity earning encrypted yield in the lending pool.",
    kind: "supplied" as const,
    prefix: "supplied",
    delay: 360,
  },
  {
    title: "Collateral",
    subtitle: "Assets locked to secure your borrow positions.",
    kind: "collateral" as const,
    prefix: "collateral",
    delay: 440,
  },
  {
    title: "Borrowed",
    subtitle: "Outstanding encrypted debt accruing interest.",
    kind: "borrowed" as const,
    prefix: "borrowed",
    delay: 520,
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Decrypt your encrypted positions locally. Balances stay private on-chain until you reveal them."
        badge={
          <Badge variant="blue">
            <Shield className="h-3 w-3" />
            FHE Protection Active
          </Badge>
        }
      />

      <DashboardHero />

      <div className="grid gap-5 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <PositionOverviewChart />
        </div>
        <div className="xl:col-span-2">
          <div className="noct-animate-in" style={{ animationDelay: "160ms" }}>
            <p className="mb-3 text-sm font-semibold text-slate-900">Quick actions</p>
            <QuickActions layout="stack" />
          </div>
        </div>
      </div>

      <div className="noct-animate-in space-y-8" style={{ animationDelay: "240ms" }}>
        <SectionTitle title="Wallet balances" />
        <div className="grid gap-4 md:grid-cols-2">
          {ASSETS.map((asset, index) => (
            <EncryptedBalancePanel
              key={asset.id}
              assetId={asset.id}
              kind="wallet"
              title={`${asset.symbol} wallet`}
              compact
              animationDelay={280 + index * 60}
            />
          ))}
        </div>
      </div>

      <div className="noct-animate-in" style={{ animationDelay: "320ms" }}>
        <SectionTitle title="Lending & borrowing" />
        <p className="-mt-3 mb-4 text-sm text-slate-500">
          Positions across supply, collateral, and debt — all encrypted on-chain.
        </p>

        <div className="space-y-8">
          {POSITION_SECTIONS.slice(1).map((section) => (
            <div key={section.prefix}>
              <h3 className="text-sm font-semibold text-slate-800">{section.title}</h3>
              <p className="mt-0.5 text-xs text-slate-500">{section.subtitle}</p>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {ASSETS.map((asset, index) => (
                  <EncryptedBalancePanel
                    key={`${section.prefix}-${asset.id}`}
                    assetId={asset.id}
                    kind={section.kind}
                    title={`${asset.symbol} ${section.prefix}`}
                    compact
                    animationDelay={section.delay + index * 50}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

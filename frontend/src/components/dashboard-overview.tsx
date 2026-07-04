"use client";

import Link from "next/link";
import { ArrowLeftRight, HandCoins, Landmark, LayoutGrid, Shield, Wallet } from "lucide-react";
import { useEncryptedBalance } from "@/hooks/useNoctVault";
import { ASSETS } from "@/lib/assets";
import { bpsToApyPercent, DEFAULT_BORROW_RATE_BPS, DEFAULT_SUPPLY_RATE_BPS } from "@/lib/interest";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

type PositionBucket = "wallet" | "supplied" | "collateral" | "borrowed";

const BUCKET_META: Record<
  PositionBucket,
  { label: string; color: string; track: string; icon: typeof Wallet }
> = {
  wallet: { label: "Wallet", color: "#0052cc", track: "#ebf2ff", icon: Wallet },
  supplied: { label: "Supplied", color: "#059669", track: "#ecfdf5", icon: Landmark },
  collateral: { label: "Collateral", color: "#7c3aed", track: "#f5f3ff", icon: Shield },
  borrowed: { label: "Borrowed", color: "#dc2626", track: "#fef2f2", icon: HandCoins },
};

function useActivePositionCounts() {
  const w0 = useEncryptedBalance("wallet", 0);
  const w1 = useEncryptedBalance("wallet", 1);
  const s0 = useEncryptedBalance("supplied", 0);
  const s1 = useEncryptedBalance("supplied", 1);
  const c0 = useEncryptedBalance("collateral", 0);
  const c1 = useEncryptedBalance("collateral", 1);
  const b0 = useEncryptedBalance("borrowed", 0);
  const b1 = useEncryptedBalance("borrowed", 1);

  const count = (a: boolean, b: boolean) => Number(a) + Number(b);

  return {
    wallet: count(w0.hasBalance, w1.hasBalance),
    supplied: count(s0.hasBalance, s1.hasBalance),
    collateral: count(c0.hasBalance, c1.hasBalance),
    borrowed: count(b0.hasBalance, b1.hasBalance),
  };
}

export function DashboardHero() {
  return (
    <Card
      className="noct-animate-in relative overflow-hidden border-[#0052cc]/15 bg-gradient-to-br from-[#ebf2ff] via-white to-white p-6 md:p-8"
      style={{ animationDelay: "0ms" }}
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#0052cc]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-[#4d8dff]/10 blur-2xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0052cc]">
            Private banking overview
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 md:text-3xl">
            Your encrypted portfolio at a glance
          </h2>
          <p className="mt-2 text-sm text-slate-600 md:text-base">
            All balances are FHE-protected on Sepolia. Decrypt locally with the eye icon — nothing
            is revealed on-chain unless you choose to.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="LTV cap" value="75%" />
          <MiniStat label="USDC supply" value={`${bpsToApyPercent(DEFAULT_SUPPLY_RATE_BPS[0])}%`} />
          <MiniStat label="USDC borrow" value={`${bpsToApyPercent(DEFAULT_BORROW_RATE_BPS[0])}%`} />
          <MiniStat label="Assets" value={`${ASSETS.length}`} />
        </div>
      </div>
    </Card>
  );
}

export function PositionOverviewChart() {
  const counts = useActivePositionCounts();
  const buckets = (Object.keys(BUCKET_META) as PositionBucket[]).map((key) => ({
    key,
    ...BUCKET_META[key],
    count: counts[key],
  }));

  const total = buckets.reduce((sum, item) => sum + item.count, 0);
  const max = Math.max(...buckets.map((b) => b.count), 1);

  const size = 160;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments =
    total === 0
      ? [{ ...buckets[0], fraction: 1, dash: circumference, gap: 0, offset: 0, empty: true }]
      : buckets
          .filter((b) => b.count > 0)
          .map((bucket) => {
            const fraction = bucket.count / total;
            const dash = fraction * circumference;
            const segment = { ...bucket, fraction, dash, offset, empty: false };
            offset -= dash;
            return segment;
          });

  return (
    <Card className="noct-animate-in p-6" style={{ animationDelay: "80ms" }}>
      <div className="flex items-center gap-2">
        <LayoutGrid className="h-5 w-5 text-[#0052cc]" />
        <h2 className="text-lg font-semibold text-slate-900">Active positions</h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Encrypted balances detected across your wallet, lending, and borrowing modules.
      </p>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <div className="relative shrink-0">
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth={stroke}
            />
            {segments.map((segment, index) => (
              <circle
                key={segment.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.empty ? "#e2e8f0" : segment.color}
                strokeWidth={stroke}
                strokeDasharray={`${segment.dash} ${circumference - segment.dash}`}
                strokeDashoffset={segment.offset}
                strokeLinecap="round"
                className="noct-donut-segment"
                style={{ animationDelay: `${index * 120}ms` }}
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-slate-900">{total}</span>
            <span className="text-xs text-slate-500">active</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-4">
          {buckets.map((bucket, index) => {
            const Icon = bucket.icon;
            const width = `${(bucket.count / max) * 100}%`;
            return (
              <div key={bucket.key}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <Icon className="h-3.5 w-3.5" style={{ color: bucket.color }} />
                    {bucket.label}
                  </span>
                  <span className="text-slate-500">
                    {bucket.count} / {ASSETS.length}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full" style={{ background: bucket.track }}>
                  <div
                    className="noct-bar-grow h-full rounded-full"
                    style={{
                      width: bucket.count === 0 ? "0%" : width,
                      background: bucket.color,
                      animationDelay: `${160 + index * 100}ms`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

export function QuickActions({ layout = "grid" }: { layout?: "grid" | "stack" }) {
  const actions = [
    {
      href: "/payments",
      icon: ArrowLeftRight,
      title: "Payments",
      description: "Shield, transfer privately, unshield",
      accent: "from-[#0052cc] to-[#4d8dff]",
    },
    {
      href: "/lending",
      icon: Landmark,
      title: "Lending",
      description: "Supply to the pool and earn yield",
      accent: "from-[#059669] to-[#34d399]",
    },
    {
      href: "/borrowing",
      icon: HandCoins,
      title: "Borrowing",
      description: "Post collateral and borrow",
      accent: "from-[#7c3aed] to-[#a78bfa]",
    },
  ];

  return (
    <div className={cn("gap-4", layout === "stack" ? "flex flex-col" : "grid md:grid-cols-3")}>
      {actions.map((action, index) => {
        const Icon = action.icon;
        return (
          <Link key={action.href} href={action.href} className="group block">
            <Card
              className="noct-animate-in noct-card-hover h-full p-5 transition"
              style={{ animationDelay: `${120 + index * 80}ms` }}
            >
              <div
                className={cn(
                  "mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm",
                  action.accent,
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-slate-900 group-hover:text-[#0052cc]">
                {action.title}
              </h3>
              <p className="mt-1 text-sm text-slate-500">{action.description}</p>
              <p className="mt-3 text-xs font-medium text-[#0052cc] opacity-0 transition group-hover:opacity-100">
                Open →
              </p>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-center backdrop-blur-sm">
      <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}

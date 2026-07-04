"use client";

import { Fragment } from "react";
import Link from "next/link";
import { Coins, Droplets, Lock, Shield, Wallet } from "lucide-react";
import { useEncryptedBalance, useMusdcBalance } from "@/hooks/useNoctVault";
import { ASSETS, formatAmount } from "@/lib/assets";
import { MUSDC_FAUCET_AMOUNT } from "@/lib/contracts";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

type PositionKind = "wallet" | "supplied" | "collateral" | "borrowed";

const KINDS: PositionKind[] = ["wallet", "supplied", "collateral", "borrowed"];

const KIND_LABELS: Record<PositionKind, string> = {
  wallet: "Wallet",
  supplied: "Supplied",
  collateral: "Collateral",
  borrowed: "Borrowed",
};

const KIND_COLORS: Record<PositionKind, string> = {
  wallet: "#0052cc",
  supplied: "#059669",
  collateral: "#7c3aed",
  borrowed: "#dc2626",
};

function useAssetPositionMatrix() {
  const positions = {
    wallet: [useEncryptedBalance("wallet", 0), useEncryptedBalance("wallet", 1)],
    supplied: [useEncryptedBalance("supplied", 0), useEncryptedBalance("supplied", 1)],
    collateral: [useEncryptedBalance("collateral", 0), useEncryptedBalance("collateral", 1)],
    borrowed: [useEncryptedBalance("borrowed", 0), useEncryptedBalance("borrowed", 1)],
  };

  const matrix = ASSETS.map((asset) =>
    KINDS.reduce(
      (row, kind) => {
        row[kind] = positions[kind][asset.id].hasBalance;
        return row;
      },
      {} as Record<PositionKind, boolean>,
    ),
  );

  const activePerAsset = matrix.map((row) => KINDS.filter((k) => row[k]).length);
  const totalActive = activePerAsset.reduce((a, b) => a + b, 0);

  return { matrix, activePerAsset, totalActive };
}

export function AssetsHero() {
  const { totalActive } = useAssetPositionMatrix();

  return (
    <Card
      className="noct-animate-in relative overflow-hidden border-[#0052cc]/15 bg-gradient-to-br from-white via-[#ebf2ff]/40 to-[#f5f3ff]/30 p-6 md:p-8"
      style={{ animationDelay: "0ms" }}
    >
      <div className="pointer-events-none absolute -left-10 top-0 h-40 w-40 rounded-full bg-[#7c3aed]/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 bottom-0 h-36 w-36 rounded-full bg-[#0052cc]/10 blur-3xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0052cc]">
            Asset center
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 md:text-3xl">
            Public & encrypted balances
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Track mUSDC and ETH across your wallet, lending supply, collateral, and debt — all
            encrypted on-chain until you decrypt locally.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="noct-animate-in rounded-xl border border-white/80 bg-white/80 px-4 py-3 text-center backdrop-blur-sm" style={{ animationDelay: "100ms" }}>
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Tracked assets</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{ASSETS.length}</p>
          </div>
          <div className="noct-animate-in rounded-xl border border-[#0052cc]/20 bg-[#ebf2ff]/60 px-4 py-3 text-center" style={{ animationDelay: "180ms" }}>
            <p className="text-[10px] uppercase tracking-wide text-[#0052cc]">Active positions</p>
            <p className="mt-1 text-2xl font-bold text-[#0052cc]">{totalActive}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function AssetPositionHeatmap() {
  const { matrix } = useAssetPositionMatrix();

  return (
    <Card className="noct-animate-in p-6" style={{ animationDelay: "80ms" }}>
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-[#0052cc]" />
        <h2 className="text-lg font-semibold text-slate-900">Position heatmap</h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Lit cells mean an encrypted balance exists in that module (amount hidden until decrypt).
      </p>

      <div className="mt-5 overflow-x-auto">
        <div className="min-w-[320px]">
          <div className="grid grid-cols-[4.5rem_repeat(4,1fr)] gap-2">
            <div />
            {KINDS.map((kind) => (
              <p key={kind} className="text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {KIND_LABELS[kind]}
              </p>
            ))}

            {ASSETS.map((asset, rowIndex) => (
              <Fragment key={asset.id}>
                <p className="flex items-center text-sm font-semibold text-slate-700">{asset.symbol}</p>
                {KINDS.map((kind, colIndex) => {
                  const active = matrix[rowIndex][kind];
                  return (
                    <div
                      key={`${asset.id}-${kind}`}
                      className={cn(
                        "noct-heatmap-cell flex aspect-square items-center justify-center rounded-lg border transition",
                        active
                          ? "border-transparent text-white shadow-sm"
                          : "border-slate-100 bg-slate-50 text-slate-300",
                      )}
                      style={{
                        background: active ? KIND_COLORS[kind] : undefined,
                        animationDelay: `${120 + rowIndex * 80 + colIndex * 40}ms`,
                      }}
                      title={active ? `${asset.symbol} ${KIND_LABELS[kind]}: active` : "Empty"}
                    >
                      {active ? <Lock className="h-3.5 w-3.5" /> : "—"}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function AssetAllocationChart() {
  const { matrix, activePerAsset } = useAssetPositionMatrix();
  const maxSlots = KINDS.length;

  return (
    <Card className="noct-animate-in p-6" style={{ animationDelay: "160ms" }}>
      <div className="flex items-center gap-2">
        <Coins className="h-5 w-5 text-[#0052cc]" />
        <h2 className="text-lg font-semibold text-slate-900">Allocation by asset</h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Share of position types filled per asset (encrypted slots in use).
      </p>

      <div className="mt-6 space-y-6">
        {ASSETS.map((asset, index) => {
          const filled = activePerAsset[index];
          const pct = Math.round((filled / maxSlots) * 100);
          return (
            <div key={asset.id}>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-800">{asset.symbol}</span>
                <span className="text-slate-500">
                  {filled}/{maxSlots} modules · {pct}%
                </span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
                {KINDS.map((kind, kindIndex) => {
                  const active = matrix[index][kind];
                  if (!active) return null;
                  return (
                    <div
                      key={kind}
                      className="noct-bar-grow h-full first:rounded-l-full last:rounded-r-full"
                      style={{
                        width: `${100 / maxSlots}%`,
                        background: KIND_COLORS[kind],
                        animationDelay: `${200 + index * 100 + kindIndex * 60}ms`,
                      }}
                      title={KIND_LABELS[kind]}
                    />
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {KINDS.map((kind) => (
                  <span
                    key={kind}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                      matrix[index][kind]
                        ? "text-white"
                        : "bg-slate-100 text-slate-400",
                    )}
                    style={{
                      background: matrix[index][kind] ? KIND_COLORS[kind] : undefined,
                    }}
                  >
                    {KIND_LABELS[kind]}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function PublicMusdcChart() {
  const { balance } = useMusdcBalance();
  const formatted = formatAmount(balance, 6);
  const numeric = Number(formatted.replace(/,/g, "") || 0);
  const target = Number(formatAmount(MUSDC_FAUCET_AMOUNT, 6));
  const pct = Math.min(100, target > 0 ? (numeric / target) * 100 : 0);

  const bars = [0.25, 0.5, 0.75, 1].map((tick) => ({
    label: `${Math.round(tick * 10000).toLocaleString()}`,
    height: `${tick * 100}%`,
    filled: pct >= tick * 100,
  }));

  return (
    <Card className="noct-animate-in p-6" style={{ animationDelay: "240ms" }}>
      <div className="flex items-center gap-2">
        <Droplets className="h-5 w-5 text-[#0052cc]" />
        <h2 className="text-lg font-semibold text-slate-900">Public mUSDC</h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Unshielded test tokens on Sepolia — shield these to use Noct privately.
      </p>

      <p className="mt-4 text-2xl font-bold text-slate-900">
        {formatted} <span className="text-base font-medium text-slate-500">mUSDC</span>
      </p>

      <div className="mt-5 flex items-end gap-2 h-28">
        {bars.map((bar, index) => (
          <div key={bar.label} className="flex flex-1 flex-col items-center gap-1">
            <div className="relative flex w-full flex-1 items-end rounded-t-md bg-slate-100">
              <div
                className={cn(
                  "noct-bar-grow w-full rounded-t-md bg-gradient-to-t from-[#0052cc] to-[#4d8dff]",
                  !bar.filled && "opacity-20",
                )}
                style={{
                  height: bar.height,
                  animationDelay: `${280 + index * 80}ms`,
                }}
              />
            </div>
            <span className="text-[9px] text-slate-400">{bar.label}</span>
          </div>
        ))}
      </div>

      <Link
        href="/payments"
        className="mt-4 inline-flex text-sm font-medium text-[#0052cc] hover:underline"
      >
        Shield on Payments →
      </Link>
    </Card>
  );
}

export function ShieldPipelineDiagram() {
  const steps = [
    { label: "Faucet", icon: Droplets, highlight: false },
    { label: "Public mUSDC", icon: Coins, highlight: false },
    { label: "Shield", icon: Shield, highlight: true },
    { label: "Encrypted", icon: Lock, highlight: false },
  ];

  return (
    <Card className="noct-animate-in overflow-hidden p-6" style={{ animationDelay: "120ms" }}>
      <h2 className="text-lg font-semibold text-slate-900">On-ramp to privacy</h2>
      <p className="mt-1 text-sm text-slate-500">How test assets become FHE-protected balances.</p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-y-4">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <div key={step.label} className="flex items-center">
              <div
                className={cn(
                  "noct-flow-node flex min-w-[5rem] flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-center",
                  step.highlight
                    ? "border-[#0052cc]/40 bg-[#ebf2ff] text-[#0052cc] shadow-sm"
                    : "border-slate-200 bg-white text-slate-700",
                )}
                style={{ animationDelay: `${index * 120}ms` }}
              >
                <Icon className="h-4 w-4" />
                <span className="text-xs font-medium">{step.label}</span>
              </div>
              {index < steps.length - 1 ? (
                <PipelineConnector index={index} />
              ) : null}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function PipelineConnector({ index }: { index: number }) {
  const gradId = `asset-pipe-${index}`;

  return (
    <div className="relative mx-2 flex w-10 items-center md:w-14 lg:w-16" aria-hidden>
      <svg width="100%" height="20" viewBox="0 0 56 20" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="10" x2="56" y2="10">
            <stop stopColor="#e2e8f0" />
            <stop offset="0.5" stopColor="#0052cc" />
            <stop offset="1" stopColor="#4d8dff" />
          </linearGradient>
        </defs>
        <path d="M 2 10 H 44" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M 2 10 H 44"
          stroke={`url(#${gradId})`}
          strokeWidth="2"
          strokeLinecap="round"
          className="noct-flow-path"
          style={{ animationDelay: `${index * 200}ms` }}
        />
        <path
          d="M 44 10 H 52 M 48 6 L 52 10 L 48 14"
          stroke="#0052cc"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="noct-flow-particle absolute top-1/2 left-1 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[#0052cc]"
        style={{ animationDelay: `${index * 200}ms` }}
      />
    </div>
  );
}

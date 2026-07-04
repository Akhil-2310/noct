"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  EyeOff,
  Lock,
  RefreshCw,
  Send,
  Shield,
  Unlock,
  Wallet,
} from "lucide-react";
import { ASSETS, type AssetId } from "@/lib/assets";
import type { PrivateTransfer } from "@/lib/transfers";
import { Badge, Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";

const FLOW_STEPS = [
  { label: "Public wallet", icon: Wallet, highlight: false },
  { label: "Shield", icon: Shield, highlight: true },
  { label: "Encrypted wallet", icon: Lock, highlight: false },
  { label: "Transfer / Unshield", icon: Send, highlight: false },
] as const;

export function PaymentsFlowDiagram() {
  return (
    <Card className="noct-animate-in overflow-hidden border-[#0052cc]/15 bg-gradient-to-br from-white via-[#ebf2ff]/30 to-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Privacy payment flow</h2>
          <p className="mt-1 max-w-xl text-sm text-slate-500">
            Move public testnet assets into encrypted balances, pay privately, then unshield when you
            need public tokens again.
          </p>
        </div>
        <Badge variant="blue">
          <EyeOff className="h-3 w-3" />
          Amounts hidden on-chain
        </Badge>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-y-4 md:gap-y-0">
        {FLOW_STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <div key={step.label} className="flex items-center">
              <div
                className={cn(
                  "noct-flow-node relative flex min-w-[7rem] flex-col items-center gap-2 rounded-2xl border px-4 py-4 text-center transition",
                  step.highlight
                    ? "border-[#0052cc]/40 bg-[#ebf2ff] text-[#0052cc] shadow-sm"
                    : "border-slate-200/80 bg-white/80 text-slate-700 backdrop-blur-sm",
                )}
                style={{ animationDelay: `${index * 120}ms` }}
              >
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    step.highlight ? "bg-white/80 text-[#0052cc]" : "bg-slate-100 text-slate-600",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold leading-tight">{step.label}</span>
                {step.highlight ? (
                  <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                    <span className="noct-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#0052cc]/40" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#0052cc]" />
                  </span>
                ) : null}
              </div>
              {index < FLOW_STEPS.length - 1 ? (
                <>
                  <FlowArrow index={index} className="hidden md:flex" />
                  <FlowArrow index={index} vertical className="flex md:hidden" />
                </>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <PrivacyPill
          icon={Shield}
          title="Shield in"
          detail="Public → encrypted (amount visible once)"
        />
        <PrivacyPill
          icon={Lock}
          title="Pay privately"
          detail="Recipient & asset only on-chain"
        />
        <PrivacyPill
          icon={Unlock}
          title="Unshield out"
          detail="Decrypt claim to public wallet"
        />
      </div>
    </Card>
  );
}

function PrivacyPill({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof Shield;
  title: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white/70 px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ebf2ff] text-[#0052cc]">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">{detail}</p>
    </div>
  );
}

function FlowArrow({
  index,
  vertical,
  className,
}: {
  index: number;
  vertical?: boolean;
  className?: string;
}) {
  const gradId = `noct-pay-flow-${index}-${vertical ? "v" : "h"}`;

  if (vertical) {
    return (
      <div className={cn("relative mx-auto flex h-10 w-6 items-center justify-center", className)} aria-hidden>
        <svg width="24" height="40" viewBox="0 0 24 40" fill="none">
          <defs>
            <linearGradient id={gradId} x1="12" y1="0" x2="12" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#e2e8f0" />
              <stop offset="0.5" stopColor="#0052cc" />
              <stop offset="1" stopColor="#4d8dff" />
            </linearGradient>
          </defs>
          <path d="M 12 4 V 28" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M 12 4 V 28"
            stroke={`url(#${gradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            className="noct-flow-path"
            style={{ animationDelay: `${index * 200}ms` }}
          />
          <path
            d="M 12 28 L 8 22 M 12 28 L 16 22"
            stroke="#0052cc"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className="noct-flow-particle-v absolute top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#4d8dff]"
          style={{ animationDelay: `${index * 200}ms` }}
        />
      </div>
    );
  }

  return (
    <div className={cn("relative mx-2 flex w-[3.5rem] items-center lg:mx-3 lg:w-[4.5rem]", className)} aria-hidden>
      <svg width="100%" height="24" viewBox="0 0 72 24" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="12" x2="72" y2="12" gradientUnits="userSpaceOnUse">
            <stop stopColor="#e2e8f0" />
            <stop offset="0.5" stopColor="#0052cc" />
            <stop offset="1" stopColor="#4d8dff" />
          </linearGradient>
        </defs>
        <path d="M 2 12 H 58" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M 2 12 H 58"
          stroke={`url(#${gradId})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          className="noct-flow-path"
          style={{ animationDelay: `${index * 200}ms` }}
        />
        <path
          d="M 58 12 H 68 M 64 7 L 68 12 L 64 17"
          stroke="#0052cc"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="noct-flow-particle absolute top-1/2 left-2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#0052cc]"
        style={{ animationDelay: `${index * 200}ms` }}
      />
    </div>
  );
}

export function PaymentsStatsRow({
  transferCount,
  sentCount,
  receivedCount,
}: {
  transferCount: number;
  sentCount: number;
  receivedCount: number;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard label="Private transfers" value={String(transferCount)} highlight />
      <StatCard label="Sent" value={String(sentCount)} />
      <StatCard label="Received" value={String(receivedCount)} />
    </div>
  );
}

function StatCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <Card
      className={cn(
        "noct-animate-in noct-card-hover p-4",
        highlight && "border-[#0052cc]/20 bg-[#ebf2ff]/25",
      )}
      style={{ animationDelay: "60ms" }}
    >
      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", highlight ? "text-[#0052cc]" : "text-slate-900")}>
        {value}
      </p>
    </Card>
  );
}

export function TransferHistoryPanel({
  transfers,
  loading,
  refreshing,
  onRefresh,
}: {
  transfers: PrivateTransfer[];
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const sent = transfers.filter((t) => t.direction === "sent").length;
  const received = transfers.filter((t) => t.direction === "received").length;

  return (
    <Card className="noct-animate-in overflow-hidden p-0" style={{ animationDelay: "200ms" }}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Private transfer history</h2>
          <p className="mt-1 text-sm text-slate-500">
            On-chain activity only — amounts stay encrypted.
          </p>
        </div>
        <Button variant="outline" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      <div className="px-6 py-4">
        <PaymentsStatsRow transferCount={transfers.length} sentCount={sent} receivedCount={received} />
      </div>

      <div className="border-t border-slate-100 px-6 py-5">
        {loading || refreshing ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : transfers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ebf2ff] text-[#0052cc]">
              <Send className="h-5 w-5" />
            </span>
            <p className="mt-4 font-medium text-slate-900">No private transfers yet</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Shield funds first, then send to another Noct wallet. Only sender, recipient, and asset
              appear on Etherscan.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {transfers.map((transfer, index) => (
              <TransferRow key={`${transfer.transactionHash}-${transfer.direction}`} transfer={transfer} index={index} />
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function TransferRow({ transfer, index }: { transfer: PrivateTransfer; index: number }) {
  const asset = ASSETS.find((item) => item.id === transfer.asset)!;
  const counterparty = transfer.direction === "sent" ? transfer.to : transfer.from;
  const sent = transfer.direction === "sent";

  return (
    <div
      className="noct-animate-in group flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 bg-white px-4 py-4 transition hover:border-[#0052cc]/20 hover:shadow-sm"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <div className="flex min-w-0 items-center gap-4">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            sent ? "bg-[#fef2f2] text-[#dc2626]" : "bg-[#ecfdf5] text-[#059669]",
          )}
        >
          {sent ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">{sent ? "Sent" : "Received"}</p>
            <Badge variant={sent ? "red" : "green"}>{asset.symbol}</Badge>
            <Badge variant="gray">Amount encrypted</Badge>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-slate-500">
            {sent ? "To" : "From"} {truncateHash(counterparty)}
          </p>
        </div>
      </div>
      <a
        href={`https://sepolia.etherscan.io/tx/${transfer.transactionHash}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#0052cc] transition hover:border-[#0052cc]/30 hover:bg-[#ebf2ff]"
      >
        View tx
        <ArrowRight className="h-3 w-3" />
      </a>
    </div>
  );
}

export function ActionCardHeader({
  icon: Icon,
  title,
  description,
  accent = "blue",
}: {
  icon: typeof Shield;
  title: string;
  description: string;
  accent?: "blue" | "violet" | "slate" | "amber";
}) {
  const styles = {
    blue: "bg-[#ebf2ff] text-[#0052cc]",
    violet: "bg-violet-100 text-violet-700",
    slate: "bg-slate-100 text-slate-600",
    amber: "bg-amber-50 text-amber-700",
  }[accent];

  return (
    <div className="flex items-start gap-3">
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", styles)}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">{description}</p>
      </div>
    </div>
  );
}

export function AssetBadge({ assetId }: { assetId: AssetId }) {
  const asset = ASSETS.find((item) => item.id === assetId)!;
  return (
    <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800">
      {asset.symbol}
    </span>
  );
}

function truncateHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

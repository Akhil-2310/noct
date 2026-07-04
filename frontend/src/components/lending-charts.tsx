"use client";

import { useMemo, useState } from "react";
import { TrendingUp, Waves } from "lucide-react";
import { ASSETS, type AssetId } from "@/lib/assets";
import { bpsToApyPercent, DEFAULT_SUPPLY_RATE_BPS } from "@/lib/interest";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

const MAX_APY_SCALE = 6;

function projectMonthlyBalance(principal: number, rateBps: number, months: number) {
  return Array.from({ length: months + 1 }, (_, month) =>
    principal * (1 + (rateBps / 10000) * (month / 12)),
  );
}

export function ApyComparisonChart() {
  return (
    <Card className="noct-animate-in p-6" style={{ animationDelay: "80ms" }}>
      <div className="flex items-center gap-2">
        <TrendingUp className="h-5 w-5 text-[#0052cc]" />
        <h2 className="text-lg font-semibold text-slate-900">Supply rates</h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">Encrypted yield paid to liquidity providers.</p>

      <div className="mt-6 space-y-5">
        {ASSETS.map((asset, index) => {
          const bps = DEFAULT_SUPPLY_RATE_BPS[asset.id];
          const width = `${(bps / MAX_APY_SCALE / 100) * 100}%`;
          return (
            <div key={asset.id}>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">{asset.symbol}</span>
                <span className="font-semibold text-[#0052cc]">{bpsToApyPercent(bps)}% APY</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="noct-bar-grow h-full rounded-full bg-gradient-to-r from-[#0052cc] to-[#4d8dff]"
                  style={{
                    width,
                    animationDelay: `${120 + index * 120}ms`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex justify-between text-[10px] uppercase tracking-wide text-slate-400">
        <span>0%</span>
        <span>{MAX_APY_SCALE}% scale</span>
      </div>
    </Card>
  );
}

export function YieldProjectionChart() {
  const [assetId, setAssetId] = useState<AssetId>(0);
  const asset = ASSETS.find((a) => a.id === assetId)!;
  const rateBps = DEFAULT_SUPPLY_RATE_BPS[assetId];
  const principal = 1000;

  const points = useMemo(
    () => projectMonthlyBalance(principal, rateBps, 12),
    [rateBps],
  );
  const maxY = points[points.length - 1] ?? principal;
  const minY = principal * 0.998;

  const width = 360;
  const height = 140;
  const pad = { top: 12, right: 12, bottom: 28, left: 36 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const coords = points.map((value, index) => {
    const x = pad.left + (index / 12) * innerW;
    const y = pad.top + innerH - ((value - minY) / (maxY - minY)) * innerH;
    return { x, y, value };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${pad.top + innerH} L ${coords[0].x} ${pad.top + innerH} Z`;

  const projected = points[12] ?? principal;
  const earnings = projected - principal;

  return (
    <Card className="noct-animate-in p-6" style={{ animationDelay: "160ms" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Waves className="h-5 w-5 text-[#0052cc]" />
            <h2 className="text-lg font-semibold text-slate-900">Yield projection</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Estimated growth on {principal.toLocaleString()} {asset.symbol} over 12 months.
          </p>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {ASSETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAssetId(item.id)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition",
                assetId === item.id
                  ? "bg-white text-[#0052cc] shadow-sm"
                  : "text-slate-500 hover:text-slate-700",
              )}
            >
              {item.symbol}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Principal" value={`$${principal.toLocaleString()}`} />
        <Stat label="Projected" value={`$${projected.toFixed(2)}`} highlight />
        <Stat label="Est. earnings" value={`+$${earnings.toFixed(2)}`} className="col-span-2 sm:col-span-1" />
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 w-full" aria-hidden>
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = pad.top + innerH * (1 - tick);
          return (
            <line
              key={tick}
              x1={pad.left}
              x2={width - pad.right}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="4 4"
            />
          );
        })}
        <path d={areaPath} className="noct-chart-area fill-[#0052cc]/10" />
        <path
          d={linePath}
          fill="none"
          stroke="#0052cc"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="noct-chart-line"
        />
        {coords.map((point, index) =>
          index % 3 === 0 || index === 12 ? (
            <circle
              key={index}
              cx={point.x}
              cy={point.y}
              r="3.5"
              fill="#0052cc"
              className="noct-chart-dot"
              style={{ animationDelay: `${index * 40}ms` }}
            />
          ) : null,
        )}
        {["Jan", "Apr", "Jul", "Oct", "Dec"].map((label, index) => (
          <text
            key={label}
            x={pad.left + (index / 4) * innerW}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-400 text-[9px]"
          >
            {label}
          </text>
        ))}
      </svg>
    </Card>
  );
}

export function PoolFlowDiagram() {
  const steps = ["Wallet", "Supply", "Pool", "Borrowers"];

  return (
    <Card className="noct-animate-in overflow-hidden p-6" style={{ animationDelay: "0ms" }}>
      <h2 className="text-lg font-semibold text-slate-900">Liquidity flow</h2>
      <p className="mt-1 text-sm text-slate-500">How your shielded funds move through Noct.</p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-y-4 md:gap-y-0">
        {steps.map((step, index) => (
          <div key={step} className="flex items-center">
            <div
              className={cn(
                "noct-flow-node relative min-w-[5.5rem] rounded-xl border px-5 py-3 text-center text-sm font-medium transition",
                index === 1
                  ? "border-[#0052cc]/40 bg-[#ebf2ff] text-[#0052cc] shadow-sm"
                  : "border-slate-200 bg-white text-slate-700",
              )}
              style={{ animationDelay: `${index * 150}ms` }}
            >
              {step}
              {index === 1 ? (
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="noct-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#0052cc]/40" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#0052cc]" />
                </span>
              ) : null}
            </div>
            {index < steps.length - 1 ? (
              <>
                <FlowConnector index={index} className="hidden md:flex" />
                <FlowConnector index={index} vertical className="flex md:hidden" />
              </>
            ) : null}
          </div>
        ))}
      </div>
    </Card>
  );
}

function FlowConnector({
  index,
  vertical,
  className,
}: {
  index: number;
  vertical?: boolean;
  className?: string;
}) {
  const gradId = `noct-flow-grad-${index}-${vertical ? "v" : "h"}`;

  if (vertical) {
    return (
      <div className={cn("relative mx-auto flex h-10 w-6 items-center justify-center", className)} aria-hidden>
        <svg width="24" height="40" viewBox="0 0 24 40" fill="none" className="overflow-visible">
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
            style={{ animationDelay: `${index * 220}ms` }}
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
          className="noct-flow-particle-v absolute top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#4d8dff] shadow-[0_0_6px_rgba(0,82,204,0.6)]"
          style={{ animationDelay: `${index * 220}ms` }}
        />
      </div>
    );
  }

  return (
    <div
      className={cn("relative mx-2 flex w-[4.5rem] items-center lg:mx-4 lg:w-[5.5rem]", className)}
      aria-hidden
    >
      <svg width="100%" height="24" viewBox="0 0 88 24" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="12" x2="88" y2="12" gradientUnits="userSpaceOnUse">
            <stop stopColor="#e2e8f0" />
            <stop offset="0.45" stopColor="#0052cc" />
            <stop offset="1" stopColor="#4d8dff" />
          </linearGradient>
        </defs>
        <path d="M 2 12 H 72" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M 2 12 H 72"
          stroke={`url(#${gradId})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          className="noct-flow-path"
          style={{ animationDelay: `${index * 220}ms` }}
        />
        <path
          d="M 72 12 H 84 M 78 7 L 84 12 L 78 17"
          stroke="#0052cc"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="noct-flow-particle absolute top-1/2 left-2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#0052cc] shadow-[0_0_8px_rgba(0,82,204,0.55)]"
        style={{ animationDelay: `${index * 220}ms` }}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  highlight,
  className,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-slate-100 bg-slate-50 px-3 py-2", className)}>
      <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className={cn("mt-0.5 text-sm font-semibold", highlight ? "text-[#0052cc]" : "text-slate-900")}>
        {value}
      </p>
    </div>
  );
}

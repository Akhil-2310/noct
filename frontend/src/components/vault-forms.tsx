"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { ASSETS, formatAmount, parseAmount, type AssetId } from "@/lib/assets";
import { useEncryptedBalance } from "@/hooks/useNoctVault";
import { Badge, Button, Field, Input, Select } from "@/components/ui";
import { usePrivacyMode } from "@/components/privacy-context";
import { cn } from "@/lib/utils";

type BalanceKind = "wallet" | "supplied" | "collateral" | "borrowed";

export function EncryptedBalancePanel({
  assetId,
  kind,
  title,
  compact,
  className,
  animationDelay,
}: {
  assetId: AssetId;
  kind: BalanceKind;
  title: string;
  compact?: boolean;
  className?: string;
  animationDelay?: number;
}) {
  const asset = ASSETS.find((item) => item.id === assetId)!;
  const { handle, decrypt, hasBalance } = useEncryptedBalance(kind, assetId);
  const [amount, setAmount] = useState<bigint | null>(null);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { privacyMode } = usePrivacyMode();

  useEffect(() => {
    setAmount(null);
    setVisible(false);
    setError(null);
  }, [handle]);

  useEffect(() => {
    if (privacyMode) setVisible(false);
  }, [privacyMode]);

  async function onToggleVisibility() {
    if (visible) {
      setVisible(false);
      return;
    }

    if (amount !== null) {
      setVisible(true);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const value = await decrypt();
      setAmount(value ?? 0n);
      setVisible(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Decrypt failed";
      setError(
        message.includes("permit_denied")
          ? "CoFHE permit rejected. Reconnect your wallet on Sepolia and approve the permit signature, then try again."
          : message,
      );
      setVisible(false);
    } finally {
      setLoading(false);
    }
  }

  const displayValue =
    !visible || amount === null
      ? hasBalance
        ? "Encrypted on-chain"
        : "No encrypted balance yet"
      : `${formatAmount(amount, asset.decimals)} ${asset.symbol}`;

  return (
    <div
      className={cn(
        "noct-card noct-card-hover p-5",
        animationDelay !== undefined && "noct-animate-in",
        className,
      )}
      style={animationDelay !== undefined ? { animationDelay: `${animationDelay}ms` } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-1 font-medium text-slate-900">{asset.symbol}</p>
        </div>
        <Badge>FHE Protected</Badge>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p
          className={cn(
            compact ? "text-xl font-semibold" : "text-2xl font-semibold",
            "min-w-0 flex-1 text-slate-900",
          )}
        >
          {displayValue}
        </p>
        <button
          type="button"
          onClick={onToggleVisibility}
          disabled={!handle || !hasBalance || loading}
          aria-label={visible ? "Hide decrypted balance" : "Decrypt and show balance"}
          title={
            !hasBalance
              ? "Shield or deposit first"
              : visible
                ? "Hide balance"
                : "Decrypt locally"
          }
          className={cn(
            "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition",
            visible
              ? "border-[#0052cc] bg-[#ebf2ff] text-[#0052cc]"
              : "border-slate-200 bg-white text-slate-500 hover:border-[#0052cc]/40 hover:text-[#0052cc]",
            (!hasBalance || loading) && "cursor-not-allowed opacity-50",
          )}
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export function AmountForm({
  assetId,
  onAssetChange,
  amount,
  onAmountChange,
  onSubmit,
  submitLabel,
  disabled,
  layout = "horizontal",
  fixedAsset,
}: {
  assetId: AssetId;
  onAssetChange: (asset: AssetId) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  onSubmit: () => Promise<void>;
  submitLabel: string;
  disabled?: boolean;
  layout?: "horizontal" | "stacked";
  /** Hide asset picker when the form only supports one asset (e.g. shield mUSDC). */
  fixedAsset?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const asset = ASSETS.find((item) => item.id === assetId)!;

  return (
    <form
      className={cn(
        "grid gap-4",
        layout === "horizontal" ? "md:grid-cols-[1fr_1fr_auto]" : "",
        fixedAsset ? "grid-cols-1" : "",
      )}
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await onSubmit();
        } finally {
          setPending(false);
        }
      }}
    >
      {fixedAsset ? (
        <Field label="Asset">
          <div className="flex h-[42px] items-center rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-800">
            {asset.symbol}
          </div>
        </Field>
      ) : (
        <Field label="Asset">
          <Select
            value={assetId}
            onChange={(event) => onAssetChange(Number(event.target.value) as AssetId)}
          >
            {ASSETS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.symbol}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label="Amount">
        <Input
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          placeholder="0.00"
        />
      </Field>

      <Button type="submit" disabled={disabled || pending} className={layout === "horizontal" ? "self-end" : ""}>
        {pending ? "Submitting..." : submitLabel}
      </Button>
    </form>
  );
}

export function useParsedAmount(amount: string, assetId: AssetId) {
  const asset = ASSETS.find((item) => item.id === assetId)!;
  return parseAmount(amount, asset.decimals);
}

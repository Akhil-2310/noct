"use client";

import { useState } from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  Droplets,
  Info,
  Lock,
  Shield,
  Unlock,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  SectionTitle,
  Select,
} from "@/components/ui";
import {
  ActionCardHeader,
  PaymentsFlowDiagram,
  TransferHistoryPanel,
} from "@/components/payments-charts";
import { AmountForm, EncryptedBalancePanel, useParsedAmount } from "@/components/vault-forms";
import { MusdcFaucetPanel } from "@/components/musdc-faucet";
import {
  useNoctProtocol,
  usePrivateTransfers,
  type PendingUnshieldClaim,
} from "@/hooks/useNoctVault";
import { ASSETS, type AssetId } from "@/lib/assets";
import { cn } from "@/lib/utils";

function truncateHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

export default function PaymentsPage() {
  const {
    protocolReady,
    shieldToken,
    shieldEth,
    requestUnshield,
    completeUnshield,
    unshieldAndClaim,
    transferPrivate,
  } = useNoctProtocol();

  const [shieldUsdcAmount, setShieldUsdcAmount] = useState("");
  const [shieldEthAmount, setShieldEthAmount] = useState("");
  const [transferAssetId, setTransferAssetId] = useState<AssetId>(0);
  const [transferAmount, setTransferAmount] = useState("");
  const [recipient, setRecipient] = useState("");
  const [unshieldAssetId, setUnshieldAssetId] = useState<AssetId>(0);
  const [unshieldAmount, setUnshieldAmount] = useState("");
  const [pendingClaims, setPendingClaims] = useState<PendingUnshieldClaim[]>([]);
  const [manualClaimHash, setManualClaimHash] = useState("");
  const [manualClaimAsset, setManualClaimAsset] = useState<AssetId>(0);
  const [claimStatus, setClaimStatus] = useState<string | null>(null);
  const [claimingHash, setClaimingHash] = useState<string | null>(null);

  const parsedShieldUsdc = useParsedAmount(shieldUsdcAmount, 0);
  const parsedShieldEth = useParsedAmount(shieldEthAmount, 1);
  const parsedTransferAmount = useParsedAmount(transferAmount, transferAssetId);
  const parsedUnshieldAmount = useParsedAmount(unshieldAmount, unshieldAssetId);
  const {
    data: transfers = [],
    isLoading: transfersLoading,
    isFetching: transfersFetching,
    refetch: refetchTransfers,
  } = usePrivateTransfers();

  function addPendingClaim(claim: PendingUnshieldClaim) {
    setPendingClaims((current) => {
      if (current.some((item) => item.claimHash === claim.claimHash)) return current;
      return [claim, ...current];
    });
  }

  function removePendingClaim(claimHash: string) {
    setPendingClaims((current) => current.filter((item) => item.claimHash !== claimHash));
  }

  async function onCompleteClaim(claim: PendingUnshieldClaim) {
    setClaimingHash(claim.claimHash);
    setClaimStatus(null);
    try {
      await completeUnshield(claim.asset, claim.claimHash);
      removePendingClaim(claim.claimHash);
      setClaimStatus(`Unshield complete for ${ASSETS.find((a) => a.id === claim.asset)?.symbol}.`);
    } catch (error) {
      setClaimStatus(error instanceof Error ? error.message : "Claim failed.");
    } finally {
      setClaimingHash(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        subtitle="Shield public testnet assets into encrypted balances, transfer privately between wallets, and unshield back when you need public tokens."
        badge={
          <Badge variant="blue">
            <Lock className="h-3 w-3" />
            FHE protected
          </Badge>
        }
      />

      <PaymentsFlowDiagram />

      <div className="noct-animate-in" style={{ animationDelay: "80ms" }}>
        <MusdcFaucetPanel />
      </div>

      <div className="noct-animate-in" style={{ animationDelay: "120ms" }}>
        <SectionTitle title="Encrypted wallets" />
        <div className="grid gap-4 md:grid-cols-2">
          {ASSETS.map((asset, index) => (
            <EncryptedBalancePanel
              key={asset.id}
              assetId={asset.id}
              kind="wallet"
              title={`${asset.symbol} wallet`}
              compact
              animationDelay={160 + index * 80}
            />
          ))}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="noct-animate-in noct-card-hover p-6 xl:col-span-1" style={{ animationDelay: "240ms" }}>
          <ActionCardHeader
            icon={Shield}
            title="Shield assets"
            description="Convert public mUSDC or ETH into encrypted Noct wallet balances."
            accent="blue"
          />
          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-[#0052cc]/15 bg-[#ebf2ff]/20 p-4">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#0052cc] shadow-sm">
                  <Droplets className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">mUSDC</p>
                  <p className="text-xs text-slate-500">6 decimals · public on shield</p>
                </div>
              </div>
              <AmountForm
                assetId={0}
                fixedAsset
                onAssetChange={() => {}}
                amount={shieldUsdcAmount}
                onAmountChange={setShieldUsdcAmount}
                submitLabel="Shield mUSDC"
                disabled={!protocolReady}
                layout="stacked"
                onSubmit={async () => {
                  await shieldToken(0, parsedShieldUsdc);
                  setShieldUsdcAmount("");
                }}
              />
            </div>

            <div className="rounded-xl border border-violet-200/60 bg-violet-50/40 p-4">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-violet-700 shadow-sm">
                  <Shield className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">ETH</p>
                  <p className="text-xs text-slate-500">Min step 0.000001 ETH</p>
                </div>
              </div>
              <AmountForm
                assetId={1}
                fixedAsset
                onAssetChange={() => {}}
                amount={shieldEthAmount}
                onAmountChange={setShieldEthAmount}
                submitLabel="Shield ETH"
                disabled={!protocolReady}
                layout="stacked"
                onSubmit={async () => {
                  await shieldEth(parsedShieldEth);
                  setShieldEthAmount("");
                }}
              />
            </div>
          </div>
        </Card>

        <Card className="noct-animate-in noct-card-hover p-6 xl:col-span-1" style={{ animationDelay: "320ms" }}>
          <ActionCardHeader
            icon={ArrowRightLeft}
            title="Private transfer"
            description="Send encrypted funds to another Noct wallet. Amount stays hidden on-chain."
            accent="violet"
          />
          <div className="mt-6 space-y-4">
            <Field label="Recipient address">
              <Input
                value={recipient}
                onChange={(event) => setRecipient(event.target.value)}
                placeholder="0x..."
                className="font-mono text-sm"
              />
            </Field>
            <AmountForm
              assetId={transferAssetId}
              onAssetChange={setTransferAssetId}
              amount={transferAmount}
              onAmountChange={setTransferAmount}
              submitLabel="Send privately"
              disabled={!protocolReady || !recipient.startsWith("0x")}
              layout="stacked"
              onSubmit={async () => {
                await transferPrivate(recipient as `0x${string}`, transferAssetId, parsedTransferAmount);
                setTransferAmount("");
                setRecipient("");
              }}
            />
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
              Only <strong className="text-slate-700">from</strong>, <strong className="text-slate-700">to</strong>,
              and <strong className="text-slate-700">asset</strong> are visible on Etherscan.
            </div>
          </div>
        </Card>

        <Card className="noct-animate-in noct-card-hover p-6 xl:col-span-1" style={{ animationDelay: "400ms" }}>
          <ActionCardHeader
            icon={Unlock}
            title="Unshield"
            description="Burn encrypted balance and claim public tokens back to your wallet."
            accent="amber"
          />
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200/60 bg-amber-50/50 p-3 text-xs leading-relaxed text-amber-900/80">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              Step 1: request unshield (creates a claim). Step 2: decrypt locally and submit the
              claim to receive public tokens.
            </p>
          </div>

          <div className="mt-5">
            <AmountForm
              assetId={unshieldAssetId}
              onAssetChange={setUnshieldAssetId}
              amount={unshieldAmount}
              onAmountChange={setUnshieldAmount}
              submitLabel="Request unshield"
              disabled={!protocolReady}
              layout="stacked"
              onSubmit={async () => {
                const claim = await requestUnshield(unshieldAssetId, parsedUnshieldAmount);
                addPendingClaim(claim);
                setUnshieldAmount("");
                setClaimStatus("Unshield requested. Complete the claim below.");
              }}
            />
          </div>

          <Button
            variant="outline"
            className="mt-3 w-full"
            disabled={!protocolReady || !unshieldAmount}
            onClick={async () => {
              try {
                await unshieldAndClaim(unshieldAssetId, parsedUnshieldAmount);
                setUnshieldAmount("");
                setClaimStatus("Unshield complete.");
              } catch (error) {
                setClaimStatus(error instanceof Error ? error.message : "Unshield failed.");
              }
            }}
          >
            Request & claim in one step
          </Button>

          {pendingClaims.length > 0 ? (
            <div className="mt-5 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Pending claims</p>
              {pendingClaims.map((claim) => {
                const asset = ASSETS.find((item) => item.id === claim.asset)!;
                const busy = claimingHash === claim.claimHash;
                return (
                  <div
                    key={claim.claimHash}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0052cc]/15 bg-[#ebf2ff]/30 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{asset.symbol}</p>
                      <p className="font-mono text-xs text-slate-500">{truncateHash(claim.claimHash)}</p>
                    </div>
                    <Button
                      variant="secondary"
                      disabled={!protocolReady || busy}
                      onClick={() => onCompleteClaim(claim)}
                    >
                      {busy ? "Claiming..." : "Decrypt & claim"}
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Manual claim</p>
            <div className="mt-3 grid gap-3">
              <Field label="Asset">
                <Select
                  value={manualClaimAsset}
                  onChange={(event) => setManualClaimAsset(Number(event.target.value) as AssetId)}
                >
                  {ASSETS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.symbol}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Claim hash">
                <Input
                  value={manualClaimHash}
                  onChange={(event) => setManualClaimHash(event.target.value)}
                  placeholder="0x..."
                  className="font-mono text-xs"
                />
              </Field>
              <Button
                variant="outline"
                disabled={!protocolReady || !manualClaimHash.startsWith("0x")}
                onClick={() =>
                  onCompleteClaim({
                    asset: manualClaimAsset,
                    claimHash: manualClaimHash as `0x${string}`,
                  })
                }
              >
                Claim with hash
              </Button>
            </div>
          </div>

          {claimStatus ? (
            <p
              className={cn(
                "mt-4 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
                claimStatus.toLowerCase().includes("complete") || claimStatus.toLowerCase().includes("requested")
                  ? "bg-[#ecfdf5] text-[#059669]"
                  : "bg-[#fef2f2] text-[#dc2626]",
              )}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {claimStatus}
            </p>
          ) : null}
        </Card>
      </div>

      <TransferHistoryPanel
        transfers={transfers}
        loading={transfersLoading}
        refreshing={transfersFetching}
        onRefresh={() => refetchTransfers()}
      />
    </div>
  );
}

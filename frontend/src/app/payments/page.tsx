"use client";

import { useState } from "react";
import { Shield, Info } from "lucide-react";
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
import { AmountForm, EncryptedBalancePanel, useParsedAmount } from "@/components/vault-forms";
import { MusdcFaucetPanel } from "@/components/musdc-faucet";
import {
  useNoctProtocol,
  usePrivateTransfers,
  type PendingUnshieldClaim,
} from "@/hooks/useNoctVault";
import { ASSETS, type AssetId } from "@/lib/assets";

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
        subtitle="Shield assets, transfer privately, and unshield back to your wallet."
        badge={
          <Badge variant="blue">
            <Shield className="h-3 w-3" />
            Confidential transfers
          </Badge>
        }
      />

      <MusdcFaucetPanel />

      <div className="grid gap-4 md:grid-cols-2">
        {ASSETS.map((asset) => (
          <EncryptedBalancePanel
            key={asset.id}
            assetId={asset.id}
            kind="wallet"
            title={`${asset.symbol} wallet`}
            compact
          />
        ))}
      </div>

      <Card className="p-6">
        <SectionTitle
          title="Private transfer history"
          action={
            <Button variant="outline" onClick={() => refetchTransfers()} disabled={transfersFetching}>
              {transfersFetching ? "Refreshing..." : "Refresh"}
            </Button>
          }
        />
        <p className="mb-4 text-sm text-slate-500">
          On-chain events only — transfer amounts stay encrypted.
        </p>
        {transfersLoading || transfersFetching ? (
          <p className="text-sm text-slate-500">Loading transfer history from Sepolia...</p>
        ) : transfers.length === 0 ? (
          <p className="text-sm text-slate-500">No private transfers yet.</p>
        ) : (
          <div className="space-y-2">
            {transfers.map((transfer) => {
              const asset = ASSETS.find((item) => item.id === transfer.asset)!;
              const counterparty =
                transfer.direction === "sent" ? transfer.to : transfer.from;
              return (
                <div
                  key={`${transfer.transactionHash}-${transfer.direction}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {transfer.direction === "sent" ? "Sent" : "Received"} {asset.symbol}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      {transfer.direction === "sent" ? "To" : "From"} {truncateHash(counterparty)}
                    </p>
                  </div>
                  <a
                    href={`https://sepolia.etherscan.io/tx/${transfer.transactionHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#0052cc] hover:underline"
                  >
                    View tx
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <SectionTitle title="Shield assets" />
          <div className="grid gap-4">
            <AmountForm
              assetId={0}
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
            <AmountForm
              assetId={1}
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
        </Card>

        <Card className="p-6">
          <SectionTitle title="Private transfer" />
          <div className="grid gap-4">
            <Field label="Recipient address">
              <Input
                value={recipient}
                onChange={(event) => setRecipient(event.target.value)}
                placeholder="0x..."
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
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <SectionTitle title="Unshield" />
        <div className="flex items-start gap-2 rounded-lg bg-[#ebf2ff] p-3 text-xs text-[#0052cc]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Request unshield burns your confidential balance and creates a claim. Complete it with decrypt + claim.</p>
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
        <div className="mt-4">
          <Button
            variant="outline"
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
        </div>

        {pendingClaims.length > 0 ? (
          <div className="mt-5 space-y-2">
            <p className="text-sm font-medium text-slate-700">Pending claims</p>
            {pendingClaims.map((claim) => {
              const asset = ASSETS.find((item) => item.id === claim.asset)!;
              const busy = claimingHash === claim.claimHash;
              return (
                <div
                  key={claim.claimHash}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{asset.symbol}</p>
                    <p className="font-mono text-xs text-slate-400">{truncateHash(claim.claimHash)}</p>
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

        <div className="mt-5 grid gap-4 md:grid-cols-[1fr_2fr_auto]">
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
            className="self-end"
            disabled={!protocolReady || !manualClaimHash.startsWith("0x")}
            onClick={() =>
              onCompleteClaim({
                asset: manualClaimAsset,
                claimHash: manualClaimHash as `0x${string}`,
              })
            }
          >
            Claim
          </Button>
        </div>
        {claimStatus ? <p className="mt-3 text-sm text-slate-600">{claimStatus}</p> : null}
      </Card>
    </div>
  );
}

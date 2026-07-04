"use client";

import { useMemo, useState } from "react";
import { Droplets } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useMusdcBalance, useNoctProtocol } from "@/hooks/useNoctVault";
import { formatAmount } from "@/lib/assets";
import { MUSDC_FAUCET_AMOUNT } from "@/lib/contracts";

export function MusdcFaucetPanel() {
  const { isConnected, protocolReady, claimMusdcFaucet } = useNoctProtocol();
  const { balance, lastFaucetAt, faucetCooldown, refetch } = useMusdcBalance();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const cooldownEndsAt = useMemo(
    () => Number(lastFaucetAt + faucetCooldown) * 1000,
    [faucetCooldown, lastFaucetAt],
  );
  const onCooldown = cooldownEndsAt > Date.now();
  const cooldownMinutes = Math.max(0, Math.ceil((cooldownEndsAt - Date.now()) / 60_000));

  return (
    <Card className="border-[#0052cc]/20 bg-[#ebf2ff]/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-[#0052cc]" />
            <h2 className="text-lg font-semibold text-slate-900">mUSDC Test Faucet</h2>
            <Badge>Testnet only</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            mUSDC is a mock ERC20 for Sepolia — not real USDC. Claim{" "}
            {formatAmount(MUSDC_FAUCET_AMOUNT, 6)} mUSDC per wallet every hour, then shield it into
            Noct. You still need Sepolia ETH for gas.
          </p>
          <p className="mt-2 text-sm font-medium text-slate-900">
            Your balance: {formatAmount(balance, 6)} mUSDC
          </p>
        </div>
        <Button
          disabled={!isConnected || !protocolReady || pending || onCooldown}
          onClick={async () => {
            setPending(true);
            setStatus(null);
            try {
              await claimMusdcFaucet();
              await refetch();
              setStatus(`Claimed ${formatAmount(MUSDC_FAUCET_AMOUNT, 6)} mUSDC.`);
            } catch (error) {
              setStatus(error instanceof Error ? error.message : "Faucet claim failed.");
            } finally {
              setPending(false);
            }
          }}
        >
          {pending ? "Claiming..." : onCooldown ? `Available in ${cooldownMinutes}m` : "Claim test mUSDC"}
        </Button>
      </div>
      {status ? <p className="mt-3 text-sm text-slate-600">{status}</p> : null}
    </Card>
  );
}

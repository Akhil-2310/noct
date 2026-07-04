"use client";

import { createCofheClient, createCofheConfig } from "@cofhe/sdk/web";
import { getChainById } from "@cofhe/sdk/chains";
import { PermitUtils } from "@cofhe/sdk/permits";
import type { CofheClient } from "@cofhe/sdk";
import type { PublicClient, WalletClient } from "viem";

let clientPromise: Promise<CofheClient> | null = null;
let connectedKey: string | null = null;

async function ensureSelfPermit(client: CofheClient, account: `0x${string}`) {
  const active = client.permits.getActivePermit();

  if (active?.type === "self" && active.issuer.toLowerCase() === account.toLowerCase()) {
    try {
      PermitUtils.validate(active);
      return active;
    } catch {
      await client.permits.removeActivePermit();
    }
  } else if (active) {
    await client.permits.removeActivePermit();
  }

  return client.permits.getOrCreateSelfPermit(undefined, undefined, {
    issuer: account,
    name: "Noct Self Permit",
  });
}

export async function getCofheClient(
  publicClient: PublicClient,
  walletClient: WalletClient,
): Promise<CofheClient> {
  const chainId = publicClient.chain?.id;
  const account = walletClient.account?.address;
  if (!chainId || !account) {
    throw new Error("Connect a wallet on a supported CoFHE network.");
  }

  const chain = getChainById(chainId);
  if (!chain) {
    throw new Error(`Chain ${chainId} is not supported by CoFHE.`);
  }

  const key = `${chainId}:${account}`;
  if (clientPromise && connectedKey === key) {
    return clientPromise;
  }

  connectedKey = key;
  clientPromise = (async () => {
    const config = createCofheConfig({ supportedChains: [chain] });
    const client = createCofheClient(config);
    await client.connect(publicClient as never, walletClient as never);
    await ensureSelfPermit(client, account);
    return client;
  })();

  return clientPromise;
}

export function isUnsetEncryptedHandle(handle: unknown): boolean {
  if (handle == null) return true;
  if (typeof handle === "bigint") return handle === 0n;
  if (typeof handle === "number") return handle === 0;
  if (typeof handle === "string") {
    const normalized = handle.toLowerCase();
    return normalized === "0x" || normalized === "0x0" || /^0x0+$/.test(normalized);
  }
  return false;
}

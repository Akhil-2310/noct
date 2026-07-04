import type { AssetId } from "@/lib/assets";
import type { PublicClient } from "viem";
import { decodeEventLog } from "viem";
import { NOCT_PAYMENTS_ADDRESS, noctPaymentsAbi } from "@/lib/contracts";

export type PrivateTransfer = {
  asset: AssetId;
  from: `0x${string}`;
  to: `0x${string}`;
  direction: "sent" | "received";
  blockNumber: bigint;
  transactionHash: `0x${string}`;
};

const TRANSFER_TOPIC =
  "0xa554f00a86286d3d2e6c64afd1aa0c87aecc3c1d9cffa1fb63880cea7bb24bc9" as const;

/** Alchemy free tier allows 10 blocks per eth_getLogs request. */
const LOG_CHUNK_SIZE = 10n;

/** Approximate NoctPayments deploy block on Sepolia — update after redeploy. */
export const NOCT_DEPLOYMENT_BLOCK = BigInt(
  process.env.NEXT_PUBLIC_NOCT_DEPLOYMENT_BLOCK || "11200000",
);

function storageKey(address: string) {
  return `noct-private-transfers:${address.toLowerCase()}`;
}

export function loadCachedTransfers(address: string): PrivateTransfer[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(address));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Omit<PrivateTransfer, "blockNumber"> & { blockNumber: string }>;
    return parsed.map((item) => ({
      ...item,
      blockNumber: BigInt(item.blockNumber),
    }));
  } catch {
    return [];
  }
}

export function saveCachedTransfers(address: string, transfers: PrivateTransfer[]) {
  if (typeof window === "undefined") return;
  const serialized = transfers.map((item) => ({
    ...item,
    blockNumber: item.blockNumber.toString(),
  }));
  localStorage.setItem(storageKey(address), JSON.stringify(serialized));
}

export function mergeTransfers(existing: PrivateTransfer[], incoming: PrivateTransfer[]) {
  const byKey = new Map<string, PrivateTransfer>();
  for (const item of [...existing, ...incoming]) {
    byKey.set(`${item.transactionHash}:${item.direction}`, item);
  }
  return [...byKey.values()].sort((a, b) => Number(b.blockNumber - a.blockNumber));
}

function parseTransferLog(
  log: {
    data: `0x${string}`;
    topics: readonly `0x${string}`[];
    blockNumber: bigint;
    transactionHash: `0x${string}`;
  },
  viewer: `0x${string}`,
): PrivateTransfer | null {
  if (log.topics.length < 3) return null;
  try {
    const decoded = decodeEventLog({
      abi: noctPaymentsAbi,
      data: log.data,
      topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
    });
    if (decoded.eventName !== "Transferred" || !decoded.args) return null;

    const { from, to, asset } = decoded.args as unknown as {
      from: `0x${string}`;
      to: `0x${string}`;
      asset: number;
    };

    const viewerLower = viewer.toLowerCase();
    const direction =
      from.toLowerCase() === viewerLower
        ? "sent"
        : to.toLowerCase() === viewerLower
          ? "received"
          : null;
    if (!direction) return null;

    return {
      asset: Number(asset) as AssetId,
      from,
      to,
      direction,
      blockNumber: log.blockNumber,
      transactionHash: log.transactionHash,
    };
  } catch {
    return null;
  }
}

async function fetchLogsInChunks(
  publicClient: PublicClient,
  fromBlock: bigint,
  toBlock: bigint,
  topics: [`0x${string}`, `0x${string}` | null, `0x${string}` | null],
) {
  const logs: Awaited<ReturnType<PublicClient["getLogs"]>> = [];

  for (let start = fromBlock; start <= toBlock; start += LOG_CHUNK_SIZE) {
    const end = start + LOG_CHUNK_SIZE - 1n > toBlock ? toBlock : start + LOG_CHUNK_SIZE - 1n;
    const chunk = await publicClient.getLogs({
      address: NOCT_PAYMENTS_ADDRESS,
      topics,
      fromBlock: start,
      toBlock: end,
    } as Parameters<PublicClient["getLogs"]>[0]);
    logs.push(...chunk);
  }

  return logs;
}

export async function fetchPrivateTransfers(
  publicClient: PublicClient,
  address: `0x${string}`,
): Promise<PrivateTransfer[]> {
  const latest = await publicClient.getBlockNumber();
  const deploymentBlock = NOCT_DEPLOYMENT_BLOCK > latest ? 0n : NOCT_DEPLOYMENT_BLOCK;
  const lookbackFrom =
    latest > 500n && latest - 500n > deploymentBlock ? latest - 500n : deploymentBlock;
  const fromTopic = `0x000000000000000000000000${address.slice(2).toLowerCase()}` as `0x${string}`;

  const [sentLogs, receivedLogs] = await Promise.all([
    fetchLogsInChunks(publicClient, lookbackFrom, latest, [TRANSFER_TOPIC, fromTopic, null]),
    fetchLogsInChunks(publicClient, lookbackFrom, latest, [TRANSFER_TOPIC, null, fromTopic]),
  ]);

  const parsed = [...sentLogs, ...receivedLogs]
    .filter(
      (log): log is typeof log & { blockNumber: bigint; transactionHash: `0x${string}` } =>
        log.blockNumber != null && log.transactionHash != null,
    )
    .map((log) => parseTransferLog(log, address))
    .filter((item): item is PrivateTransfer => item !== null);

  return mergeTransfers([], parsed);
}

export async function importTransferFromTx(
  publicClient: PublicClient,
  address: `0x${string}`,
  txHash: `0x${string}`,
): Promise<PrivateTransfer | null> {
  const receipt = await publicClient.getTransactionReceipt({ hash: txHash });
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== NOCT_PAYMENTS_ADDRESS.toLowerCase()) continue;
    const parsed = parseTransferLog(log, address);
    if (parsed) {
      cacheTransfer(address, parsed);
      return parsed;
    }
  }
  return null;
}

export function cacheTransfer(address: `0x${string}`, transfer: PrivateTransfer) {
  const merged = mergeTransfers(loadCachedTransfers(address), [transfer]);
  saveCachedTransfers(address, merged);
  return merged;
}

"use client";

import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useWalletClient,
  useWriteContract,
} from "wagmi";
import { decodeEventLog } from "viem";
import { Encryptable, FheTypes } from "@cofhe/sdk";
import { getCofheClient, isUnsetEncryptedHandle } from "@/lib/cofhe";
import {
  isInterestEngineDeployed,
  isNoctDeployed,
  MOCK_USDC_ADDRESS,
  NOCT_BORROWING_ADDRESS,
  NOCT_LENDING_ADDRESS,
  NOCT_PAYMENTS_ADDRESS,
  NOCT_SHIELD_USDC_ADDRESS,
  mockUsdcAbi,
  noctBorrowingAbi,
  noctLendingAbi,
  noctPaymentsAbi,
  toEthWei,
} from "@/lib/contracts";
import { ASSETS, type AssetId } from "@/lib/assets";
import { withBufferedGas, STANDARD_GAS_FALLBACK } from "@/lib/write-contract";
import {
  cacheTransfer,
  fetchPrivateTransfers,
  loadCachedTransfers,
  mergeTransfers,
  saveCachedTransfers,
  type PrivateTransfer,
} from "@/lib/transfers";

export type { PrivateTransfer };

export type PendingUnshieldClaim = {
  asset: AssetId;
  claimHash: `0x${string}`;
};

async function parseUnshieldClaimFromReceipt(
  publicClient: NonNullable<ReturnType<typeof usePublicClient>>,
  txHash: `0x${string}`,
): Promise<PendingUnshieldClaim | null> {
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });

  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== NOCT_PAYMENTS_ADDRESS.toLowerCase()) continue;

    try {
      const decoded = decodeEventLog({
        abi: noctPaymentsAbi,
        data: log.data,
        topics: log.topics,
      });

      if (decoded.eventName !== "UnshieldRequested" || !decoded.args) continue;

      const { asset, claimHash } = decoded.args as unknown as {
        asset: number;
        claimHash: `0x${string}`;
      };

      return {
        asset: Number(asset) as AssetId,
        claimHash,
      };
    } catch {
      continue;
    }
  }

  return null;
}

export function usePrivateTransfers() {
  const { address } = useAccount();
  const publicClient = usePublicClient();

  return useQuery({
    queryKey: ["noctPrivateTransfers", address, NOCT_PAYMENTS_ADDRESS],
    enabled: !!address && !!publicClient && isNoctDeployed(),
    initialData: () => (address ? loadCachedTransfers(address) : []),
    queryFn: async (): Promise<PrivateTransfer[]> => {
      const cached = loadCachedTransfers(address!);
      try {
        const onChain = await fetchPrivateTransfers(publicClient!, address!);
        const merged = mergeTransfers(cached, onChain);
        saveCachedTransfers(address!, merged);
        return merged;
      } catch {
        return cached;
      }
    },
  });
}

export function useNoctProtocol() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const queryClient = useQueryClient();

  const invalidateNoctReads = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["readContract"] }),
      queryClient.invalidateQueries({ queryKey: ["noctPrivateTransfers"] }),
    ]);
  }, [queryClient]);

  const protocolReady = useMemo(
    () => isConnected && !!address && !!publicClient && !!walletClient && isNoctDeployed(),
    [address, isConnected, publicClient, walletClient],
  );

  const encryptAmount = useCallback(
    async (amount: bigint) => {
      if (!publicClient || !walletClient) {
        throw new Error("Wallet not connected.");
      }
      const client = await getCofheClient(publicClient, walletClient);
      const [encrypted] = await client.encryptInputs([Encryptable.uint64(amount)]).execute();
      return encrypted;
    },
    [publicClient, walletClient],
  );

  const { writeContractAsync } = useWriteContract();

  const writeContractWithGas = useCallback(
    async (
      request: {
        address: `0x${string}`;
        abi: readonly unknown[];
        functionName: string;
        args?: readonly unknown[];
        value?: bigint;
      },
      options?: { fallback?: bigint; cap?: bigint },
    ) => {
      if (!address) throw new Error("Wallet not connected.");

      const withGas = await withBufferedGas(
        publicClient,
        {
          address: request.address,
          abi: request.abi as never,
          functionName: request.functionName,
          args: request.args,
          account: address,
          value: request.value,
        },
        options,
      );

      return writeContractAsync({
        ...request,
        gas: withGas.gas,
      } as Parameters<typeof writeContractAsync>[0]).then(async (hash) => {
        await invalidateNoctReads();
        return hash;
      });
    },
    [address, invalidateNoctReads, publicClient, writeContractAsync],
  );

  const submitEncrypted = useCallback(
    async (
      target: `0x${string}`,
      abi: readonly unknown[],
      functionName: string,
      asset: AssetId,
      amount: bigint,
    ) => {
      const encrypted = await encryptAmount(amount);
      return writeContractWithGas({
        address: target,
        abi,
        functionName,
        args: [asset, encrypted],
      });
    },
    [encryptAmount, writeContractWithGas],
  );

  const claimMusdcFaucet = useCallback(async () => {
    if (MOCK_USDC_ADDRESS === "0x0000000000000000000000000000000000000000") {
      throw new Error("MockUSDC address not configured.");
    }
    return writeContractWithGas(
      {
        address: MOCK_USDC_ADDRESS,
        abi: mockUsdcAbi,
        functionName: "faucet",
      },
      { fallback: STANDARD_GAS_FALLBACK, cap: STANDARD_GAS_FALLBACK },
    );
  }, [writeContractWithGas]);

  const shieldToken = useCallback(
    async (asset: AssetId, underlyingAmount: bigint) => {
      if (asset === 1) {
        throw new Error("Use shieldEth for native ETH.");
      }
      if (!address || !publicClient) throw new Error("Wallet not connected.");

      const allowance = await publicClient.readContract({
        address: MOCK_USDC_ADDRESS,
        abi: mockUsdcAbi,
        functionName: "allowance",
        args: [address, NOCT_SHIELD_USDC_ADDRESS],
      });

      if (allowance < underlyingAmount) {
        await writeContractWithGas(
          {
            address: MOCK_USDC_ADDRESS,
            abi: mockUsdcAbi,
            functionName: "approve",
            args: [NOCT_SHIELD_USDC_ADDRESS, underlyingAmount],
          },
          { fallback: STANDARD_GAS_FALLBACK, cap: STANDARD_GAS_FALLBACK },
        );
      }

      return writeContractWithGas({
        address: NOCT_PAYMENTS_ADDRESS,
        abi: noctPaymentsAbi,
        functionName: "shieldToken",
        args: [asset, underlyingAmount],
      });
    },
    [address, publicClient, writeContractWithGas],
  );

  const shieldEth = useCallback(
    async (confidentialUnits: bigint) => {
      const weiAmount = toEthWei(confidentialUnits);
      if (weiAmount === 0n) {
        throw new Error("ETH amount must be greater than zero.");
      }
      return writeContractWithGas({
        address: NOCT_PAYMENTS_ADDRESS,
        abi: noctPaymentsAbi,
        functionName: "shieldEth",
        value: weiAmount,
      });
    },
    [writeContractWithGas],
  );

  const requestUnshield = useCallback(
    async (asset: AssetId, amount: bigint): Promise<PendingUnshieldClaim> => {
      if (!publicClient) throw new Error("Public client unavailable.");

      const encrypted = await encryptAmount(amount);
      const txHash = await writeContractWithGas({
        address: NOCT_PAYMENTS_ADDRESS,
        abi: noctPaymentsAbi,
        functionName: "requestUnshield",
        args: [asset, encrypted],
      });

      const claim = await parseUnshieldClaimFromReceipt(publicClient, txHash);
      if (!claim) {
        throw new Error("Unshield requested but claim hash was not found in transaction logs.");
      }

      return claim;
    },
    [encryptAmount, publicClient, writeContractWithGas],
  );

  const decryptUnshieldClaim = useCallback(
    async (claimHash: `0x${string}`) => {
      if (!publicClient || !walletClient) {
        throw new Error("Wallet not connected.");
      }

      const client = await getCofheClient(publicClient, walletClient);
      return client.decryptForTx(claimHash).withoutPermit().execute();
    },
    [publicClient, walletClient],
  );

  const claimUnshield = useCallback(
    async (asset: AssetId, claimHash: `0x${string}`, plaintext: bigint, signature: `0x${string}`) => {
      return writeContractWithGas({
        address: NOCT_PAYMENTS_ADDRESS,
        abi: noctPaymentsAbi,
        functionName: "claimUnshield",
        args: [asset, claimHash, plaintext, signature],
      });
    },
    [writeContractWithGas],
  );

  const completeUnshield = useCallback(
    async (asset: AssetId, claimHash: `0x${string}`) => {
      const result = await decryptUnshieldClaim(claimHash);
      return claimUnshield(asset, claimHash, result.decryptedValue, result.signature);
    },
    [claimUnshield, decryptUnshieldClaim],
  );

  const unshieldAndClaim = useCallback(
    async (asset: AssetId, amount: bigint) => {
      const claim = await requestUnshield(asset, amount);
      await completeUnshield(claim.asset, claim.claimHash);
      return claim;
    },
    [completeUnshield, requestUnshield],
  );

  const transferPrivate = useCallback(
    async (to: `0x${string}`, asset: AssetId, amount: bigint) => {
      if (!publicClient || !address) throw new Error("Wallet not connected.");

      const encrypted = await encryptAmount(amount);
      const txHash = await writeContractWithGas({
        address: NOCT_PAYMENTS_ADDRESS,
        abi: noctPaymentsAbi,
        functionName: "transferPrivate",
        args: [to, asset, encrypted],
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
      for (const log of receipt.logs) {
        if (log.address.toLowerCase() !== NOCT_PAYMENTS_ADDRESS.toLowerCase()) continue;
        try {
          const decoded = decodeEventLog({
            abi: noctPaymentsAbi,
            data: log.data,
            topics: log.topics,
          });
          if (decoded.eventName !== "Transferred" || !decoded.args) continue;
          const { from, to: recipient, asset: transferAsset } = decoded.args as unknown as {
            from: `0x${string}`;
            to: `0x${string}`;
            asset: number;
          };
          cacheTransfer(address, {
            asset: Number(transferAsset) as AssetId,
            from,
            to: recipient,
            direction: from.toLowerCase() === address.toLowerCase() ? "sent" : "received",
            blockNumber: receipt.blockNumber,
            transactionHash: txHash,
          });
        } catch {
          continue;
        }
      }

      await invalidateNoctReads();
      return txHash;
    },
    [address, encryptAmount, invalidateNoctReads, publicClient, writeContractWithGas],
  );

  return {
    address,
    isConnected,
    protocolReady,
    claimMusdcFaucet,
    shieldToken,
    shieldEth,
    requestUnshield,
    decryptUnshieldClaim,
    claimUnshield,
    completeUnshield,
    unshieldAndClaim,
    transferPrivate,
    supply: (asset: AssetId, amount: bigint) =>
      submitEncrypted(NOCT_LENDING_ADDRESS, noctLendingAbi, "supply", asset, amount),
    withdrawSupply: (asset: AssetId, amount: bigint) =>
      submitEncrypted(NOCT_LENDING_ADDRESS, noctLendingAbi, "withdrawSupply", asset, amount),
    addCollateral: (asset: AssetId, amount: bigint) =>
      submitEncrypted(NOCT_BORROWING_ADDRESS, noctBorrowingAbi, "addCollateral", asset, amount),
    borrow: (asset: AssetId, amount: bigint) =>
      submitEncrypted(NOCT_BORROWING_ADDRESS, noctBorrowingAbi, "borrow", asset, amount),
    repay: (asset: AssetId, amount: bigint) =>
      submitEncrypted(NOCT_BORROWING_ADDRESS, noctBorrowingAbi, "repay", asset, amount),
    accrueSupplyPosition: (asset: AssetId) =>
      writeContractWithGas(
        {
          address: NOCT_LENDING_ADDRESS,
          abi: noctLendingAbi,
          functionName: "accrueSupplyPosition",
          args: [asset],
        },
        { fallback: STANDARD_GAS_FALLBACK, cap: STANDARD_GAS_FALLBACK },
      ),
    accrueBorrowPosition: (asset: AssetId) =>
      writeContractWithGas(
        {
          address: NOCT_BORROWING_ADDRESS,
          abi: noctBorrowingAbi,
          functionName: "accrueBorrowPosition",
          args: [asset],
        },
        { fallback: STANDARD_GAS_FALLBACK, cap: STANDARD_GAS_FALLBACK },
      ),
  };
}

type BalanceKind = "wallet" | "supplied" | "collateral" | "borrowed";

const balanceConfig: Record<
  BalanceKind,
  { address: `0x${string}`; abi: readonly unknown[]; functionName: string }
> = {
  wallet: {
    address: NOCT_PAYMENTS_ADDRESS,
    abi: noctPaymentsAbi,
    functionName: "getWalletBalance",
  },
  supplied: {
    address: NOCT_LENDING_ADDRESS,
    abi: noctLendingAbi,
    functionName: "getSupplied",
  },
  collateral: {
    address: NOCT_BORROWING_ADDRESS,
    abi: noctBorrowingAbi,
    functionName: "getCollateral",
  },
  borrowed: {
    address: NOCT_BORROWING_ADDRESS,
    abi: noctBorrowingAbi,
    functionName: "getBorrowed",
  },
};

export function useEncryptedBalance(kind: BalanceKind, asset: AssetId) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { writeContractAsync } = useWriteContract();
  const config = balanceConfig[kind];

  const { data: handle, refetch } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: config.functionName,
    args: [asset],
    account: address,
    query: {
      enabled: !!address && isNoctDeployed(),
    },
  });

  const accruePosition = useCallback(async () => {
    if (!address || !isInterestEngineDeployed()) return;

    if (kind === "supplied") {
      await writeContractAsync({
        address: NOCT_LENDING_ADDRESS,
        abi: noctLendingAbi,
        functionName: "accrueSupplyPosition",
        args: [asset],
        account: address,
      });
    } else if (kind === "borrowed") {
      await writeContractAsync({
        address: NOCT_BORROWING_ADDRESS,
        abi: noctBorrowingAbi,
        functionName: "accrueBorrowPosition",
        args: [asset],
        account: address,
      });
    }
  }, [address, asset, kind, writeContractAsync]);

  const decrypt = useCallback(async () => {
    if (!handle || !publicClient || !walletClient) return null;
    if (isUnsetEncryptedHandle(handle)) return 0n;

    if ((kind === "supplied" || kind === "borrowed") && isInterestEngineDeployed()) {
      await accruePosition();
      await refetch();
    }

    const currentHandle = handle;
    const client = await getCofheClient(publicClient, walletClient);
    const permit = client.permits.getActivePermit();
    if (!permit) {
      throw new Error("CoFHE permit missing. Reconnect your wallet and approve the permit signature.");
    }

    const latest = await refetch();
    const viewHandle = (latest.data ?? currentHandle) as `0x${string}`;

    return client.decryptForView(viewHandle, FheTypes.Uint64).withPermit(permit).execute();
  }, [accruePosition, handle, kind, publicClient, refetch, walletClient]);

  return { handle, refetch, decrypt, hasBalance: !isUnsetEncryptedHandle(handle) };
}

export function useMusdcBalance() {
  const { address } = useAccount();

  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: MOCK_USDC_ADDRESS,
    abi: mockUsdcAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && MOCK_USDC_ADDRESS !== "0x0000000000000000000000000000000000000000",
    },
  });

  const { data: lastFaucetAt, refetch: refetchFaucetAt } = useReadContract({
    address: MOCK_USDC_ADDRESS,
    abi: mockUsdcAbi,
    functionName: "lastFaucetAt",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && MOCK_USDC_ADDRESS !== "0x0000000000000000000000000000000000000000",
    },
  });

  const { data: faucetCooldown } = useReadContract({
    address: MOCK_USDC_ADDRESS,
    abi: mockUsdcAbi,
    functionName: "FAUCET_COOLDOWN",
  });

  const refetch = useCallback(async () => {
    await Promise.all([refetchBalance(), refetchFaucetAt()]);
  }, [refetchBalance, refetchFaucetAt]);

  return {
    balance: balance ?? 0n,
    lastFaucetAt: lastFaucetAt ?? 0n,
    faucetCooldown: faucetCooldown ?? 3600n,
    refetch,
  };
}

/** @deprecated Use useNoctProtocol */
export const useNoctVault = useNoctProtocol;

export { ASSETS, toEthWei };

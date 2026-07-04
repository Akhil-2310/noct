import type { Abi, Account, Address, PublicClient } from "viem";

type WriteRequest = {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  account?: Account | Address;
  value?: bigint;
};

/** CoFHE txs on Sepolia estimate around 350k–800k gas; cap to avoid bad wallet RPC estimates. */
const FHE_GAS_FALLBACK = 800_000n;
const FHE_GAS_CAP = 2_000_000n;
const STANDARD_GAS_FALLBACK = 120_000n;

export async function estimateBufferedGas(
  publicClient: PublicClient,
  request: WriteRequest,
  fallback = FHE_GAS_FALLBACK,
  cap = FHE_GAS_CAP,
): Promise<bigint> {
  try {
    const estimated = await publicClient.estimateContractGas({
      address: request.address,
      abi: request.abi,
      functionName: request.functionName,
      args: request.args,
      account: request.account,
      value: request.value,
    });
    const buffered = (estimated * 130n) / 100n;
    return buffered > cap ? cap : buffered;
  } catch {
    return fallback;
  }
}

export async function withBufferedGas<T extends WriteRequest>(
  publicClient: PublicClient | undefined,
  request: T,
  options?: { fallback?: bigint; cap?: bigint },
): Promise<T & { gas: bigint }> {
  if (!publicClient || !request.account) {
    return { ...request, gas: options?.fallback ?? FHE_GAS_FALLBACK };
  }

  const gas = await estimateBufferedGas(
    publicClient,
    request,
    options?.fallback ?? FHE_GAS_FALLBACK,
    options?.cap ?? FHE_GAS_CAP,
  );
  return { ...request, gas };
}

export { FHE_GAS_FALLBACK, STANDARD_GAS_FALLBACK };

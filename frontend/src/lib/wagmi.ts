"use client";

import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia } from "wagmi/chains";
import { type Chain } from "viem";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
const sepoliaRpc = process.env.NEXT_PUBLIC_ETH_SEPOLIA_RPC_URL;

const sepoliaChain: Chain = sepoliaRpc
  ? {
      ...sepolia,
      rpcUrls: {
        ...sepolia.rpcUrls,
        default: { http: [sepoliaRpc] },
        public: { http: [sepoliaRpc] },
      },
    }
  : sepolia;

if (!projectId) {
  console.warn(
    "NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is not set. WalletConnect and some mobile wallets may not work.",
  );
}

export const wagmiConfig = getDefaultConfig({
  appName: "Noct Protocol",
  projectId: projectId || "00000000000000000000000000000000",
  chains: [sepoliaChain],
  ssr: true,
});

export const defaultChain = sepoliaChain;

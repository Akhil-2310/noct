import paymentsArtifact from "./noct-payments.json";
import lendingArtifact from "./noct-lending.json";
import borrowingArtifact from "./noct-borrowing.json";
import interestEngineArtifact from "./noct-interest-engine.json";

const zero = "0x0000000000000000000000000000000000000000" as const;

export const NOCT_PAYMENTS_ADDRESS = (process.env.NEXT_PUBLIC_NOCT_PAYMENTS_ADDRESS || zero) as `0x${string}`;
export const NOCT_LENDING_ADDRESS = (process.env.NEXT_PUBLIC_NOCT_LENDING_ADDRESS || zero) as `0x${string}`;
export const NOCT_BORROWING_ADDRESS = (process.env.NEXT_PUBLIC_NOCT_BORROWING_ADDRESS || zero) as `0x${string}`;
export const NOCT_RISK_ENGINE_ADDRESS = (process.env.NEXT_PUBLIC_NOCT_RISK_ENGINE_ADDRESS || zero) as `0x${string}`;
export const NOCT_INTEREST_ENGINE_ADDRESS = (process.env.NEXT_PUBLIC_NOCT_INTEREST_ENGINE_ADDRESS || zero) as `0x${string}`;
export const NOCT_SHIELD_USDC_ADDRESS = (process.env.NEXT_PUBLIC_NOCT_SHIELD_USDC_ADDRESS || zero) as `0x${string}`;
export const MOCK_USDC_ADDRESS = (process.env.NEXT_PUBLIC_MOCK_USDC_ADDRESS || zero) as `0x${string}`;

export const noctPaymentsAbi = paymentsArtifact.abi;
export const noctLendingAbi = lendingArtifact.abi;
export const noctBorrowingAbi = borrowingArtifact.abi;
export const noctInterestEngineAbi = interestEngineArtifact.abi as typeof lendingArtifact.abi;

export const mockUsdcAbi = [
  {
    type: "function",
    name: "faucet",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "lastFaucetAt",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FAUCET_AMOUNT",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FAUCET_COOLDOWN",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
] as const;

/** 10,000 mUSDC per faucet claim (6 decimals). */
export const MUSDC_FAUCET_AMOUNT = 10_000n * 10n ** 6n;

export function isInterestEngineDeployed() {
  return NOCT_INTEREST_ENGINE_ADDRESS !== zero;
}

export function isNoctDeployed() {
  return (
    NOCT_PAYMENTS_ADDRESS !== zero &&
    NOCT_LENDING_ADDRESS !== zero &&
    NOCT_BORROWING_ADDRESS !== zero &&
    NOCT_SHIELD_USDC_ADDRESS !== zero
  );
}

/** ETH amounts use 6-decimal confidential units; 1 unit = 1e12 wei. */
export const ETH_CONFIDENTIAL_RATE = 10n ** 12n;

export function toEthConfidentialUnits(wei: bigint) {
  return wei / ETH_CONFIDENTIAL_RATE;
}

export function toEthWei(confidentialUnits: bigint) {
  return confidentialUnits * ETH_CONFIDENTIAL_RATE;
}

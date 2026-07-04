"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { cn } from "@/lib/utils";

type ConnectWalletProps = {
  className?: string;
  compact?: boolean;
};

export function ConnectWallet({ className, compact }: ConnectWalletProps) {
  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openChainModal,
        openConnectModal,
        mounted,
      }) => {
        const ready = mounted;
        const connected = ready && account && chain;

        if (!ready) {
          return (
            <div
              className={cn(
                "h-10 w-32 animate-pulse rounded-lg bg-slate-100",
                compact && "w-24",
                className,
              )}
            />
          );
        }

        if (!connected) {
          return (
            <button
              type="button"
              onClick={openConnectModal}
              className={cn(
                "rounded-lg bg-[#0052cc] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#0043a8]",
                compact && "px-3 py-2 text-xs",
                className,
              )}
            >
              Connect Wallet
            </button>
          );
        }

        if (chain.unsupported) {
          return (
            <button
              type="button"
              onClick={openChainModal}
              className={cn(
                "rounded-lg bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-600",
                className,
              )}
            >
              Wrong network
            </button>
          );
        }

        return (
          <div className={cn("flex items-center gap-2", compact && "w-full", className)}>
            <button
              type="button"
              onClick={openChainModal}
              className={cn(
                "hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex",
                compact && "hidden",
              )}
            >
              {chain.hasIcon && chain.iconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={chain.name ?? "Chain"} src={chain.iconUrl} className="h-4 w-4 rounded-full" />
              ) : null}
              {chain.name}
            </button>
            <button
              type="button"
              onClick={openAccountModal}
              className={cn(
                "rounded-lg bg-[#0052cc] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0043a8]",
                compact && "w-full px-3 py-2 text-xs",
              )}
            >
              {account.displayName}
            </button>
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Landmark,
  HandCoins,
  Wallet,
  Shield,
  EyeOff,
} from "lucide-react";
import { ConnectWallet } from "@/components/connect-wallet";
import { PrivacyProvider, usePrivacyMode } from "@/components/privacy-context";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/payments", label: "Payments", icon: ArrowLeftRight },
  { href: "/lending", label: "Lending", icon: Landmark },
  { href: "/borrowing", label: "Borrowing", icon: HandCoins },
  { href: "/assets", label: "Assets", icon: Wallet },
];

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { privacyMode, setPrivacyMode } = usePrivacyMode();

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="border-b border-slate-100 px-6 py-6">
            <p className="text-lg font-bold text-[#0052cc]">Noct Protocol</p>
            <p className="text-xs text-slate-500">Private Banking</p>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "border-l-4 border-[#0052cc] bg-[#ebf2ff] pl-2 text-[#0052cc]"
                      : "border-l-4 border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-6">
            <div className="flex items-center gap-3 lg:hidden">
              <p className="font-bold text-[#0052cc]">Noct</p>
            </div>

            <div className="hidden items-center gap-3 lg:flex">
              <BadgePill icon={<Shield className="h-3.5 w-3.5" />}>FHE Protection Active</BadgePill>
              <button
                type="button"
                onClick={() => setPrivacyMode(!privacyMode)}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                  privacyMode
                    ? "border-[#0052cc]/30 bg-[#ebf2ff] text-[#0052cc]"
                    : "border-slate-200 bg-white text-slate-600",
                )}
              >
                <EyeOff className="h-3.5 w-3.5" />
                Privacy Mode {privacyMode ? "On" : "Off"}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <ConnectWallet />
            </div>
          </header>

          <main className="flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>

          <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-400">
            <p>© 2026 Noct Protocol. Encrypted balances verified via CoFHE on Sepolia.</p>
          </footer>
        </div>
      </div>
    </div>
  );
}

function BadgePill({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ebf2ff] px-3 py-1 text-xs font-medium text-[#0052cc]">
      {icon}
      {children}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <PrivacyProvider>
      <ShellInner>{children}</ShellInner>
    </PrivacyProvider>
  );
}

"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type PrivacyContextValue = {
  privacyMode: boolean;
  setPrivacyMode: (value: boolean) => void;
};

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [privacyMode, setPrivacyMode] = useState(true);

  return (
    <PrivacyContext.Provider value={{ privacyMode, setPrivacyMode }}>
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacyMode() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error("usePrivacyMode must be used within PrivacyProvider");
  return ctx;
}

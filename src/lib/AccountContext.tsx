import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { SellerAccount } from "../types";
import { api } from "../lib/api";

interface AccountContextValue {
  accounts: SellerAccount[];
  activeAccount: SellerAccount | null;
  setActiveAccountId: (id: string) => void;
  refreshAccounts: () => Promise<void>;
  loading: boolean;
}

const AccountContext = createContext<AccountContextValue | null>(null);

const ACTIVE_ACCOUNT_KEY = "packcheck.activeAccountId";

export function AccountProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<SellerAccount[]>([]);
  const [activeAccountId, setActiveAccountIdState] = useState<string | null>(
    () => localStorage.getItem(ACTIVE_ACCOUNT_KEY)
  );
  const [loading, setLoading] = useState(true);

  const refreshAccounts = async () => {
    const list = await api.accounts.list();
    setAccounts(list);

    // If nothing is selected yet, or the selected one no longer exists, pick the first.
    if (list.length > 0 && (!activeAccountId || !list.some((a) => a.id === activeAccountId))) {
      setActiveAccountIdState(list[0].id);
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, list[0].id);
    }
  };

  useEffect(() => {
    refreshAccounts().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setActiveAccountId = (id: string) => {
    setActiveAccountIdState(id);
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, id);
  };

  const activeAccount = accounts.find((a) => a.id === activeAccountId) ?? null;

  return (
    <AccountContext.Provider
      value={{ accounts, activeAccount, setActiveAccountId, refreshAccounts, loading }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccounts() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error("useAccounts must be used within AccountProvider");
  return ctx;
}

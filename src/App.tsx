import { useCallback, useEffect, useState } from "react";
import { PackageSearch } from "lucide-react";
import { AccountProvider, useAccounts } from "./lib/AccountContext";
import { AccountSwitcher } from "./components/AccountSwitcher";
import { ScannerPane } from "./components/ScannerPane";
import { OrderListPane } from "./components/OrderListPane";
import { StatsBar } from "./components/StatsBar";
import { api } from "./lib/api";
import { usePolling } from "./hooks/usePolling";
import type { AmazonOrder, DashboardStats, ScanResponse } from "./types";

function Dashboard() {
  const { activeAccount, loading: accountsLoading } = useAccounts();
  const [orders, setOrders] = useState<AmazonOrder[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    if (!activeAccount) return;
    const [orderList, statsResult] = await Promise.all([
      api.orders.list(activeAccount.id),
      api.dashboard.stats(activeAccount.id),
    ]);
    setOrders(orderList);
    setStats(statsResult);
  }, [activeAccount]);

  // Whenever the active account changes, immediately clear stale data from
  // the previous account and fetch fresh data for the new one — don't wait
  // for the next polling tick, or the UI briefly shows the wrong account's orders.
  useEffect(() => {
    setOrders([]);
    setStats(null);
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAccount?.id]);

  // Cross-device sync: poll every 4 seconds so scans/packs made on another
  // phone (or by a teammate) show up here automatically.
  usePolling(refreshData, 4000, !!activeAccount);

  const handleSync = async () => {
    if (!activeAccount) return;
    setSyncing(true);
    setSyncError(null);
    try {
      await api.orders.sync(activeAccount.id);
      await refreshData();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleTogglePack = async (order: AmazonOrder) => {
    await api.orders.setPackStatus(order.id, order.packStatus);
    refreshData();
  };

  const handleScan = async (code: string): Promise<ScanResponse> => {
    if (!activeAccount) {
      return { result: "not_found", order: null, message: "No account selected" };
    }
    const response = await api.scans.record(activeAccount.id, code);
    refreshData();
    return response;
  };

  if (accountsLoading) {
    return (
      <div className="flex h-full items-center justify-center text-mist-300">
        Loading…
      </div>
    );
  }

  if (!activeAccount) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <PackageSearch size={32} className="text-mist-300" />
        <p className="text-mist-200">No account yet.</p>
        <p className="max-w-xs text-sm text-mist-300">
          Add an Amazon seller account using the switcher in the top-right to get started.
        </p>
        <div className="mt-2">
          <AccountSwitcher />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-ink-700 bg-ink-900 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-signal-amber">
            <PackageSearch size={16} className="text-ink-900" strokeWidth={2.5} />
          </div>
          <span className="font-display text-base font-bold text-mist-50">PackCheck</span>
        </div>
        <AccountSwitcher />
      </header>

      <StatsBar stats={stats} />

      {syncError && (
        <div className="bg-signal-red/10 px-3 py-2 text-center text-xs text-signal-red">
          Sync failed: {syncError}
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="h-[48%] min-h-[260px] flex-shrink-0">
          <ScannerPane onScan={handleScan} />
        </div>
        <div className="flex-1 overflow-hidden">
          <OrderListPane
            orders={orders}
            onTogglePack={handleTogglePack}
            onSync={handleSync}
            syncing={syncing}
          />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AccountProvider>
      <div className="h-screen w-screen bg-ink-900">
        <Dashboard />
      </div>
    </AccountProvider>
  );
}

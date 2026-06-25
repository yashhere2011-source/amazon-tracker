import { useState } from "react";
import { ChevronDown, Check, Plus, Wifi, WifiOff, AlertTriangle } from "lucide-react";
import { useAccounts } from "../lib/AccountContext";
import { api } from "../lib/api";

function statusIcon(status: "connected" | "disconnected" | "error") {
  if (status === "connected") return <Wifi size={13} className="text-signal-green" />;
  if (status === "error") return <AlertTriangle size={13} className="text-signal-red" />;
  return <WifiOff size={13} className="text-mist-300" />;
}

export function AccountSwitcher() {
  const { accounts, activeAccount, setActiveAccountId, refreshAccounts } = useAccounts();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newLabel, setNewLabel] = useState("");

  const handleCreate = async () => {
    if (!newLabel.trim()) return;
    const account = await api.accounts.create(newLabel.trim());
    await refreshAccounts();
    setActiveAccountId(account.id);
    setNewLabel("");
    setCreating(false);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full bg-ink-700 px-3 py-1.5 text-sm font-medium text-mist-100 ring-1 ring-ink-500 active:scale-95 transition"
      >
        {activeAccount ? statusIcon(activeAccount.syncStatus) : <WifiOff size={13} />}
        <span className="max-w-[120px] truncate">
          {activeAccount?.label ?? "No account"}
        </span>
        <ChevronDown size={14} className="text-mist-300" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl bg-ink-800 p-1.5 shadow-2xl ring-1 ring-ink-600">
            <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-mist-300">
              Switch account
            </div>
            {accounts.map((acc) => (
              <button
                key={acc.id}
                onClick={() => {
                  setActiveAccountId(acc.id);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-ink-700"
              >
                <span className="flex items-center gap-2">
                  {statusIcon(acc.syncStatus)}
                  <span className="text-mist-100">{acc.label}</span>
                </span>
                {acc.id === activeAccount?.id && (
                  <Check size={15} className="text-signal-green" />
                )}
              </button>
            ))}

            <div className="my-1 border-t border-ink-600" />

            {creating ? (
              <div className="flex items-center gap-1.5 p-1.5">
                <input
                  autoFocus
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                  placeholder="Account name"
                  className="flex-1 rounded-lg bg-ink-700 px-2.5 py-1.5 text-sm text-mist-100 placeholder:text-mist-300/60 outline-none ring-1 ring-ink-500 focus:ring-signal-amber"
                />
                <button
                  onClick={handleCreate}
                  className="rounded-lg bg-signal-amber px-2.5 py-1.5 text-sm font-medium text-ink-900"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm text-mist-300 hover:bg-ink-700"
              >
                <Plus size={15} /> Add account
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

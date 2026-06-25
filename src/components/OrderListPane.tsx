import { useMemo, useState } from "react";
import { Check, Package, RefreshCw, Search, Truck } from "lucide-react";
import type { AmazonOrder } from "../types";

interface OrderListPaneProps {
  orders: AmazonOrder[];
  onTogglePack: (order: AmazonOrder) => void;
  onSync: () => void;
  syncing: boolean;
}

const STATUS_STYLES: Record<AmazonOrder["orderStatus"], string> = {
  Pending: "text-mist-300 bg-ink-700",
  Unshipped: "text-signal-amber bg-signal-amber/10",
  PartiallyShipped: "text-signal-amber bg-signal-amber/10",
  Shipped: "text-signal-green bg-signal-green/10",
  Cancelled: "text-signal-red bg-signal-red/10",
  Unfulfillable: "text-signal-red bg-signal-red/10",
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function OrderListPane({ orders, onTogglePack, onSync, syncing }: OrderListPaneProps) {
  const [filter, setFilter] = useState<"all" | "unpacked" | "packed">("all");
  const [query, setQuery] = useState("");

  const visibleOrders = useMemo(() => {
    let list = orders;
    if (filter === "unpacked") list = list.filter((o) => o.packStatus === "Unpacked");
    if (filter === "packed") list = list.filter((o) => o.packStatus === "Packed");
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.amazonOrderId.toLowerCase().includes(q) ||
          o.trackingId?.toLowerCase().includes(q) ||
          o.buyerName?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [orders, filter, query]);

  const counts = {
    all: orders.length,
    unpacked: orders.filter((o) => o.packStatus === "Unpacked").length,
    packed: orders.filter((o) => o.packStatus === "Packed").length,
  };

  return (
    <div className="flex h-full flex-col bg-ink-900">
      {/* Controls */}
      <div className="flex items-center gap-2 border-b border-ink-700 p-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mist-300" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order, tracking, buyer…"
            className="w-full rounded-xl bg-ink-700 py-2 pl-8 pr-3 text-sm text-mist-100 placeholder:text-mist-300/50 outline-none ring-1 ring-ink-600 focus:ring-signal-amber"
          />
        </div>
        <button
          onClick={onSync}
          disabled={syncing}
          className="flex items-center gap-1.5 rounded-xl bg-ink-700 px-3 py-2 text-sm font-medium text-mist-100 ring-1 ring-ink-600 active:scale-95 transition disabled:opacity-50"
        >
          <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
          <span className="hidden sm:inline">{syncing ? "Syncing…" : "Sync"}</span>
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1.5 overflow-x-auto px-3 py-2.5">
        {(["all", "unpacked", "packed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filter === f
                ? "bg-signal-amber text-ink-900"
                : "bg-ink-700 text-mist-300"
            }`}
          >
            {f === "all" ? "All" : f === "unpacked" ? "Unpacked" : "Packed"} ({counts[f]})
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {visibleOrders.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-center">
            <Package size={28} className="text-mist-300/50" />
            <p className="text-sm text-mist-300">
              {orders.length === 0
                ? "No orders yet — tap Sync to pull from Amazon."
                : "No orders match this filter."}
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {visibleOrders.map((order) => (
              <li
                key={order.id}
                className={`flex items-center gap-3 rounded-2xl p-3 ring-1 transition ${
                  order.packStatus === "Packed"
                    ? "bg-signal-green/[0.06] ring-signal-green/25"
                    : "bg-ink-800 ring-ink-700"
                }`}
              >
                <button
                  onClick={() =>
                    onTogglePack({
                      ...order,
                      packStatus: order.packStatus === "Packed" ? "Unpacked" : "Packed",
                    })
                  }
                  className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
                    order.packStatus === "Packed"
                      ? "bg-signal-green text-ink-950"
                      : "bg-ink-600 text-mist-300"
                  }`}
                  aria-label={order.packStatus === "Packed" ? "Mark as unpacked" : "Mark as packed"}
                >
                  <Check size={18} strokeWidth={2.5} />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-sm font-medium text-mist-100">
                      {order.amazonOrderId}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATUS_STYLES[order.orderStatus]}`}
                    >
                      {order.orderStatus}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-mist-300">
                    {order.trackingId && (
                      <span className="flex items-center gap-1 truncate font-mono-code">
                        <Truck size={11} /> {order.trackingId}
                      </span>
                    )}
                    <span className="flex-shrink-0">{timeAgo(order.purchaseDate)}</span>
                  </div>
                  {order.itemTitle && (
                    <p className="mt-0.5 truncate text-xs text-mist-300/80">{order.itemTitle}</p>
                  )}
                </div>

                {order.orderTotal && (
                  <span className="flex-shrink-0 font-display text-sm font-semibold text-mist-100">
                    {order.orderTotal}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

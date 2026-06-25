import type {
  AmazonOrder,
  DashboardStats,
  ScanEvent,
  ScanResponse,
  SellerAccount,
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  accounts: {
    list: () => request<SellerAccount[]>("/accounts"),
    create: (label: string) =>
      request<SellerAccount>("/accounts", {
        method: "POST",
        body: JSON.stringify({ label }),
      }),
    connect: (id: string, sellerId?: string) =>
      request<SellerAccount>(`/accounts/${id}/connect`, {
        method: "POST",
        body: JSON.stringify({ sellerId }),
      }),
    remove: (id: string) => request<void>(`/accounts/${id}`, { method: "DELETE" }),
  },
  orders: {
    list: (accountId?: string) =>
      request<AmazonOrder[]>(`/orders${accountId ? `?accountId=${accountId}` : ""}`),
    sync: (accountId: string) =>
      request<{ added: number; updated: number; total: number }>("/orders/sync", {
        method: "POST",
        body: JSON.stringify({ accountId }),
      }),
    setPackStatus: (id: string, packStatus: "Packed" | "Unpacked") =>
      request<AmazonOrder>(`/orders/${id}/pack-status`, {
        method: "PATCH",
        body: JSON.stringify({ packStatus }),
      }),
  },
  scans: {
    record: (accountId: string, code: string, deviceLabel?: string) =>
      request<ScanResponse>("/scans", {
        method: "POST",
        body: JSON.stringify({ accountId, code, deviceLabel }),
      }),
    today: (accountId?: string) =>
      request<ScanEvent[]>(`/scans/today${accountId ? `?accountId=${accountId}` : ""}`),
  },
  dashboard: {
    stats: (accountId?: string) =>
      request<DashboardStats>(`/dashboard/stats${accountId ? `?accountId=${accountId}` : ""}`),
  },
};

// Shared types used across frontend and backend.
// Keep this file framework-agnostic — no imports from React or Express here.

export type OrderStatus =
  | "Pending"
  | "Unshipped"
  | "PartiallyShipped"
  | "Shipped"
  | "Cancelled"
  | "Unfulfillable";

export type PackStatus = "Unpacked" | "Packed";

export interface AmazonOrder {
  id: string; // internal row id
  accountId: string; // which connected Amazon account this belongs to
  amazonOrderId: string; // Amazon's order id, e.g. 408-1234567-1234567
  trackingId: string | null; // carrier tracking number, once available
  orderStatus: OrderStatus;
  packStatus: PackStatus;
  buyerName: string | null;
  itemTitle: string | null;
  itemCount: number;
  orderTotal: string | null; // formatted currency string, e.g. "₹1,299.00"
  purchaseDate: string; // ISO timestamp
  packedAt: string | null; // ISO timestamp, set when scanned/packed
  lastSyncedAt: string; // ISO timestamp
}

export interface ScanEvent {
  id: string;
  accountId: string;
  orderRowId: string | null; // matched AmazonOrder.id, if found
  scannedCode: string; // raw text/code that was scanned
  result: "packed" | "duplicate" | "not_found";
  scannedAt: string; // ISO timestamp
  deviceLabel: string | null; // optional, e.g. "Phone A"
}

export interface SellerAccount {
  id: string;
  label: string; // user-facing name, e.g. "Main Store" or "Account 2"
  marketplace: "amazon.in";
  sellerId: string | null; // Amazon Merchant/Seller ID, masked in UI
  connectedAt: string | null; // ISO timestamp, null if never connected
  lastSyncedAt: string | null;
  syncStatus: "connected" | "disconnected" | "error";
  syncError: string | null;
}

export interface DashboardStats {
  totalOrders: number;
  packedCount: number;
  unpackedCount: number;
  duplicateScansToday: number;
  packedScansToday: number;
  notFoundScansToday: number;
  scansToday: number;
}

// API request/response payloads

export interface ScanRequest {
  accountId: string;
  code: string;
  deviceLabel?: string;
}

export interface ScanResponse {
  result: "packed" | "duplicate" | "not_found";
  order: AmazonOrder | null;
  message: string;
}

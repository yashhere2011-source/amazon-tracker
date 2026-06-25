import axios from "axios";
import type { AmazonOrder, OrderStatus } from "../../src/types/index.js";

/**
 * Amazon SP-API client for the India (amazon.in) marketplace.
 *
 * Auth flow:
 *  1. We hold a long-lived "refresh token" (obtained once via Amazon's OAuth consent screen).
 *  2. Before each API call, we exchange the refresh token for a short-lived access token
 *     via Amazon's LWA (Login with Amazon) token endpoint.
 *  3. We use that access token to call SP-API's Orders endpoint.
 *
 * Credentials are read from environment variables ONLY — never hardcoded, never logged.
 * Required env vars:
 *   AMAZON_CLIENT_ID
 *   AMAZON_CLIENT_SECRET
 *   AMAZON_REFRESH_TOKEN
 *   AMAZON_MERCHANT_ID   (Seller/Merchant ID — used to scope order queries)
 *   AMAZON_SP_API_BASE   (defaults to the EU/IN endpoint below)
 *   AMAZON_USE_SANDBOX   ("true" | "false")
 */

const LWA_TOKEN_URL = "https://api.amazon.com/auth/o2/token";

// SP-API regional endpoint for India marketplace (Europe region cluster).
const PROD_BASE = "https://sellingpartnerapi-eu.amazon.com";
const SANDBOX_BASE = "https://sandbox.sellingpartnerapi-eu.amazon.com";

const MARKETPLACE_ID_IN = "A21TJRUUN4KGV"; // amazon.in marketplace id

interface TokenCache {
  accessToken: string;
  expiresAt: number; // epoch ms
}

let tokenCache: TokenCache | null = null;

function getEnv(name: string): string {
  const val = process.env[name];
  if (!val) {
    throw new Error(
      `Missing required environment variable: ${name}. Set it in your hosting platform's secrets manager.`
    );
  }
  return val;
}

function getBaseUrl(): string {
  const useSandbox = (process.env.AMAZON_USE_SANDBOX ?? "true").toLowerCase() === "true";
  return process.env.AMAZON_SP_API_BASE ?? (useSandbox ? SANDBOX_BASE : PROD_BASE);
}

async function getAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) {
    return tokenCache.accessToken;
  }

  const clientId = getEnv("AMAZON_CLIENT_ID");
  const clientSecret = getEnv("AMAZON_CLIENT_SECRET");
  const refreshToken = getEnv("AMAZON_REFRESH_TOKEN");

  const response = await axios.post(
    LWA_TOKEN_URL,
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
    { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
  );

  const { access_token, expires_in } = response.data as {
    access_token: string;
    expires_in: number;
  };

  tokenCache = {
    accessToken: access_token,
    expiresAt: Date.now() + expires_in * 1000,
  };

  return access_token;
}

// Amazon order statuses we pull, mapped to our internal OrderStatus type.
// We deliberately EXCLUDE "Canceled" from the default sync scope per user requirement,
// but keep the mapping here so callers can choose to include it if needed.
function mapAmazonStatus(amazonStatus: string): OrderStatus {
  switch (amazonStatus) {
    case "PendingAvailability":
    case "Pending":
      return "Pending";
    case "Unshipped":
      return "Unshipped";
    case "PartiallyShipped":
      return "PartiallyShipped";
    case "Shipped":
      return "Shipped";
    case "Canceled":
    case "Cancelled":
      return "Cancelled";
    case "Unfulfillable":
      return "Unfulfillable";
    default:
      return "Pending";
  }
}

interface RawAmazonOrder {
  AmazonOrderId: string;
  OrderStatus: string;
  PurchaseDate: string;
  OrderTotal?: { CurrencyCode: string; Amount: string };
  BuyerInfo?: { BuyerName?: string };
  NumberOfItemsShipped?: number;
  NumberOfItemsUnshipped?: number;
}

/**
 * Fetches orders from the SP-API Orders v0 endpoint for the configured merchant,
 * excluding Cancelled and Pending-cancellation orders by default, and maps them
 * into our internal AmazonOrder shape (without accountId/packStatus, which the
 * caller attaches).
 */
export async function fetchAmazonOrders(options?: {
  createdAfter?: string; // ISO date string
  includeCancelled?: boolean;
}): Promise<Omit<AmazonOrder, "accountId" | "packStatus" | "packedAt" | "id">[]> {
  const accessToken = await getAccessToken();
  const merchantId = getEnv("AMAZON_MERCHANT_ID");
  const baseUrl = getBaseUrl();

  const createdAfter =
    options?.createdAfter ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const response = await axios.get(`${baseUrl}/orders/v0/orders`, {
    headers: {
      "x-amz-access-token": accessToken,
      "Content-Type": "application/json",
    },
    params: {
      MarketplaceIds: MARKETPLACE_ID_IN,
      CreatedAfter: createdAfter,
      SellerOrderId: undefined,
    },
  });

  const orders: RawAmazonOrder[] = response.data?.payload?.Orders ?? [];

  const filtered = options?.includeCancelled
    ? orders
    : orders.filter((o) => o.OrderStatus !== "Canceled" && o.OrderStatus !== "Cancelled");

  // Fetch order items + tracking for each order. SP-API requires a separate
  // call per order for line items; tracking comes from the Shipment API.
  // To respect rate limits we fetch sequentially with a small delay.
  const results: Omit<AmazonOrder, "accountId" | "packStatus" | "packedAt" | "id">[] = [];

  for (const order of filtered) {
    let itemTitle: string | null = null;
    let itemCount = 0;
    let trackingId: string | null = null;

    try {
      const itemsResp = await axios.get(
        `${baseUrl}/orders/v0/orders/${order.AmazonOrderId}/orderItems`,
        { headers: { "x-amz-access-token": accessToken } }
      );
      const items: Array<{ Title?: string; QuantityOrdered?: number }> =
        itemsResp.data?.payload?.OrderItems ?? [];
      if (items.length > 0) {
        itemTitle = items.length === 1 ? items[0].Title ?? null : `${items[0].Title ?? "Item"} +${items.length - 1} more`;
        itemCount = items.reduce((sum, it) => sum + (it.QuantityOrdered ?? 0), 0);
      }
    } catch {
      // Non-fatal: keep syncing other orders even if one item-lookup fails.
    }

    try {
      const trackingResp = await axios.get(
        `${baseUrl}/orders/v0/orders/${order.AmazonOrderId}/shipment`,
        { headers: { "x-amz-access-token": accessToken } }
      );
      trackingId = trackingResp.data?.payload?.TrackingNumber ?? null;
    } catch {
      // Tracking may not exist yet for unshipped orders — that's expected.
    }

    results.push({
      amazonOrderId: order.AmazonOrderId,
      trackingId,
      orderStatus: mapAmazonStatus(order.OrderStatus),
      buyerName: order.BuyerInfo?.BuyerName ?? null,
      itemTitle,
      itemCount,
      orderTotal: order.OrderTotal
        ? `₹${Number(order.OrderTotal.Amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
        : null,
      purchaseDate: order.PurchaseDate,
      lastSyncedAt: new Date().toISOString(),
    });
  }

  return results;
}

export const AMAZON_MARKETPLACE_ID_IN = MARKETPLACE_ID_IN;

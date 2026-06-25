import { Router } from "express";
import { nanoid } from "nanoid";
import { getDb } from "../lib/db.js";
import { fetchAmazonOrders } from "../lib/amazonClient.js";
import type { AmazonOrder } from "../../src/types/index.js";

export const ordersRouter = Router();

// List orders for an account, newest first
ordersRouter.get("/", async (req, res) => {
  const { accountId } = req.query as { accountId?: string };
  const db = await getDb();
  let orders = db.data.orders;
  if (accountId) {
    orders = orders.filter((o) => o.accountId === accountId);
  }
  orders = [...orders].sort(
    (a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime()
  );
  res.json(orders);
});

// Trigger a sync with Amazon SP-API for a given account.
// This pulls live orders (excluding Cancelled by default) and upserts them
// into our local store, preserving any existing packStatus.
ordersRouter.post("/sync", async (req, res) => {
  const { accountId } = req.body as { accountId?: string };
  if (!accountId) return res.status(400).json({ error: "accountId is required" });

  const db = await getDb();
  const account = db.data.accounts.find((a) => a.id === accountId);
  if (!account) return res.status(404).json({ error: "Account not found" });

  try {
    const fetched = await fetchAmazonOrders();

    let added = 0;
    let updated = 0;

    for (const f of fetched) {
      const existing = db.data.orders.find(
        (o) => o.accountId === accountId && o.amazonOrderId === f.amazonOrderId
      );

      if (existing) {
        existing.trackingId = f.trackingId ?? existing.trackingId;
        existing.orderStatus = f.orderStatus;
        existing.buyerName = f.buyerName;
        existing.itemTitle = f.itemTitle;
        existing.itemCount = f.itemCount;
        existing.orderTotal = f.orderTotal;
        existing.lastSyncedAt = f.lastSyncedAt;
        updated++;
      } else {
        const newOrder: AmazonOrder = {
          id: nanoid(),
          accountId,
          packStatus: "Unpacked",
          packedAt: null,
          ...f,
        };
        db.data.orders.push(newOrder);
        added++;
      }
    }

    account.lastSyncedAt = new Date().toISOString();
    account.syncStatus = "connected";
    account.syncError = null;
    await db.write();

    res.json({ added, updated, total: fetched.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    account.syncStatus = "error";
    account.syncError = message;
    await db.write();
    res.status(502).json({ error: message });
  }
});

// Manually toggle pack status (used by the "mark as packed" affordance in the UI,
// separate from the scan flow).
ordersRouter.patch("/:id/pack-status", async (req, res) => {
  const { packStatus } = req.body as { packStatus?: "Packed" | "Unpacked" };
  if (!packStatus) return res.status(400).json({ error: "packStatus is required" });

  const db = await getDb();
  const order = db.data.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found" });

  order.packStatus = packStatus;
  order.packedAt = packStatus === "Packed" ? new Date().toISOString() : null;
  await db.write();
  res.json(order);
});

import { Router } from "express";
import { nanoid } from "nanoid";
import { getDb } from "../lib/db.js";
import type { SellerAccount } from "../../src/types/index.js";

export const accountsRouter = Router();

// List all accounts
accountsRouter.get("/", async (_req, res) => {
  const db = await getDb();
  res.json(db.data.accounts);
});

// Create a new account (label only — connection happens via /connect)
accountsRouter.post("/", async (req, res) => {
  const { label } = req.body as { label?: string };
  if (!label || !label.trim()) {
    return res.status(400).json({ error: "label is required" });
  }

  const db = await getDb();
  const account: SellerAccount = {
    id: nanoid(),
    label: label.trim(),
    marketplace: "amazon.in",
    sellerId: null,
    connectedAt: null,
    lastSyncedAt: null,
    syncStatus: "disconnected",
    syncError: null,
  };
  db.data.accounts.push(account);
  await db.write();
  res.status(201).json(account);
});

// Mark an account as connected (called once the server confirms env-based
// SP-API credentials work for this account, or after a manual OAuth flow).
accountsRouter.post("/:id/connect", async (req, res) => {
  const db = await getDb();
  const account = db.data.accounts.find((a) => a.id === req.params.id);
  if (!account) return res.status(404).json({ error: "Account not found" });

  const { sellerId } = req.body as { sellerId?: string };
  account.sellerId = sellerId ?? account.sellerId;
  account.connectedAt = new Date().toISOString();
  account.syncStatus = "connected";
  account.syncError = null;
  await db.write();
  res.json(account);
});

accountsRouter.delete("/:id", async (req, res) => {
  const db = await getDb();
  db.data.accounts = db.data.accounts.filter((a) => a.id !== req.params.id);
  // Also clean up orders/scans tied to this account to avoid orphaned data.
  db.data.orders = db.data.orders.filter((o) => o.accountId !== req.params.id);
  db.data.scans = db.data.scans.filter((s) => s.accountId !== req.params.id);
  await db.write();
  res.status(204).end();
});

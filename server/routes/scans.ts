import { Router } from "express";
import { nanoid } from "nanoid";
import { getDb } from "../lib/db.js";
import type { ScanEvent, ScanResponse } from "../../src/types/index.js";

export const scansRouter = Router();

// Record a scan and run duplicate detection.
// Matching strategy: a scanned code matches an order if it equals the
// Amazon Order ID OR the tracking ID (covers either kind of barcode on the label).
scansRouter.post("/", async (req, res) => {
  const { accountId, code, deviceLabel } = req.body as {
    accountId?: string;
    code?: string;
    deviceLabel?: string;
  };

  if (!accountId || !code) {
    return res.status(400).json({ error: "accountId and code are required" });
  }

  const db = await getDb();
  const trimmedCode = code.trim();

  const order = db.data.orders.find(
    (o) =>
      o.accountId === accountId &&
      (o.amazonOrderId === trimmedCode || o.trackingId === trimmedCode)
  );

  let result: ScanEvent["result"];
  let message: string;

  if (!order) {
    result = "not_found";
    message = "No matching order found for this code.";
  } else if (order.packStatus === "Packed") {
    result = "duplicate";
    message = `Already packed — Order ${order.amazonOrderId}`;
  } else {
    order.packStatus = "Packed";
    order.packedAt = new Date().toISOString();
    result = "packed";
    message = `Marked as packed — Order ${order.amazonOrderId}`;
  }

  const scanEvent: ScanEvent = {
    id: nanoid(),
    accountId,
    orderRowId: order?.id ?? null,
    scannedCode: trimmedCode,
    result,
    scannedAt: new Date().toISOString(),
    deviceLabel: deviceLabel ?? null,
  };
  db.data.scans.push(scanEvent);
  await db.write();

  const response: ScanResponse = { result, order: order ?? null, message };
  res.json(response);
});

// Today's scans for an account (for the activity feed / dashboard)
scansRouter.get("/today", async (req, res) => {
  const { accountId } = req.query as { accountId?: string };
  const db = await getDb();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  let scans = db.data.scans.filter((s) => new Date(s.scannedAt) >= startOfToday);
  if (accountId) scans = scans.filter((s) => s.accountId === accountId);

  scans.sort((a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime());
  res.json(scans);
});

import { Router } from "express";
import { getDb } from "../lib/db.js";
import type { DashboardStats } from "../../src/types/index.js";

export const dashboardRouter = Router();

dashboardRouter.get("/stats", async (req, res) => {
  const { accountId } = req.query as { accountId?: string };
  const db = await getDb();

  const orders = accountId
    ? db.data.orders.filter((o) => o.accountId === accountId)
    : db.data.orders;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const scansToday = db.data.scans.filter(
    (s) =>
      new Date(s.scannedAt) >= startOfToday &&
      (!accountId || s.accountId === accountId)
  );

  const stats: DashboardStats = {
    totalOrders: orders.length,
    packedCount: orders.filter((o) => o.packStatus === "Packed").length,
    unpackedCount: orders.filter((o) => o.packStatus === "Unpacked").length,
    duplicateScansToday: scansToday.filter((s) => s.result === "duplicate").length,
    packedScansToday: scansToday.filter((s) => s.result === "packed").length,
    notFoundScansToday: scansToday.filter((s) => s.result === "not_found").length,
    scansToday: scansToday.length,
  };

  res.json(stats);
});

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { accountsRouter } from "./routes/accounts.js";
import { ordersRouter } from "./routes/orders.js";
import { scansRouter } from "./routes/scans.js";
import { dashboardRouter } from "./routes/dashboard.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT ?? 4000;

// In production, restrict CORS to your actual frontend domain(s) via the
// ALLOWED_ORIGINS env var (comma-separated). Falls back to allowing
// localhost dev servers when not set, so local development just works.
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
  : ["http://localhost:5173", "http://localhost:5174"];

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (curl, server-to-server health checks).
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json());

app.use("/api/accounts", accountsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/scans", scansRouter);
app.use("/api/dashboard", dashboardRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Clean error response for CORS rejections, instead of a generic 500.
app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err.message?.includes("not allowed by CORS")) {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  next(err);
});

app.listen(PORT, () => {
  console.log(`Order Scanner API listening on port ${PORT}`);
});

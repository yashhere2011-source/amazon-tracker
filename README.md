# PackCheck — Order Scanner & Duplicate Checker

A warehouse-floor tool for catching duplicate-packed Amazon orders before they
waste packaging material. Built for high-volume sellers (100–150+ orders/day)
who need a fast, unambiguous scan → pack → confirm workflow across multiple
phones and multiple Amazon seller accounts.

## How it works

- **Top half of the screen**: a live camera scanner (QR/barcode) pointed at
  the shipping label.
- **Bottom half**: a scrollable list of your Amazon orders, with status
  (Unpacked / Packed) and a manual pack toggle.
- **Scan an unpacked order** → it's marked "Packed" instantly, with a green
  flash and a confirmation beep.
- **Scan an already-packed order again** → a red full-screen flash, an
  urgent double-buzz sound, and a clear "ALREADY PACKED" message — so it's
  impossible to miss, even mid-rush.
- **Multiple phones, same account** → scans on one device show up on every
  other device within a few seconds (simple polling, no setup required).
- **Multiple Amazon seller accounts** → switch between them from the
  account picker in the top-right; each account's orders and scan history
  are completely separate.

## Project structure

```
order-scanner/
├── server/              # Backend API (Express)
│   ├── index.ts         # Server entry point
│   ├── lib/
│   │   ├── db.ts            # Data store (JSON file via lowdb)
│   │   └── amazonClient.ts  # Amazon SP-API client (OAuth + order fetching)
│   ├── routes/
│   │   ├── accounts.ts      # Seller account management
│   │   ├── orders.ts        # Order list + Amazon sync
│   │   ├── scans.ts         # Scan recording + duplicate detection
│   │   └── dashboard.ts     # Stats for the dashboard header
│   └── data/db.json     # Local data file (created automatically)
├── src/                 # Frontend (React + Vite + Tailwind v4)
│   ├── components/      # ScannerPane, OrderListPane, AccountSwitcher, StatsBar
│   ├── hooks/            # useBarcodeScanner (camera), usePolling (sync)
│   ├── lib/              # API client, sound effects, account context
│   └── types/            # Shared TypeScript types
└── .env.example          # Required environment variables (copy to .env)
```

## Running it locally

```bash
npm install
cp .env.example .env   # then fill in your Amazon SP-API credentials
npm run dev            # runs both the frontend (5173) and backend (4000)
```

Open `http://localhost:5173` in your browser. Note: most browsers only allow
camera access on `localhost` or over HTTPS — so to test the live scanner on
your phone over Wi-Fi, you'll want it deployed (see below) rather than
hitting your computer's local IP over plain HTTP.

## ⚠️ About the Amazon credentials

If you ever pasted real SP-API credentials (Client Secret, Refresh Token,
Merchant ID) into a chat tool, AI assistant, or a shared/public link —
**treat them as compromised and rotate them in Seller Central**, regardless
of what you build with them. Generate a fresh Client Secret and Refresh
Token before going to production.

Credentials always go into environment variables — `.env` locally (which is
git-ignored and never committed), and your hosting platform's encrypted
secrets manager in production. Never paste them into a chat window, a
shared doc, or commit them to a repository.

## Deploying it for real (Railway backend + Netlify frontend)

This app is split into two deployable pieces: a backend (Express API,
needs a persistent server) and a frontend (static React build, can go on
Netlify). They deploy separately and talk to each other over HTTPS.

### Step 1 — Push to GitHub
1. Create a new repo on GitHub (private is fine).
2. From this project folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```

### Step 2 — Deploy the backend on Railway
1. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from
   GitHub repo** → select your repo.
2. Railway will read `railway.json` automatically (already included in this
   project) and run `npm run start` — no build step needed for the backend.
3. Once deployed, go to **Settings → Networking** and click **Generate
   Domain** to get a public URL, e.g. `https://packcheck-backend.up.railway.app`.
4. Go to **Variables** and add:
   - `AMAZON_CLIENT_ID`
   - `AMAZON_CLIENT_SECRET`
   - `AMAZON_REFRESH_TOKEN`
   - `AMAZON_MERCHANT_ID`
   - `AMAZON_USE_SANDBOX` → `true` for now, `false` once you have production
     access
   - `ALLOWED_ORIGINS` → leave this for Step 4, once you know your Netlify
     URL
5. Test it: visit `https://your-railway-url.up.railway.app/api/health` in a
   browser — you should see `{"status":"ok",...}`.

### Step 3 — Deploy the frontend on Netlify
1. Go to [netlify.com](https://netlify.com) → **Add new site** → **Import an
   existing project** → connect the same GitHub repo.
2. Netlify will read `netlify.toml` automatically (build command and
   publish folder are already configured).
3. Before deploying, go to **Site configuration → Environment variables**
   and add:
   - `VITE_API_BASE` → your Railway URL **with `/api` on the end**, e.g.
     `https://packcheck-backend.up.railway.app/api`
4. Deploy. Netlify gives you a URL like `https://packcheck.netlify.app`
   (you can rename this in site settings, or attach a custom domain).

### Step 4 — Connect the two (CORS)
Now that you have your real Netlify URL, go back to **Railway → Variables**
and set:
```
ALLOWED_ORIGINS=https://packcheck.netlify.app
```
(Use your actual Netlify URL. Add multiple, comma-separated, if you have
more than one frontend URL — e.g. a custom domain plus the netlify.app one.)

Railway will redeploy automatically when you save the variable. Once that's
done, open your Netlify URL on your phone — it should load and talk to the
backend correctly.

### A note on the database
This app currently stores data in a local JSON file
(`server/data/db.json`) via a lightweight library called `lowdb`. That's
great for getting started, but Railway's filesystem is **not guaranteed to
persist** across redeploys — your scan history could reset when you push
updates.

Once you're happy with the app and ready to rely on it day-to-day, the next
step is to swap this for a real hosted database (e.g. a free
[Supabase](https://supabase.com) or [Neon](https://neon.tech) Postgres
database, which Railway can also host directly). All the database code is
isolated in `server/lib/db.ts`, so this swap doesn't require touching any
of the route logic — happy to do that upgrade with you when you're ready.

## Amazon SP-API notes

- The app currently syncs orders created in the last 30 days and excludes
  `Cancelled` orders automatically, per your requirement.
- Both **Order ID** and **Tracking ID** are pulled and either one can be
  scanned to match a package — useful since not every label barcode encodes
  the same field.
- Start in **Sandbox mode** (`AMAZON_USE_SANDBOX=true`) to test safely.
  Switch to production credentials and set it to `false` once Amazon
  approves your production access (this typically takes 1–2 weeks after
  you apply).

## What's intentionally simple right now (and easy to extend later)

- **Sync is manual/interval-based**, not a live webhook from Amazon. A
  "Sync" button plus periodic polling is reliable and simple; real-time
  push notifications from Amazon are possible but are a meaningfully bigger
  integration.
- **No login/auth system** — anyone with the link can use it. Fine for
  internal warehouse use on a private URL; let me know if you want a simple
  PIN/password gate added.
- **No CSV export yet** — flagged as a natural next step if you want daily
  scan reports for record-keeping.

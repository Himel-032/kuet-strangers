# CampusStrangers

Anonymous, text-only 1-on-1 random chat web app built for university campus students — engineered to run 100% free on **Vercel (Hobby)** and **Supabase (Free Tier)**.

## Privacy & Architecture Highlights

- **Zero accounts, zero cookies, zero IP logging, zero browser fingerprinting.**
- **Zero persistent chat storage:** Messages bypass Postgres completely and travel directly over ephemeral **Supabase Realtime Broadcast** channels (`room:<uuid>`), living only in React state memory and vanishing the instant either user leaves or closes the tab.
- **Single-channel connection budget:** Each browser tab holds **at most 1** Supabase Realtime channel at a time (`signal:<clientId>` while waiting, removed via `removeChannel()` before joining `room:<roomId>`), comfortably respecting the Supabase Free Tier 200 concurrent connection ceiling.
- **Serverless-safe matchmaking:** Atomic PL/pgSQL RPC (`public.match_stranger`) serialized with `pg_advisory_xact_lock` eliminates double-match race conditions, while serverless API routes notify waiting peers over HTTP REST (`channel.httpSend()`) without holding persistent WebSockets on Vercel.
- **One-line rebranding:** Edit `APP_CONFIG.brandName` in `lib/config.ts` (e.g., `"KUET Strangers"`).

---

## Step-by-Step Setup

### 1. Create a Free Supabase Project

1. Sign in to [supabase.com](https://supabase.com) and click **New project**.
2. Choose any organization, pick a region close to your campus, set a database password, and wait ~60 seconds for provisioning to finish.

### 2. Initialize the Database Schema

1. In your Supabase Dashboard, open **SQL Editor** from the left sidebar and click **New query**.
2. Open [`supabase/schema.sql`](./supabase/schema.sql), copy the entire file contents, paste into the SQL Editor, and click **Run**.
   - The script is **idempotent** (safe to re-run) and creates:
     - `public.waiting_queue` (RLS enabled, zero public policies)
     - `public.reports` (RLS enabled, zero public policies)
     - `public.match_stranger(...)` (`SECURITY DEFINER`, executable only by `service_role`)

### 3. Configure Your `.env` File (Only 3 Keys)

1. Copy `.env.example` to `.env` (or `.env.local`):
   ```bash
   cp .env.example .env
   ```
2. In your Supabase Dashboard, go to **Project Settings → Data API** (for the Project URL) and **Project Settings → API Keys**:
   - Paste your Project URL into `NEXT_PUBLIC_SUPABASE_URL`
   - Paste your Publishable key (`sb_publishable_...`) into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Paste your Secret key (`sb_secret_...`) into `SUPABASE_SECRET_KEY`

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklm.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxxxxxx
SUPABASE_SECRET_KEY=sb_secret_xxxxxxxxxxxxxxxxx
```

> **Security Note:** `.env`, `.env.local`, and `.env.*.local` are ignored by Git. `SUPABASE_SECRET_KEY` is guarded by `server-only` in `lib/supabase/admin.ts` so Next.js fails the build immediately if it is ever imported into client code.

### 4. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
*(If any of the 3 environment variables are missing, the UI displays a clean setup checklist screen instead of crashing.)*

### 5. Test Locally with 2 Browser Tabs

Because ephemeral identity (`clientId`, `gender`, `preference`) is stored strictly in per-tab `sessionStorage` (never `localStorage` or cookies):

1. Open **Tab 1** at `http://localhost:3000`, optionally select **Male** or **Female** (or leave unselected), and click **Start Chat**.
2. Open **Tab 2** at `http://localhost:3000` in the same browser window and click **Start Chat**.
3. Both tabs complete the `ready` / `ready_ack` handshake and enter a private memory-only room immediately.
4. Test typing indicators, message cooldowns, `Esc` / **Next** (`Confirm?` double-tap protection), **Report** (30s DB-backed cooldown), and closing a tab (`pagehide` cleanup).

### 6. Deploy to Vercel (Hobby Free Tier)

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Under **Environment Variables**, add the **exact same 3 keys**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
4. Click **Deploy**.

---

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

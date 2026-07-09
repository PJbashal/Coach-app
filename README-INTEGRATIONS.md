# Plates ↔ Strava — one-time setup (~5 minutes, free)

Plates can pull your runs, rides, swims, and other cardio from Strava and
award XP for them. Strava's OAuth requires a `client_secret` that must never
live inside the app, and Strava's API blocks direct browser calls (no CORS) —
so the connection goes through a tiny **Cloudflare Worker you own**. Free
tier, no server to maintain, and your Strava secret never touches your phone.

## Step 1 — Create a Strava API application (2 min)

1. Go to <https://www.strava.com/settings/api> (log in with your Strava account).
2. Fill in the form:
   - **Application Name**: `Plates` (anything works)
   - **Category**: Training
   - **Website**: anything, e.g. `https://example.com`
   - **Authorization Callback Domain**: your worker's domain from Step 2,
     e.g. `plates-strava.YOURNAME.workers.dev` — *no* `https://`, *no* path.
     (You can come back and set this after Step 2 tells you the domain.)
3. Note the **Client ID** and **Client Secret** it gives you.

## Step 2 — Deploy the worker (3 min)

1. Go to <https://dash.cloudflare.com> → **Workers & Pages** → **Create** →
   **Create Worker**. Give it a name like `plates-strava`, hit **Deploy**.
2. Click **Edit code**, delete the boilerplate, paste the entire contents of
   [`strava-worker.js`](strava-worker.js), then **Deploy**.
3. Back on the worker's page: **Settings → Variables and Secrets** → add two
   **secrets** (not plain-text vars):
   - `STRAVA_CLIENT_ID` → the Client ID from Step 1
   - `STRAVA_CLIENT_SECRET` → the Client Secret from Step 1
4. Copy the worker URL, e.g. `https://plates-strava.YOURNAME.workers.dev`.
5. If you skipped it in Step 1: put that domain (without `https://`) into the
   Strava app's **Authorization Callback Domain** field and save.

## Step 3 — Connect inside Plates (30 sec)

**In a browser (http/https):**
1. **Profile → Integrations → Strava**: paste the worker URL, tap
   **Connect Strava**, approve on Strava's consent screen.
2. You'll land back in Plates with a "Strava connected!" toast and an
   automatic first sync. After that, use **Sync now** whenever you like.

**In the native iOS app (or a file:// page):** the same Connect button
opens Strava in your browser; after you approve, the page shows a
**connect code** — copy it, switch back to Plates, and paste it into the
field that appeared under the Connect button. Same result, no redirect
needed.

## What syncs, and how it's stored

- The last ~30 activities per sync (kept to the newest 60): name, sport type,
  date, moving time, distance. **+15 XP per new activity.** Today's cardio
  shows up on the Today screen.
- OAuth tokens are stored **only in your browser's localStorage**, are
  **stripped from JSON backups** (same policy as your Anthropic API key), and
  Plates only ever requests the read-only `activity:read_all` scope.
- **Disconnect** (Profile → Integrations) removes the tokens instantly;
  already-synced activities stay. To revoke fully, also remove "Plates" at
  <https://www.strava.com/settings/apps>.

## Whoop / Garmin

Same architecture would work (the worker is the pattern), but Whoop's API
requires an approved developer account and Garmin's requires a commercial
program application — parked until/unless you get access. Strava covers
anything those devices record if you link them to Strava.

/**
 * Plates — Strava OAuth bridge (Cloudflare Worker)
 *
 * Why this exists: Strava's token exchange requires the app's client_secret,
 * which must never ship inside Plates' index.html, and Strava's REST API
 * doesn't send CORS headers, so a browser can't call it directly. This tiny
 * worker holds the secret and proxies the three calls Plates needs.
 *
 * Deploy (one time, ~5 minutes, free):
 *   1. Create a Strava API application at https://www.strava.com/settings/api
 *      - "Authorization Callback Domain" = your worker domain, e.g.
 *        plates-strava.YOURNAME.workers.dev   (no https://, no path)
 *   2. At https://dash.cloudflare.com → Workers → Create → paste this file.
 *   3. Worker → Settings → Variables and Secrets → add TWO secrets:
 *        STRAVA_CLIENT_ID      (from step 1)
 *        STRAVA_CLIENT_SECRET  (from step 1)
 *   4. In Plates: Profile → Integrations → paste the worker URL → Connect.
 *
 * Endpoints:
 *   GET  /auth?app=<plates-url>   → redirects to Strava's consent screen
 *   GET  /callback?code=&state=   → exchanges code, bounces back to Plates
 *                                   with tokens in the URL #fragment
 *   POST /refresh {refresh_token} → new access token (tokens expire ~6h)
 *   GET  /activities              → proxies /athlete/activities with CORS
 *                                   (send Authorization: Bearer <token>)
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    // ---- 1. Kick off OAuth. `app` is where to send the user back afterwards.
    if (url.pathname === "/auth") {
      const app = url.searchParams.get("app") || "";
      if (!/^https?:\/\//.test(app)) return json({ error: "missing ?app=<plates-url>" }, 400);
      const authorize = new URL("https://www.strava.com/oauth/authorize");
      authorize.searchParams.set("client_id", env.STRAVA_CLIENT_ID);
      authorize.searchParams.set("redirect_uri", `${url.origin}/callback`);
      authorize.searchParams.set("response_type", "code");
      authorize.searchParams.set("scope", "activity:read_all");
      authorize.searchParams.set("state", app);
      return Response.redirect(authorize.toString(), 302);
    }

    // ---- 2. Strava redirects here; trade the code for tokens, then bounce
    // back to Plates with the tokens in the #fragment (fragments never hit
    // servers or logs — same trick OAuth implicit flow used).
    if (url.pathname === "/callback") {
      const code = url.searchParams.get("code");
      const app = url.searchParams.get("state") || "";
      if (url.searchParams.get("error")) return Response.redirect(`${app}#strava_error=denied`, 302);
      if (!code || !/^https?:\/\//.test(app)) return json({ error: "bad callback" }, 400);

      const res = await fetch("https://www.strava.com/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: env.STRAVA_CLIENT_ID,
          client_secret: env.STRAVA_CLIENT_SECRET,
          code,
          grant_type: "authorization_code",
        }),
      });
      if (!res.ok) return Response.redirect(`${app}#strava_error=exchange_failed`, 302);
      const tok = await res.json();
      const payload = btoa(JSON.stringify({
        access_token: tok.access_token,
        refresh_token: tok.refresh_token,
        expires_at: tok.expires_at, // unix seconds
        athlete: tok.athlete ? `${tok.athlete.firstname || ""} ${tok.athlete.lastname || ""}`.trim() : "",
      }));
      return Response.redirect(`${app}#strava=${payload}`, 302);
    }

    // ---- 3. Access tokens die after ~6 hours; Plates posts the refresh
    // token here to get a fresh pair.
    if (url.pathname === "/refresh" && request.method === "POST") {
      const { refresh_token } = await request.json().catch(() => ({}));
      if (!refresh_token) return json({ error: "missing refresh_token" }, 400);
      const res = await fetch("https://www.strava.com/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: env.STRAVA_CLIENT_ID,
          client_secret: env.STRAVA_CLIENT_SECRET,
          refresh_token,
          grant_type: "refresh_token",
        }),
      });
      const tok = await res.json();
      return json(tok, res.status);
    }

    // ---- 4. CORS proxy for the one data call Plates makes.
    if (url.pathname === "/activities") {
      const auth = request.headers.get("Authorization") || "";
      if (!auth.startsWith("Bearer ")) return json({ error: "missing bearer token" }, 401);
      const per = Math.min(parseInt(url.searchParams.get("per_page") || "30", 10) || 30, 50);
      const res = await fetch(
        `https://www.strava.com/api/v3/athlete/activities?per_page=${per}`,
        { headers: { Authorization: auth } }
      );
      const body = await res.text();
      return new Response(body, {
        status: res.status,
        headers: { "Content-Type": "application/json", ...CORS },
      });
    }

    return json({ ok: true, service: "plates-strava-bridge", endpoints: ["/auth", "/callback", "/refresh", "/activities"] });
  },
};

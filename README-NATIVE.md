# Plates — Native iOS (Capacitor) + Apple Health

Plates is a single-file web app (`index.html`). This wraps it in a **native iOS app** using [Capacitor](https://capacitorjs.com), which unlocks **Apple Health** (writing finished workouts to HealthKit) and gives you a real app you can install on your iPhone.

> `index.html` still works on its own — double-click it, or open it in any browser. All the native code is feature-detected, so the browser version is unaffected. You only need the steps below to produce an installable iOS app.

---

## ⚠️ The one hard requirement: a Mac for the final build

Compiling an iOS app requires **Xcode, which only runs on macOS**. You're on Windows, so you have three options:

1. **Borrow/rent a Mac** (a friend's Mac, a [cloud Mac](https://www.macincloud.com), or an M-series Mac mini). Do the steps below once.
2. **Cloud CI build** — the included `.github/workflows/ios.yml` compiles the app on GitHub's free macOS runners (proves it builds). Installing on a *physical iPhone* still needs code signing (a free Apple ID works for 7-day dev builds via Xcode; a paid Apple Developer account, $99/yr, for longer).
3. **A managed service** like [Ionic Appflow](https://ionic.io/appflow) or [Codemagic](https://codemagic.io) builds + signs Capacitor apps in the cloud from your repo.

Everything in this repo is already configured so that on a Mac it's just `npm install` → add iOS → open → run.

---

## Prerequisites (on the Mac)

- **Node.js 18+** — `node -v`
- **Xcode 15+** from the Mac App Store, then run it once to accept the license
- **CocoaPods** — `sudo gem install cocoapods` (Capacitor uses it for native deps)
- **An Apple ID** (free is fine for installing on your own device for 7 days)

---

## Build steps

From this project folder:

```bash
# 1. Install JS dependencies (Capacitor + the HealthKit plugin)
npm install

# 2. Copy index.html into www/ and add the iOS platform (one time)
npm run cap:add:ios

# 3. Open the project in Xcode
npm run ios
```

In **Xcode**:

4. Select the **App** target → **Signing & Capabilities**:
   - Set **Team** to your Apple ID (Xcode → Settings → Accounts to add it).
   - Click **+ Capability** and add **HealthKit**.
5. Plug in your iPhone, select it as the run target, and press **▶ Run**.
   - First run on a device: on the iPhone, trust the developer profile under **Settings → General → VPN & Device Management**.
6. In the app: **Profile → Integrations → Apple Health → ON**, approve the permission prompt. Finished workouts now write to Apple Health.

### After you edit `index.html`

`index.html` is the source of truth. After any change, re-sync and rebuild:

```bash
npm run sync   # copies index.html -> www/ and runs `cap sync`
# then press Run in Xcode again
```

---

## Required Info.plist keys (HealthKit usage strings)

Adding the HealthKit capability in step 4 wires the entitlement. iOS also **requires** these usage-description strings or the app will crash when requesting Health access. Add them to `ios/App/App/Info.plist` (Xcode shows it as a friendly editor — add the two rows):

```xml
<key>NSHealthShareUsageDescription</key>
<string>Plates reads your bodyweight to personalize strength calculations.</string>
<key>NSHealthUpdateUsageDescription</key>
<string>Plates saves your finished workouts to Apple Health.</string>
```

---

## App icon & splash screen (optional but recommended)

Drop a 1024×1024 PNG at `resources/icon.png` and a `resources/splash.png` (2732×2732), then:

```bash
npm i -D @capacitor/assets
npx capacitor-assets generate --ios
```

---

## How the Health integration is wired

- `index.html` has a small `Health` bridge (search for **"NATIVE BRIDGE — Apple Health"**).
- It talks to [`cordova-plugin-health`](https://github.com/dariosalvi78/cordova-plugin-health), which Capacitor auto-includes. The plugin exposes `navigator.health` inside the native app.
- On **Finish Workout**, if Health sync is ON and we're running natively, the session is written as a strength-training workout.
- In a plain browser, `Health.isNative()` is `false`, so it's a no-op.

> ⚠️ **Validate on-device.** The exact HealthKit field mapping (`dataType` / `value` in `Health.saveWorkout`) can vary by plugin version and can't be tested from a desktop browser. If a write fails, check the Xcode console and adjust against the installed plugin's docs — it's intentionally isolated in one method.

---

## Strava / Whoop / Garmin (next step, not yet wired)

These use OAuth, and the token exchange needs a **client secret that can't safely live in the app**. The native app *can* run the OAuth login flow (`ASWebAuthenticationSession` + a custom URL scheme), but you still need a tiny **serverless function** (Cloudflare Workers / Vercel / Netlify, ~20 lines) to do the secret-side token exchange and refresh.

That's the only remaining piece that needs a backend. When you want it, the plan is:
1. Register the app with Strava/Whoop, get client ID + secret.
2. Add a custom URL scheme (e.g. `plates://oauth`) to `Info.plist`.
3. Deploy the token-exchange function.
4. Add a `Connectors` bridge in `index.html` mirroring the `Health` bridge.

---

## Project layout

```
index.html              ← the app (source of truth; edit this)
package.json            ← Capacitor deps + scripts
capacitor.config.json   ← appId, appName, webDir
scripts/sync-www.mjs    ← copies index.html → www/ (the one build step)
www/                    ← generated web bundle (git-ignored)
ios/                    ← generated native project (created by `cap add ios`)
.github/workflows/ios.yml ← cloud compile-check on macOS
```

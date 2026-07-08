# Plates → App Store: the complete checklist

Everything code-side is done. What's left is accounts, keys, and clicking
through Apple's process — in order, with time estimates. Items marked 🤖 are
ones Claude can help with or do once the blocking step before them is done.

## Phase 1 — Accounts (start here; has a waiting period)

- [ ] **1. Enroll in the Apple Developer Program** — $99/yr
      <https://developer.apple.com/programs/enroll/> with your Apple ID.
      Approval usually takes ~1 day. *Everything else waits on this.*
- [ ] **2. Push this repo to GitHub** (free account is fine, private repo OK)
      — needed for the no-Mac build pipeline. 🤖 can help set this up.

## Phase 2 — One-time signing setup (~30–45 min, no Mac needed)

Follow the numbered steps in the header of `.github/workflows/ios.yml` —
they produce exactly these seven GitHub secrets:

- [ ] 3. App Store Connect **API key** → `APPSTORE_KEY_ID`,
      `APPSTORE_ISSUER_ID`, `APPSTORE_PRIVATE_KEY`
- [ ] 4. **App record** in App Store Connect (bundle ID `com.pankajbashal.plates`)
- [ ] 5. **Distribution certificate** (openssl commands are in the workflow
      header; runs fine on Windows) → `BUILD_CERTIFICATE_BASE64`, `P12_PASSWORD`
- [ ] 6. **Provisioning profile** named `Plates_AppStore` →
      `PROVISIONING_PROFILE_BASE64`
- [ ] 7. `APPLE_TEAM_ID` from developer.apple.com → Membership

🤖 Claude can walk you through each command live — just ask.

## Phase 3 — First build on your phone (~1 hour, mostly waiting)

- [ ] 8. GitHub → Actions → **iOS build** → Run workflow → job `testflight`
- [ ] 9. When it appears in App Store Connect → TestFlight, add yourself as
      an internal tester and install via the TestFlight app on your iPhone
- [ ] 10. **Shake-out on device** (the things a desktop can't validate):
      - [ ] Apple Health permission prompt + a workout actually appears in Health
      - [ ] Barcode scanning with the live camera
      - [ ] AI meal photo (needs your Anthropic key in Profile)
      - [ ] General feel: 3D buttons, safe areas, keyboard behavior
      🤖 Report anything broken and Claude fixes it → re-run the workflow.

## Phase 4 — Listing (~1 hour)

- [ ] 11. Host `privacy-policy.html` — GitHub Pages: repo Settings → Pages →
      deploy from branch. Note the URL.
- [ ] 12. Take 5 screenshots on your iPhone (shot list in `STORE-LISTING.md`);
      6.7-inch device covers the requirement if that's your phone size
- [ ] 13. Fill App Store Connect using `STORE-LISTING.md` verbatim:
      description, keywords, category, privacy questionnaire
      ("Data Not Collected"), age rating (all No), review notes
- [ ] 14. Attach the TestFlight build to version 1.0 → **Submit for Review**

## Phase 5 — Review (~1–3 days typically)

- [ ] 15. If approved: choose manual or automatic release. 🎉
- [ ] 16. If rejected: paste the rejection into Claude — most first rejections
      are metadata fixes, not code.

## Known post-launch items (tracked, not blockers)

- Strava OAuth inside the native app needs a deep-link flow (web/Safari
  version works today) — fix once a TestFlight build exists to test on.
- Whoop/Garmin: blocked on their developer programs; Strava relays their
  data meanwhile.
- Leagues/social: needs a backend — revisit after launch traction.

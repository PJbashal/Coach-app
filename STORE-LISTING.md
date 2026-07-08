# Plates — App Store listing (copy-paste into App Store Connect)

## Name (30 chars max)
Plates — Workout Tracker

## Subtitle (30 chars max)
Lifting, nutrition & AI coach

## Category
Primary: Health & Fitness · Secondary: Lifestyle

## Price
Free

## Description
Plates is the hypertrophy tracker that makes getting stronger feel like a
game — without selling your data to do it.

LOG LIFTS IN SECONDS
• Smart set logger with plate math, warm-up ramps, RPE, and rest timer
• Auto-progression: Plates adjusts next session's targets from your last one
• Editable programs, or let the AI build one around your goals

EAT LIKE YOU TRAIN
• Calorie & macro rings with daily targets set from your body and goal
• Barcode scanner + food search (Open Food Facts, USDA)
• Snap a meal photo and let AI log it for you

STAY ON THE HOOK
• XP, levels, streaks with freezes, badges, and a weekly consistency rank
• Strength Score tracks your real progress per lift (e1RM)
• Daily rings for training, water, and food — close all three

YOUR AI COACH (bring your own key)
• Ask anything mid-workout, get programs written, physique feedback,
  daily check-ins and weekly reviews — powered by Claude, using your own
  API key. Everything works without one; the AI just makes it smarter.

CONNECTED, NOT COLLECTED
• Apple Health: workouts written automatically
• Strava: runs and rides sync in and earn XP
• No account. No ads. No analytics. Your data stays on your phone —
  export it anytime.

## Keywords (100 chars max)
workout,gym,lifting,hypertrophy,strength,tracker,macro,protein,streak,barbell,fitness,log

## Support URL
(your GitHub repo URL or email link page)

## Privacy Policy URL
(host privacy-policy.html — e.g. GitHub Pages URL)

## App Privacy questionnaire (App Store Connect → App Privacy)
- Data collection: **"Data Not Collected"** — true for every category.
  Plates has no backend; optional integrations are user-initiated,
  device-to-service calls (Anthropic, Strava, food databases, Apple Health).
- Camera: used for barcode scan / meal photos; images not stored/collected.

## Age rating questionnaire
All "No" — results in 4+.

## Export compliance
Uses only standard HTTPS → "exempt" (already declared in Info.plist via
ITSAppUsesNonExemptEncryption=false, so builds skip the question).

## Review notes (paste into "Notes for Review")
Plates works fully offline with no account. AI features are optional and
require the reviewer's own Anthropic API key; without one the app falls back
to built-in rule-based coaching, so all screens are reviewable as-is. Apple
Health integration writes strength workouts and reads body weight after the
standard permission prompt.

## Screenshots (need 6.7" and 6.5" sets; capture from TestFlight build)
Suggested five: 1) Today screen with session + rings, 2) set logger open with
plate math, 3) Stats with muscle heatmap, 4) Food diary with macros,
5) Profile with rank/level/badges.

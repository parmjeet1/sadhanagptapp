# SadhanaGPT — Mobile (Expo / React Native)

A React Native port of the SadhanaGPT web app, built with **Expo SDK 54 + expo-router + NativeWind**, matching the "Devotional Premium" design (saffron/gold/cream, EB Garamond + Plus Jakarta Sans).

## Run it (Expo preview)

```bash
cd mobile
npm install            # first time only (uses .npmrc legacy-peer-deps)
npx expo start         # starts Metro; press the option you want:
```

Then:
- **On your phone** — install **Expo Go** (App Store / Play Store), make sure the phone is on the same Wi‑Fi as this computer, and scan the QR code printed in the terminal.
- **Android emulator** — press `a` in the terminal (needs Android Studio).
- **iOS simulator** — press `i` (macOS only).
- If port 8081 is busy: `npx expo start --port 8090`.

### Previewing without a backend
The login screen has **"Enter as Student" / "as Counsellor"** buttons (dev bypass) that seed a mock user and drop you straight into the dashboards, so you can browse the whole UI even if the API on `:2424` isn't running. Real login (Email OTP) and API-backed data need the backend reachable — set it via env below.

## Configuration
Defaults live in `src/config.js` (mirroring the web TEST config). Override without editing code using `EXPO_PUBLIC_*` env vars, e.g. create `mobile/.env`:

```
EXPO_PUBLIC_API_BASE_URL=http://<your-lan-ip>:2424/api
EXPO_PUBLIC_GEMINI_API_KEY=...
EXPO_PUBLIC_IMAGE_URL=https://sadhanagpt.com
```
Note: on a physical device, `localhost` points at the phone — use your computer's LAN IP for the API.

## Project shape
- `app/` — expo-router screens, mirroring the web routes (`/`, `/onboarding`, `/student/*`, `/counsellor/*`, `/counsellor/mentee/[id]`, …).
- `src/components/` — `Screen`, `BottomNav`, `Icon` (Material Symbols → @expo/vector-icons adapter).
- `src/services/api.js` — axios + AsyncStorage (same endpoints/fields as web).
- `src/hooks/useUser.js` — auth/user context (replaces the web outlet context) with dev bypass.
- `src/theme.js`, `tailwind.config.js` — Devotional Premium tokens.
- `PORTING_GUIDE.md` — the web→RN conventions used.

## Known limitations (vs web)
- **Web push / service worker** — omitted (not applicable in RN; use `expo-notifications` for native push later).
- **Image upload** in Content Hub — disabled in Expo Go (needs `expo-image-picker` in a dev build); quote/YouTube/URL publishing works.
- **Google OAuth** — the button opens the web auth URL; a native flow would use `expo-auth-session`. Email OTP + dev bypass work today.
- **Charts** are static (no touch tooltip); **rich-text notes** use a plain multiline input.
- A few secondary links (notifications panel, report-settings, add-group) route to a themed "Coming soon" screen.

## Verify it builds
```bash
npx expo export --platform android   # bundles all screens via Metro (CI-friendly gate)
```

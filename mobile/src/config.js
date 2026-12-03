// Runtime config. Override any of these with EXPO_PUBLIC_* env vars (app.config / .env).
// Defaults point at the LIVE backend so the app fetches real data out of the box.

// Production has working login + registration. The new endpoints (marking-scheme,
// daily-score, etc.) 404 here until the backend/ package is deployed — the app falls
// back gracefully. (Vivek's Render fork has the endpoints but a broken login, so it's
// not usable as the app's backend.)
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://sadhanagpt.com/api";

export const AUTHORIZATION_KEY =
  process.env.EXPO_PUBLIC_AUTHORIZATION_KEY || "KESHAVDHIRTANARHARIRUPA";

// Free text-AI endpoint (same default as web aiService / VITE_AI_API_URL). No key needed.
export const AI_API_URL =
  process.env.EXPO_PUBLIC_AI_API_URL || "https://text.pollinations.ai";

export const IMAGE_URL =
  process.env.EXPO_PUBLIC_IMAGE_URL || "https://sadhanagpt.com";

export const GOOGLE_AUTH_URL =
  process.env.EXPO_PUBLIC_GOOGLE_AUTH_URL || "https://sadhanagpt.com/auth/google";

// What the in-app browser opens for Google login. This is the backend /auth/google route:
// the app appends ?redirect_uri=sadhanagpt://oauth-success and, once the backend honours it
// (docs/backend-google-login-mobile.patch), the login result comes back to the app.
// Alternative that needs the website change instead: https://sadhanagpt.com/?app=google
// (override with EXPO_PUBLIC_GOOGLE_LOGIN_URL; do not add redirect_uri in that case).
export const GOOGLE_LOGIN_URL =
  process.env.EXPO_PUBLIC_GOOGLE_LOGIN_URL || GOOGLE_AUTH_URL;

// Real login is used (Email OTP against the live backend). Set true only to browse
// the UI without a backend (injects a mock user; per-user API calls will 401).
export const DEV_LOGIN_BYPASS = false;

// The "</>" button on the dashboards opens the developer's own page (portfolio and social links).
export const DEVELOPER_PAGE_URL = "https://harshitagrawal.vercel.app/";

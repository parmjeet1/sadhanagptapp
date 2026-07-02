// Runtime config. Override any of these with EXPO_PUBLIC_* env vars (app.config / .env).
// Defaults point at the LIVE backend so the app fetches real data out of the box.

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://sadhanagpt.com/api";

export const AUTHORIZATION_KEY =
  process.env.EXPO_PUBLIC_AUTHORIZATION_KEY || "KESHAVDHIRTANARHARIRUPA";

export const GEMINI_API_KEY =
  process.env.EXPO_PUBLIC_GEMINI_API_KEY || "AIzaSyBHmDUf7eP9Vdm0NYENmaX49JWc_Fc9-JA";

export const IMAGE_URL =
  process.env.EXPO_PUBLIC_IMAGE_URL || "https://sadhanagpt.com";

export const GOOGLE_AUTH_URL =
  process.env.EXPO_PUBLIC_GOOGLE_AUTH_URL || "https://sadhanagpt.com/auth/google";

// Real login is used (Email OTP against the live backend). Set true only to browse
// the UI without a backend (injects a mock user; per-user API calls will 401).
export const DEV_LOGIN_BYPASS = false;

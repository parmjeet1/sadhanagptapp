import * as Linking from "expo-linking";
import { setUserDetails } from "./storage";

// The URL the backend must redirect to after Google auth so control returns to the app.
// Dev (Expo Go):  exp://<lan-ip>:8081/--/oauth-success
// Standalone:     sadhanagpt://oauth-success
export const getOAuthRedirectUri = () => Linking.createURL("oauth-success");

// Parse the `data` / `user` payload out of an OAuth callback URL, persist the user,
// and return { user, destination }. Mirrors the web GoogleCallback logic.
export const persistOAuthFromUrl = async (url) => {
  if (!url) return null;
  let raw = null;
  try {
    const parsed = Linking.parse(url);
    const qp = parsed.queryParams || {};
    raw = qp.data || qp.user || null;
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const decoded = JSON.parse(decodeURIComponent(String(raw)));
    const user = decoded.user || decoded;
    const merged = {
      ...user,
      google_id: user.google_id || user.id || user.sub,
      name: user.name || user.displayName,
      picture: user.picture || user.avatar_url,
    };
    await setUserDetails(merged);

    let destination = "/onboarding";
    if (merged.status === "existing_user" && merged.user_type) {
      destination = `/${merged.user_type}/dashboard`;
    } else if (merged.access_token && merged.user_type) {
      destination = `/${merged.user_type}/dashboard`;
    }
    return { user: merged, destination };
  } catch {
    return null;
  }
};

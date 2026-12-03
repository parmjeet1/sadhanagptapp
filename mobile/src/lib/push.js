import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { postRequest } from "../services/api";
import { getItem, setItem } from "./storage";

/**
 * Native push (FCM) registration. Everything is wrapped in try/catch: when Firebase
 * (google-services.json) is not configured, or in Expo Go, getDevicePushTokenAsync throws and we
 * simply degrade to the preference-only behaviour (the reminder flag is still saved server-side).
 */

const CHANNEL_ID = "default";
let handlerInstalled = false;

const post = (url, payload) =>
  new Promise((resolve) => {
    try {
      postRequest(url, payload, (response) => resolve(response?.data || null));
    } catch (e) {
      resolve(null);
    }
  });

/** Foreground display + Android channel. Safe to call multiple times. */
export function installNotificationHandler() {
  if (handlerInstalled) return;
  handlerInstalled = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === "android") {
      Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Reminders",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#dd7f22",
      }).catch(() => {});
    }
  } catch (e) {
    // ignore
  }
}

/** Returns the native device token string, or null if unavailable / permission denied. */
export async function getDeviceToken({ ask = true } = {}) {
  try {
    installNotificationHandler();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted" && ask) {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== "granted") return null;
    const res = await Notifications.getDevicePushTokenAsync();
    const token = typeof res?.data === "string" ? res.data : null;
    return token || null;
  } catch (e) {
    console.log("Push token unavailable:", e?.message);
    return null;
  }
}

/**
 * Enable push for the user: permission -> FCM token -> /update-fcm-token and
 * /update-reminder-preferences (with fcm_token). Always saves the reminder preference even when
 * no token could be obtained. Resolves { token, registered }.
 */
export async function registerForPush(userDetails, { ask = true, savePreference = true, extra = {} } = {}) {
  const uid = userDetails?.user_id;
  if (!uid) return { token: null, registered: false };
  let token = null;
  try {
    token = await getDeviceToken({ ask });
    if (token) {
      await post("/update-fcm-token", { user_id: uid, fcm_token: token });
      await setItem(`fcm_token_${uid}`, token);
    }
    if (savePreference) {
      const payload = { user_id: uid, reminder_enabled: true, reminder_status: 1, ...extra };
      if (token) payload.fcm_token = token;
      await post("/update-reminder-preferences", payload);
    }
    await setItem(`push_enabled_${uid}`, "true");
  } catch (e) {
    console.log("registerForPush failed:", e?.message);
  }
  return { token, registered: !!token };
}

/** Disable push: preference off + server-side unsubscribe (clears fcm_token). */
export async function unregisterPush(userDetails) {
  const uid = userDetails?.user_id;
  if (!uid) return;
  try {
    await setItem(`push_enabled_${uid}`, "false");
    await setItem(`fcm_token_${uid}`, "");
    await post("/update-reminder-preferences", { user_id: uid, reminder_enabled: false, reminder_status: 0 });
    await post("/notifications-unsubscribe", { user_id: uid });
  } catch (e) {
    // ignore
  }
}

/** Silent refresh on app start / dashboard load: only if the user already enabled push. */
export async function refreshPushTokenIfEnabled(userDetails) {
  const uid = userDetails?.user_id;
  if (!uid) return;
  try {
    const enabled = await getItem(`push_enabled_${uid}`);
    if (enabled !== "true") return;
    const token = await getDeviceToken({ ask: false });
    if (!token) return;
    const prev = await getItem(`fcm_token_${uid}`);
    if (prev === token) return;
    await post("/update-fcm-token", { user_id: uid, fcm_token: token });
    await setItem(`fcm_token_${uid}`, token);
  } catch (e) {
    // ignore
  }
}

/**
 * Call before clearing the session. Only clears the local token cache: the backend has no
 * "clear token only" route (/notifications-unsubscribe also turns the reminder preference off,
 * which logging out should not do), so the server keeps the last token until next login/refresh.
 */
export async function clearPushOnLogout(userDetails) {
  const uid = userDetails?.user_id;
  if (!uid) return;
  try {
    await setItem(`fcm_token_${uid}`, "");
  } catch (e) {
    // ignore
  }
}

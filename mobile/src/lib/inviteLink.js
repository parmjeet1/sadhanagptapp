import { Share } from "react-native";

// Invite link a counsellor shares with mentees so they join the counsellor's group.
// Mirrors web src/utils/inviteLink.js. Used by the Profile and Dashboard (analytics) screens.

// expo-clipboard is required lazily (like exportReport.js): if the installed binary does not include the native
// module, only "copy" falls back to the Share sheet instead of crashing the screen at import time.
const loadClipboard = () => {
  try {
    return require("expo-clipboard");
  } catch {
    return null;
  }
};

// RN has no global btoa(); small base64 encoder (ASCII ids) so the link matches the web `btoa(String(userId))`.
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const base64Encode = (input) => {
  const str = String(input);
  let out = "";
  for (let i = 0; i < str.length; i += 3) {
    const a = str.charCodeAt(i) & 0xff;
    const hasB = i + 1 < str.length;
    const hasC = i + 2 < str.length;
    const b = hasB ? str.charCodeAt(i + 1) & 0xff : 0;
    const c = hasC ? str.charCodeAt(i + 2) & 0xff : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    out += hasB ? B64[((b & 15) << 2) | (c >> 6)] : "=";
    out += hasC ? B64[c & 63] : "=";
  }
  return out;
};

export const buildInviteLink = (userId) => `https://sadhanagpt.com?ref=${base64Encode(userId)}`;

export const INVITE_SHARE_TEXT = "Hare Krishna! Please join my group on SadhanaGPT using this link:";

/** Copies the link. Returns true when copied (false when the clipboard module is missing or fails). */
export const copyInviteLink = async (link) => {
  try {
    const Clipboard = loadClipboard();
    if (!Clipboard?.setStringAsync) return false;
    await Clipboard.setStringAsync(link);
    return true;
  } catch {
    return false;
  }
};

/**
 * Opens the phone share sheet (WhatsApp, Telegram, ...).
 * Returns 'shared' | 'cancelled' | 'failed' ('unsupported' is kept for parity with web but never returned on native).
 */
export const shareInviteLink = async (link) => {
  try {
    const result = await Share.share(
      // iOS shows `url` as a separate item, so the link is also in the message for Android / WhatsApp.
      { title: "Join my group on SadhanaGPT", message: `${INVITE_SHARE_TEXT} ${link}`, url: link },
      { dialogTitle: "Join my group on SadhanaGPT" }
    );
    return result?.action === Share.dismissedAction ? "cancelled" : "shared";
  } catch {
    return "failed";
  }
};

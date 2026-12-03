import React, { useEffect, useState } from "react";
import { View, Text, Pressable, Image, ActivityIndicator } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import { MotiView } from "moti";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS } from "../src/theme";
import { GOOGLE_LOGIN_URL } from "../src/config";
import { getUserDetails, setItem, removeItem } from "../src/lib/storage";
import { postRequest } from "../src/services/api";
import { getOAuthRedirectUri, persistOAuthFromUrl } from "../src/lib/auth";

export default function Login() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [googleLoading, setGoogleLoading] = useState(false);

  const params = useLocalSearchParams();
  const [toast, setToast] = useState(null); // {message, type}
  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Capture referral link (?ref=BASE64_ENCODED_COUNSELLOR_ID), same as web Login.
  useEffect(() => {
    const ref = Array.isArray(params?.ref) ? params.ref[0] : params?.ref;
    if (!ref) return;
    (async () => {
      try {
        const counsellorId = globalThis.atob(String(ref));
        await postRequest("/verify-counsellor", { counsellor_id: counsellorId }, async (response) => {
          const data = response?.data;
          if (data?.status === 1) {
            await setItem("referred_counsellor_id", counsellorId);
            const msg = Array.isArray(data.message) ? data.message[0] : data.message;
            showToast(msg || "Referral applied successfully!", "success");
          } else {
            await removeItem("referred_counsellor_id");
            const msg = Array.isArray(data?.message) ? data.message[0] : data?.message || "Invalid referral link.";
            showToast(msg, "error");
          }
        });
      } catch (e) {
        await removeItem("referred_counsellor_id");
        showToast("Invalid referral link format.", "error");
      }
    })();
  }, [params?.ref]);

  useEffect(() => {
    (async () => {
      const u = await getUserDetails();
      // Already authenticated with at least an email/token (mirrors web Login).
      if (u?.access_token || u?.email) {
        if (u.user_type) {
          router.replace(u.access_token ? `/${u.user_type}/dashboard` : `/${u.user_type}/onboarding-step-2`);
          return;
        }
        router.replace("/onboarding");
        return;
      }
      setChecking(false);
    })();
  }, []);

  // Google login — mirrors the web GoogleButton redirect to GOOGLE_AUTH_URL, but on
  // mobile we round-trip through an auth session and persist the OAuth callback payload.
  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      const redirectUri = getOAuthRedirectUri();
      // The website entry (?app=google) adds redirect_uri itself; the backend URL needs it here.
      const sep = GOOGLE_LOGIN_URL.includes("?") ? "&" : "?";
      const authUrl = GOOGLE_LOGIN_URL.includes("app=google")
        ? GOOGLE_LOGIN_URL
        : `${GOOGLE_LOGIN_URL}${sep}redirect_uri=${encodeURIComponent(redirectUri)}`;
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
      if (result.type === "success" && result.url) {
        const persisted = await persistOAuthFromUrl(result.url);
        if (persisted?.destination) {
          router.replace(persisted.destination);
        } else {
          showToast("Google login did not complete. Please try again.", "error");
        }
      }
      // result.type "cancel"/"dismiss" = user closed the browser: nothing to report.
    } catch (e) {
      console.error("Google login failed", e);
      showToast("Could not start Google login. Check your connection and try again.", "error");
    } finally {
      setGoogleLoading(false);
    }
  };

  if (checking) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      {/* Cream/white gradient bg like web (from-[#f1f5f9] via-[#f8fafc] to-[#eef2f6]) */}
      <LinearGradient
        colors={["#f1f5f9", "#f8fafc", "#eef2f6"]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View className="flex-1 items-center justify-center px-6">
        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: "timing", duration: 700 }}
          className="items-center"
          style={{ width: "100%", maxWidth: 340 }}
        >
          {/* Logo — blue rounded square with white circle + blue check */}
          <View
            className="mb-8 items-center justify-center"
            style={{
              width: 88,
              height: 88,
              borderRadius: 30,
              backgroundColor: "#1a73e8",
              shadowColor: "#1a73e8",
              shadowOpacity: 0.25,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          >
            <View
              className="items-center justify-center"
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#ffffff" }}
            >
              <Icon name="check" size={24} color="#1a73e8" />
            </View>
          </View>

          <Text className="font-display text-display text-center" style={{ color: "#0f172a" }}>
            Hare Krishna
          </Text>
          <Text
            className="font-sans-medium text-body-lg text-center mt-3 mb-12"
            style={{ color: "#64748b" }}
          >
            Track your habits, stay consistent
          </Text>

          {/* Google button — white, gray border, rounded-full (matches web GoogleButton) */}
          <Pressable
            onPress={handleGoogleLogin}
            disabled={googleLoading}
            className="w-full flex-row items-center justify-center active:opacity-90"
            style={{
              backgroundColor: "#ffffff",
              borderWidth: 1,
              borderColor: "#d1d5db",
              borderRadius: 999,
              paddingVertical: 12,
              paddingHorizontal: 16,
              gap: 8,
              shadowColor: "#0f172a",
              shadowOpacity: 0.05,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            }}
          >
            <Image
              source={{ uri: "https://developers.google.com/identity/images/g-logo.png" }}
              style={{ width: 20, height: 20 }}
            />
            <Text className="font-sans-medium text-body-md" style={{ color: "#0f172a" }}>
              Continue with Google
            </Text>
          </Pressable>

          {googleLoading && (
            <View className="flex-row items-center mt-3" style={{ gap: 8 }}>
              <ActivityIndicator size="small" color="#1a73e8" />
              <Text className="font-sans-medium text-label-md" style={{ color: "#2563eb" }}>
                Redirecting…
              </Text>
            </View>
          )}

          {/* Divider */}
          <View className="w-full flex-row items-center my-6" style={{ gap: 12 }}>
            <View className="flex-1" style={{ height: 1, backgroundColor: "#e2e8f0" }} />
            <Text
              className="font-sans-bold text-label-sm"
              style={{ color: "#94a3b8", letterSpacing: 2 }}
            >
              OR
            </Text>
            <View className="flex-1" style={{ height: 1, backgroundColor: "#e2e8f0" }} />
          </View>

          {/* Login with Email — outlined blue button */}
          <Pressable
            onPress={() => router.push("/email-login")}
            className="w-full flex-row items-center justify-center active:opacity-90"
            style={{
              backgroundColor: "#ffffff",
              borderWidth: 2,
              borderColor: "#dbeafe",
              borderRadius: 16,
              paddingVertical: 16,
              paddingHorizontal: 24,
              gap: 12,
            }}
          >
            <Icon name="mail" size={20} color="#1a73e8" />
            <Text className="font-sans-bold text-body-md" style={{ color: "#1a73e8" }}>
              Login with Email
            </Text>
          </Pressable>

          {/* Create an account entry (preserved) */}
          <Pressable
            onPress={() => router.push("/email-login")}
            className="mt-4 active:opacity-70"
          >
            <Text
              className="text-center font-sans-medium text-label-md"
              style={{ color: "#64748b" }}
            >
              New here? <Text className="font-sans-bold" style={{ color: "#1a73e8" }}>Create an account</Text>
            </Text>
          </Pressable>

          {/* Footer note */}
          <View className="flex-row items-center mt-10" style={{ gap: 6 }}>
            <Icon name="lock" size={14} color="#94a3b8" />
            <Text className="font-sans-medium text-label-sm" style={{ color: "#94a3b8" }}>
              We never post without permission
            </Text>
          </View>
        </MotiView>
      </View>

      {toast && (
        <View
          className="absolute flex-row items-center self-center"
          style={{
            bottom: 40,
            gap: 8,
            borderRadius: 999,
            paddingHorizontal: 20,
            paddingVertical: 12,
            backgroundColor: toast.type === "error" ? "#fef2f2" : "#ecfdf5",
            borderWidth: 1,
            borderColor: toast.type === "error" ? "#fee2e2" : "#d1fae5",
          }}
        >
          <Icon
            name={toast.type === "error" ? "error" : "check_circle"}
            size={18}
            color={toast.type === "error" ? "#b91c1c" : "#16a34a"}
          />
          <Text
            className="font-sans-bold text-label-md"
            style={{ color: toast.type === "error" ? "#b91c1c" : "#15803d" }}
          >
            {toast.message}
          </Text>
        </View>
      )}
    </Screen>
  );
}

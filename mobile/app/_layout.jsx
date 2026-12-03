import "react-native-gesture-handler";
import "../global.css";

import React, { useEffect } from "react";
import { installNotificationHandler, refreshPushTokenIfEnabled } from "../src/lib/push";
import { getUserDetails } from "../src/lib/storage";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  EBGaramond_400Regular,
  EBGaramond_500Medium,
  EBGaramond_600SemiBold,
  EBGaramond_700Bold,
} from "@expo-google-fonts/eb-garamond";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";

// Safety net: expo-router renders this instead of letting an uncaught render/lifecycle error close the app.
export function ErrorBoundary({ error, retry }) {
  const goToDashboard = async () => {
    let target = "/";
    try {
      const u = await getUserDetails();
      if (u?.user_id) {
        const type = String(u.user_type || u.role || "").toLowerCase();
        target = type.includes("counsel") || type.includes("mentor") ? "/counsellor/dashboard" : "/student/dashboard";
      }
    } catch (e) {
      // fall back to "/"
    }
    try {
      router.replace(target);
    } catch (e) {
      try {
        retry && retry();
      } catch (e2) {
        // nothing else to do
      }
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: "#f8fafc", alignItems: "center", justifyContent: "center", padding: 28 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: "#e8f0fe", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
        <Text style={{ fontSize: 34, fontWeight: "800", color: "#1a73e8" }}>!</Text>
      </View>
      <Text style={{ fontSize: 22, fontWeight: "800", color: "#0f172a", marginBottom: 8, textAlign: "center" }}>Something went wrong</Text>
      <Text style={{ fontSize: 14, color: "#64748b", textAlign: "center", lineHeight: 20, marginBottom: 28 }}>
        We hit an unexpected problem. Please try again, or head back to your dashboard.
      </Text>
      <Pressable
        onPress={() => {
          try {
            retry && retry();
          } catch (e) {
            // ignore
          }
        }}
        style={{ alignSelf: "stretch", backgroundColor: "#1a73e8", borderRadius: 999, paddingVertical: 15, alignItems: "center", marginBottom: 12 }}
      >
        <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>Try again</Text>
      </Pressable>
      <Pressable
        onPress={goToDashboard}
        style={{ alignSelf: "stretch", backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#1a73e8", borderRadius: 999, paddingVertical: 14, alignItems: "center" }}
      >
        <Text style={{ color: "#1a73e8", fontSize: 15, fontWeight: "800" }}>Go to dashboard</Text>
      </Pressable>
      {__DEV__ && error?.message ? (
        <Text style={{ marginTop: 20, fontSize: 11, color: "#94a3b8", textAlign: "center" }}>{String(error.message)}</Text>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    EBGaramond_400Regular,
    EBGaramond_500Medium,
    EBGaramond_600SemiBold,
    EBGaramond_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    installNotificationHandler();
    getUserDetails()
      .then((u) => refreshPushTokenIfEnabled(u))
      .catch(() => {});
  }, []);

  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: "#fff8f5", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#1a73e8" size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#fff8f5" }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "#fff8f5" },
            animation: "fade",
          }}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

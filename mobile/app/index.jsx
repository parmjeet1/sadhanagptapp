import React, { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS, SAFFRON_GRADIENT } from "../src/theme";
import { getUserDetails } from "../src/lib/storage";

export default function Login() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      const u = await getUserDetails();
      if (u?.access_token && u?.user_type) {
        router.replace(`/${u.user_type}/dashboard`);
        return;
      }
      setChecking(false);
    })();
  }, []);

  if (checking) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <Icon name="filter_vintage" size={40} color={COLORS.primaryContainer} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <LinearGradient
        colors={["rgba(245,130,32,0.16)", "rgba(255,248,245,0)"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 360 }}
      />
      <View className="flex-1 items-center justify-center px-6">
        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: "timing", duration: 700 }}
          className="w-full max-w-sm items-center"
        >
          <View
            className="mb-10 h-24 w-24 items-center justify-center rounded-full border border-hairline bg-surface-container-lowest"
            style={{ shadowColor: "#2a1e16", shadowOpacity: 0.06, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}
          >
            <Icon name="filter_vintage" size={44} color={COLORS.primaryContainer} />
          </View>

          <Text className="font-display text-display text-tertiary text-center">Hare Krishna</Text>
          <Text className="font-body-lg text-body-lg text-on-surface-variant text-center mt-2 mb-12">
            Track your sadhana, stay consistent.
          </Text>

          {/* Email login — primary (and only) method */}
          <Pressable onPress={() => router.push("/email-login")} className="w-full active:opacity-90">
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ height: 56, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}
            >
              <Icon name="mail" size={20} color={COLORS.white} />
              <Text className="font-label-md text-label-md" style={{ color: COLORS.white }}>
                Login with Email
              </Text>
            </LinearGradient>
          </Pressable>

          <View className="mt-12 flex-row items-center gap-2">
            <Icon name="auto_awesome" size={14} color={COLORS.outline} />
            <Text className="font-label-sm text-label-sm text-outline">A sanctuary for your daily discipline</Text>
          </View>
        </MotiView>
      </View>
    </Screen>
  );
}

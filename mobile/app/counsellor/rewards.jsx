import React from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";

export default function UnderConstruction() {
  const router = useRouter();
  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-8">
        <MotiView
          from={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", damping: 15, stiffness: 200 }}
          className="mb-8 h-32 w-32 items-center justify-center rounded-full border border-hairline bg-surface-container-lowest"
          style={{ shadowColor: "#2a1e16", shadowOpacity: 0.08, shadowRadius: 30, shadowOffset: { width: 0, height: 12 }, elevation: 6 }}
        >
          <Icon name="yard" size={56} color={COLORS.primaryContainer} />
        </MotiView>
        <Text className="font-display text-display text-tertiary text-center mb-3">Coming Soon</Text>
        <Text className="font-body-md text-body-md text-on-surface-variant text-center mb-10">
          A sacred digital space for rewards is being prepared with care.
        </Text>
        <View className="w-full max-w-xs gap-3">
          <Pressable onPress={() => router.back()} className="active:opacity-90">
            <LinearGradient colors={SAFFRON_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 52, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
              <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>Go Back</Text>
            </LinearGradient>
          </Pressable>
          <Pressable onPress={() => router.replace("/counsellor/dashboard")} className="h-13 items-center justify-center rounded-full border border-hairline bg-surface-container-lowest py-3.5 active:opacity-80">
            <Text className="font-label-md text-label-md text-tertiary">Go Home</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

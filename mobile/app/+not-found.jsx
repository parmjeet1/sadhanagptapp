import React from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS } from "../src/theme";

// Graceful fallback for any not-yet-built / secondary route.
export default function NotFound() {
  const router = useRouter();
  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-8">
        <View className="mb-6 h-24 w-24 items-center justify-center rounded-full border border-hairline bg-surface-container-lowest">
          <Icon name="spa" size={44} color={COLORS.primaryContainer} />
        </View>
        <Text className="font-display text-headline-lg-mobile text-tertiary text-center mb-2">Coming soon</Text>
        <Text className="font-body-md text-body-md text-on-surface-variant text-center mb-8">
          This corner of the sanctuary is still being prepared.
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="rounded-full border border-hairline bg-surface-container-low px-6 py-3 active:opacity-80"
        >
          <Text className="font-label-md text-label-md text-tertiary">Go Back</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

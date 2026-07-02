import React from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Warm cream page background with optional top golden glow (Devotional Premium).
export default function Screen({ children, edges = ["top"], className = "" }) {
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: "#fff8f5" }}>
      <View className={`flex-1 bg-background ${className}`}>{children}</View>
    </SafeAreaView>
  );
}

import React from "react";
import { View, Pressable, Text } from "react-native";
import { useRouter, usePathname } from "expo-router";
import Icon from "./Icon";
import DraggableFloating from "./DraggableFloating";
import { COLORS } from "../theme";

const STUDENT_ITEMS = [
  { name: "Home", path: "/student/dashboard", icon: "home" },
  { name: "Analytics", path: "/student/analytics", icon: "analytics" },
  { name: "Hear & Read", path: "/student/inspiration", icon: "auto_stories" },
  { name: "Profile", path: "/student/profile", icon: "person" },
];

const COUNSELLOR_ITEMS = [
  { name: "My Sadhana", path: "/counsellor/dashboard", icon: "self_improvement" },
  { name: "Dashboard", path: "/counsellor/analytics", icon: "analytics" },
  { name: "Hear & Read", path: "/counsellor/add-content", icon: "auto_stories" },
  { name: "Profile", path: "/counsellor/profile", icon: "person" },
];

export default function BottomNav({ role = "student" }) {
  const router = useRouter();
  const pathname = usePathname();
  const items = role === "counsellor" ? COUNSELLOR_ITEMS : STUDENT_ITEMS;

  // Mirrors web SadhnaAssistantLauncher (floating mic above the nav) -> assistant chat screen.
  const assistantPath = role === "counsellor" ? "/counsellor/ai-chat" : "/student/ai-chat";
  const showAssistant = role === "counsellor" && pathname !== assistantPath; // student screens mount SadhnaAssistantLauncher themselves

  return (
    <>
    {showAssistant && (
      <DraggableFloating storageKey="sadhna-mic" style={{ position: "absolute", bottom: 188, right: 24, zIndex: 40, width: 68, height: 68 }}>
        <Pressable
          onPress={() => router.push(assistantPath)}
          accessibilityLabel="Open Sadhna Assistant"
          className="items-center justify-center active:opacity-90"
          style={{
            width: 68,
            height: 68,
            borderRadius: 34,
            backgroundColor: "#dd7f22",
            shadowColor: "#f97316",
            shadowOpacity: 0.4,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <Icon name="mic" size={30} color="#ffffff" />
        </Pressable>
      </DraggableFloating>
    )}
    <View
      className="absolute bottom-0 left-0 right-0 flex-row items-center justify-between border-t border-surface-container-high bg-surface-container-lowest px-6 pt-3 pb-6"
      style={{
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.05,
        shadowRadius: 40,
        elevation: 12,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
      }}
    >
      {items.map((item) => {
        const active = pathname === item.path;
        return (
          <Pressable
            key={item.name}
            onPress={() => router.push(item.path)}
            className="flex-col items-center px-4 py-1"
          >
            {/* Flat style to match the blue web nav: active = blue, inactive = slate; no pill */}
            <Icon name={item.icon} size={26} color={active ? COLORS.primary : COLORS.outline} />
            <Text
              className="text-label-sm mt-0.5"
              style={{ color: active ? COLORS.primary : COLORS.outline, fontWeight: "700" }}
            >
              {item.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
    </>
  );
}

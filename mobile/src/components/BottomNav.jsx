import React from "react";
import { View, Pressable, Text } from "react-native";
import { useRouter, usePathname } from "expo-router";
import Icon from "./Icon";
import { COLORS } from "../theme";

const STUDENT_ITEMS = [
  { name: "Home", path: "/student/dashboard", icon: "home" },
  { name: "Analytics", path: "/student/analytics", icon: "analytics" },
  { name: "Inspiration", path: "/student/inspiration", icon: "auto_stories" },
  { name: "Profile", path: "/student/profile", icon: "person" },
];

const COUNSELLOR_ITEMS = [
  { name: "My Sadhana", path: "/counsellor/dashboard", icon: "self_improvement" },
  { name: "Analytics", path: "/counsellor/analytics", icon: "analytics" },
  { name: "Inspiration", path: "/counsellor/add-content", icon: "auto_stories" },
  { name: "Profile", path: "/counsellor/profile", icon: "person" },
];

export default function BottomNav({ role = "student" }) {
  const router = useRouter();
  const pathname = usePathname();
  const items = role === "counsellor" ? COUNSELLOR_ITEMS : STUDENT_ITEMS;

  return (
    <View
      className="absolute bottom-0 left-0 right-0 flex-row items-center justify-around border-t border-hairline bg-surface px-4 pt-2 pb-6"
      style={{
        shadowColor: "#2a1e16",
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.05,
        shadowRadius: 30,
        elevation: 12,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
      }}
    >
      {items.map((item) => {
        const active = pathname === item.path;
        return (
          <Pressable
            key={item.name}
            onPress={() => router.push(item.path)}
            className={
              active
                ? "flex-col items-center rounded-full bg-primary-container px-5 py-1.5"
                : "flex-col items-center px-4 py-2"
            }
          >
            <Icon name={item.icon} size={24} color={active ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant} />
            <Text
              className="font-label-sm text-label-sm mt-0.5"
              style={{ color: active ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant }}
            >
              {item.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

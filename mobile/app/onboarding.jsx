import React from "react";
import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Svg, { Path } from "react-native-svg";
import { getUserDetails, setUserDetails } from "../src/lib/storage";

const BLUE = "#4285F4";

// Exact web SVGs reproduced with react-native-svg.
const StudentIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill={BLUE}>
    <Path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h8v2H4z" />
    <Path d="M19.41 12.59l2 2-6.59 6.59-2.83.83.83-2.83z" />
  </Svg>
);

const CounselorIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill={BLUE}>
    <Path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
  </Svg>
);

export default function RoleSelection() {
  const router = useRouter();

  const handleRoleSelect = async (role) => {
    const existing = await getUserDetails();
    await setUserDetails({ ...existing, user_type: role });
    router.push(`/${role}/onboarding-step-2`);
  };

  const Card = ({ role, IconEl, title, delay }) => (
    <MotiView
      from={{ opacity: 0, translateY: 14 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 500, delay }}
    >
      <Pressable
        onPress={() => handleRoleSelect(role)}
        className="w-full flex-col items-center justify-center active:opacity-95"
        style={({ pressed }) => ({
          marginBottom: 20,
          paddingVertical: 28,
          paddingHorizontal: 32,
          backgroundColor: "#ffffff",
          borderRadius: 16,
          borderWidth: 1,
          // Blue border on press mirrors the web hover:border-[#4285F4]
          borderColor: pressed ? "#4285F4" : "#edf2f7",
          shadowColor: "#000000",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
        })}
      >
        <View className="mb-3">
          <IconEl />
        </View>
        <Text className="font-sans-semibold text-body-lg" style={{ color: "#0f172a" }}>
          {title}
        </Text>
      </Pressable>
    </MotiView>
  );

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <View className="flex-1 items-center justify-center px-6" style={{ backgroundColor: "#ffffff" }}>
        <Text className="font-display text-headline-lg text-center mb-10" style={{ color: "#0f172a" }}>
          Tell us your role
        </Text>

        <View className="w-full" style={{ maxWidth: 384 }}>
          <Card role="student" IconEl={StudentIcon} title="I am a Student" delay={80} />
          <Card role="counsellor" IconEl={CounselorIcon} title="I am a Counselor" delay={200} />
        </View>
      </View>
    </SafeAreaView>
  );
}

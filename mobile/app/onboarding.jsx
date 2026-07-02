import React from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS } from "../src/theme";
import { getUserDetails, setUserDetails } from "../src/lib/storage";

export default function RoleSelection() {
  const router = useRouter();

  const handleRoleSelect = async (role) => {
    const existing = await getUserDetails();
    await setUserDetails({ ...existing, user_type: role });
    router.push(`/${role}/onboarding-step-2`);
  };

  const Card = ({ role, icon, title, subtitle, delay }) => (
    <MotiView
      from={{ opacity: 0, translateY: 14 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 500, delay }}
    >
      <Pressable
        onPress={() => handleRoleSelect(role)}
        className="mb-5 w-full flex-col items-center rounded-2xl border border-hairline bg-surface-container-lowest px-8 py-7 active:opacity-90"
        style={{ shadowColor: "#2a1e16", shadowOpacity: 0.05, shadowRadius: 30, shadowOffset: { width: 0, height: 10 }, elevation: 4 }}
      >
        <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-surface-container-low">
          <Icon name={icon} size={32} color={COLORS.primaryContainer} />
        </View>
        <Text className="font-serif-header text-headline-md text-tertiary">{title}</Text>
        <Text className="font-body-md text-label-sm text-outline mt-1">{subtitle}</Text>
      </Pressable>
    </MotiView>
  );

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="font-display text-headline-lg-mobile text-tertiary text-center mb-10">Tell us your path</Text>
        <View className="w-full max-w-sm">
          <Card role="student" icon="self_improvement" title="I am a Student" subtitle="Track my daily sadhana" delay={80} />
          <Card role="counsellor" icon="diversity_3" title="I am a Counsellor" subtitle="Mentor and guide devotees" delay={200} />
        </View>
      </View>
    </Screen>
  );
}

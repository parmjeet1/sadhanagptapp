import React, { useEffect } from "react";
import { View, Text } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { MotiView } from "moti";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS } from "../src/theme";
import { setUserDetails } from "../src/lib/storage";

// Handles OAuth deep-link return (sadhanagpt://oauth-success?data=...) when a backend is wired.
export default function OAuthSuccess() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    (async () => {
      const raw = params?.data || params?.user;
      if (raw) {
        try {
          const decoded = JSON.parse(decodeURIComponent(String(raw)));
          const user = decoded.user || decoded;
          await setUserDetails({
            ...user,
            google_id: user.google_id || user.id || user.sub,
            name: user.name || user.displayName,
            picture: user.picture || user.avatar_url,
          });
          if (user.status === "existing_user" && user.user_type) {
            router.replace(`/${user.user_type}/dashboard`);
            return;
          }
          router.replace("/onboarding");
          return;
        } catch {
          router.replace("/");
          return;
        }
      }
      router.replace("/");
    })();
  }, []);

  return (
    <Screen>
      <View className="flex-1 items-center justify-center">
        <MotiView
          from={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          transition={{ loop: true, type: "timing", duration: 800 }}
        >
          <Icon name="filter_vintage" size={48} color={COLORS.primaryContainer} />
        </MotiView>
        <Text className="font-serif-header text-headline-md text-tertiary mt-5">Finishing login…</Text>
        <Text className="font-body-md text-label-sm text-outline mt-1">Preparing your sanctuary</Text>
      </View>
    </Screen>
  );
}

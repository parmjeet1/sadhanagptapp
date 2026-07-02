import React, { useState, useEffect } from "react";
import { View, Text, Pressable, Image, FlatList } from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

export default function IrregularMentees() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [irregularMentees, setIrregularMentees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchIrregularMentees = () => {
    setIsLoading(true);
    getRequest("/irregular-mentees", { user_id: userDetails.user_id }, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        setIrregularMentees(res.data || []);
      } else {
        setError(res?.message || "Failed to fetch irregular mentees");
      }
      setIsLoading(false);
    });
  };

  useEffect(() => {
    if (!userDetails?.user_id) return;
    fetchIrregularMentees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  // ---- Mentee card ----
  const renderItem = ({ item: mentee, index }) => (
    <MotiView
      from={{ opacity: 0, translateX: -20 }}
      animate={{ opacity: 1, translateX: 0 }}
      transition={{ type: "timing", duration: 300, delay: index * 50 }}
    >
      <Pressable
        onPress={() => router.push(`/counsellor/mentee/${mentee.user_id}`)}
        className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 flex-row items-center gap-4 active:opacity-90"
        style={{
          shadowColor: "#2a1e16",
          shadowOpacity: 0.05,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
        }}
      >
        {/* Avatar with pulsing error dot */}
        <View className="relative">
          <View className="w-14 h-14 rounded-xl overflow-hidden border border-hairline">
            <Image
              source={{
                uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  mentee.name || ""
                )}&background=random`,
              }}
              className="w-full h-full"
              resizeMode="cover"
            />
          </View>
          <MotiView
            from={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            transition={{ type: "timing", duration: 900, loop: true }}
            className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full border-2"
            style={{
              backgroundColor: COLORS.error,
              borderColor: COLORS.surfaceContainerLowest,
            }}
          />
        </View>

        {/* Name + reason pill */}
        <View className="flex-1 min-w-0">
          <Text
            className="font-headline-md text-body-md text-on-surface"
            numberOfLines={1}
          >
            {mentee.name}
          </Text>
          <View className="flex-row mt-1">
            <View
              className="rounded-full px-2.5 py-0.5 self-start"
              style={{
                backgroundColor: COLORS.errorContainer,
                borderWidth: 1,
                borderColor: "rgba(186,26,26,0.2)",
              }}
            >
              <Text
                className="font-label-sm"
                style={{
                  color: COLORS.onErrorContainer,
                  fontSize: 10,
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                }}
              >
                {mentee.irregularity_reason || "Needs Attention"}
              </Text>
            </View>
          </View>
        </View>

        <Icon name="chevron_right" size={24} color={COLORS.outline} />
      </Pressable>
    </MotiView>
  );

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="w-full flex-row justify-between items-center px-6 py-4 bg-surface border-b border-hairline">
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => router.back()}
              className="w-10 h-10 items-center justify-center active:opacity-80"
            >
              <Icon name="arrow_back" size={24} color={COLORS.primary} />
            </Pressable>
            <View className="flex-col">
              <Text className="font-serif-header text-headline-md-mobile text-tertiary">
                Needs Attention
              </Text>
              <Text className="font-label-sm text-label-sm text-outline">
                {irregularMentees.length}{" "}
                {irregularMentees.length === 1 ? "Mentee" : "Mentees"} with
                irregular patterns
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.push("/counsellor/notifications")}
            className="w-10 h-10 items-center justify-center active:opacity-80"
          >
            <Icon name="notifications" size={24} color={COLORS.primary} />
          </Pressable>
        </View>

        {/* Body */}
        {isLoading ? (
          // Loading state
          <MotiView
            from={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 items-center justify-center px-8"
          >
            <MotiView
              from={{ rotate: "0deg" }}
              animate={{ rotate: "360deg" }}
              transition={{ type: "timing", duration: 900, loop: true, repeatReverse: false }}
              className="w-12 h-12 rounded-full border-4"
              style={{
                borderColor: COLORS.primaryContainer,
                borderTopColor: "transparent",
              }}
            />
            <MotiView
              from={{ opacity: 0.5 }}
              animate={{ opacity: 1 }}
              transition={{ type: "timing", duration: 1000, loop: true }}
              className="mt-6"
            >
              <Text className="font-headline-md text-headline-md text-primary text-center">
                Reflecting on sadhana patterns…
              </Text>
            </MotiView>
          </MotiView>
        ) : irregularMentees.length > 0 ? (
          // List state
          <FlatList
            data={irregularMentees}
            keyExtractor={(item) => String(item.user_id)}
            renderItem={renderItem}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 24,
              paddingBottom: 112,
              gap: 16,
            }}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          // Empty state
          <MotiView
            from={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 items-center justify-center px-8"
          >
            <View className="w-32 h-32 mb-8 items-center justify-center">
              <View
                className="rounded-full p-6 bg-surface-container-lowest border border-hairline"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.1,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 6,
                }}
              >
                <Icon name="spa" size={60} color={COLORS.primary} />
                <View
                  className="absolute -bottom-2 -right-2 rounded-full w-10 h-10 items-center justify-center border-4"
                  style={{
                    backgroundColor: COLORS.secondary,
                    borderColor: COLORS.background,
                  }}
                >
                  <Icon name="check_circle" size={22} color={COLORS.white} />
                </View>
              </View>
            </View>
            <Text className="font-serif-header text-headline-lg-mobile text-primary mb-3 text-center">
              Everything's in harmony
            </Text>
            <Text className="font-body-md text-body-md text-on-surface-variant text-center max-w-xs">
              All your mentees are following their spiritual rhythm beautifully
              today.
            </Text>
          </MotiView>
        )}

        {/* Bottom Navigation */}
        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

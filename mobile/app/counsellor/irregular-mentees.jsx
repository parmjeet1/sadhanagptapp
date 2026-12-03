import React, { useState, useEffect } from "react";
import { View, Text, Pressable, Image, FlatList } from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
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

  // ---- Mentee card (matches web: avatar + pulsing red dot, name, red reason pill, chevron) ----
  const renderItem = ({ item: mentee, index }) => (
    <MotiView
      from={{ opacity: 0, translateX: -20 }}
      animate={{ opacity: 1, translateX: 0 }}
      transition={{ type: "timing", duration: 300, delay: index * 50 }}
    >
      <Pressable
        onPress={() => router.push(`/counsellor/mentee/${mentee.user_id}`)}
        className="bg-white rounded-[24px] p-5 border border-[#f9fafb] flex-row items-center gap-4 active:opacity-90"
        style={{
          shadowColor: "#0f172a",
          shadowOpacity: 0.05,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
        }}
      >
        {/* Avatar with pulsing red dot */}
        <View className="relative">
          <Image
            source={{
              uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(
                mentee.name || ""
              )}&background=random`,
            }}
            className="w-14 h-14 rounded-2xl border border-[#f3f4f6]"
            resizeMode="cover"
          />
          <MotiView
            from={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            transition={{ type: "timing", duration: 900, loop: true }}
            className="absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 border-white"
            style={{ backgroundColor: "#ef4444" }}
          />
        </View>

        {/* Name + reason pill */}
        <View className="flex-1 min-w-0">
          <Text className="font-sans-extrabold text-[16px] text-[#0f172a]" numberOfLines={1}>
            {mentee.name}
          </Text>
          <View className="flex-row flex-wrap gap-1.5 mt-1">
            <View className="rounded-full bg-[#fef2f2] px-2 py-0.5 self-start">
              <Text
                className="font-sans-extrabold text-[10px] text-[#dc2626]"
                style={{ textTransform: "uppercase", letterSpacing: -0.2 }}
              >
                {mentee.irregularity_reason || "Needs Attention"}
              </Text>
            </View>
          </View>
        </View>

        <Icon name="chevron_right" size={20} color="#d1d5db" />
      </Pressable>
    </MotiView>
  );

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-[#f8fafc]">
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pt-4 pb-6 bg-[#f8fafc]">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 items-center justify-center rounded-full bg-white active:opacity-80"
            style={{
              shadowColor: "#0f172a",
              shadowOpacity: 0.06,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            }}
          >
            <Icon name="chevron_left" size={24} color="#64748b" />
          </Pressable>
          <Text className="text-[20px] font-sans-extrabold text-[#0f172a]">
            Irregular Mentees
          </Text>
          <View className="w-10" />
        </View>

        <View className="px-6 flex-1">
          <Text
            className="text-[#9ca3af] font-sans-bold text-sm mb-6"
            style={{ textTransform: "uppercase", letterSpacing: 2 }}
          >
            Attention Required ({irregularMentees.length})
          </Text>

          {isLoading ? (
            // Loading state
            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 items-center justify-center py-20"
            >
              <MotiView
                from={{ rotate: "0deg" }}
                animate={{ rotate: "360deg" }}
                transition={{ type: "timing", duration: 900, loop: true, repeatReverse: false }}
                className="w-12 h-12 rounded-full border-4 mb-4"
                style={{ borderColor: "#dbeafe", borderTopColor: "#2563eb" }}
              />
              <Text className="text-[#9ca3af] font-sans-bold">Analyzing sadhana patterns...</Text>
            </MotiView>
          ) : irregularMentees.length > 0 ? (
            // List state
            <FlatList
              data={irregularMentees}
              keyExtractor={(item) => String(item.user_id)}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 112, gap: 16 }}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            // Empty state
            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 items-center justify-center py-20"
            >
              <View className="w-20 h-20 bg-[#f0fdf4] rounded-[32px] items-center justify-center mb-6">
                <Icon name="check" size={40} color="#22c55e" />
              </View>
              <Text className="text-lg font-sans-extrabold text-[#0f172a] mb-2">
                Everything's Perfect!
              </Text>
              <Text className="text-[#9ca3af] font-sans-bold px-10 text-center">
                All your mentees are consistent with their sadhana targets. Keep up the good work!
              </Text>
            </MotiView>
          )}
        </View>

        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

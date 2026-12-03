import React, { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { CounsellorArea, TabBar } from "../../src/reading-lecture/components/Areas";
import { ToastHost } from "../../src/reading-lecture/components/ui";
import useReadingLectureStore from "../../src/reading-lecture/useReadingLectureStore";
import useCounsellorTools from "../../src/reading-lecture/counsellor/useCounsellorTools";

// Web route /counsellor/reading = CounsellorReadingLivePage + CounsellorReadingLecturePageView: the counsellor's
// Reading, Hearing and Mentees Report page with REAL data. Opened by route only (not linked from the bottom nav).
export default function CounsellorReading() {
  const [tab, setTab] = useState("reading");
  const store = useReadingLectureStore(); // his own reading / lectures
  const tools = useCounsellorTools(); // his groups, editable lists, mentees report
  return (
    <Screen edges={["top"]}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 128 }}>
        <View className="px-6 pt-10 pb-4">
          <Text className="font-sans-extrabold" style={{ fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: "#0f172a" }}>
            Reading, Hearing &amp; Mentees
          </Text>
        </View>
        <View className="px-6 mb-5">
          <TabBar
            tabs={[["reading", "📖 Reading"], ["hearing", "🎧 Hearing"], ["mentees", "👥 Mentees Report"]]}
            value={tab}
            onChange={setTab}
          />
        </View>
        <View className="px-6">
          <CounsellorArea store={store} tools={tools} section={tab} />
        </View>
      </ScrollView>
      <BottomNav role="counsellor" />
      <ToastHost />
    </Screen>
  );
}

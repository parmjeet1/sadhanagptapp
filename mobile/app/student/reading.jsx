import React, { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { StudentArea, TabBar } from "../../src/reading-lecture/components/Areas";
import { ToastHost } from "../../src/reading-lecture/components/ui";
import useReadingLectureStore from "../../src/reading-lecture/useReadingLectureStore";

// Web route /student/reading = ReadingLectureLivePage + ReadingLecturePageView: the student's Reading & Hearing page
// with REAL data. Opened by route only (not linked from the bottom nav).
export default function StudentReading() {
  const [tab, setTab] = useState("reading");
  const store = useReadingLectureStore();
  return (
    <Screen edges={["top"]}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 128 }}>
        <View className="px-6 pt-10 pb-4">
          <Text className="font-sans-extrabold" style={{ fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: "#0f172a" }}>
            Reading &amp; Hearing
          </Text>
        </View>
        <View className="px-6 mb-5">
          <TabBar tabs={[["reading", "📖 Reading"], ["hearing", "🎧 Hearing"]]} value={tab} onChange={setTab} />
        </View>
        <View className="px-6">
          <StudentArea store={store} section={tab} />
        </View>
      </ScrollView>
      <BottomNav role="student" />
      <ToastHost />
    </Screen>
  );
}

import React, { useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Icon from "./Icon";
import MarksWindow from "./MarksWindow";
import DraggableFloating from "./DraggableFloating";

// Floating round "Marks" bubble (port of web DailyScoreIndicator). Tap -> popover card with
// earned / possible marks; second tap (or the card button) opens the MarksWindow (score, per-activity marks, schemes).
// Props: scoreData, isLoading, activityDate (YYYY-MM-DD), onSchemeChanged (refetch score), style.
export default function DailyScoreIndicator({ scoreData, isLoading, activityDate, onSchemeChanged, style }) {
  // "closed" -> "summary" (first tap) -> "window" (second tap)
  const [stage, setStage] = useState("closed");

  const percentage = Number(scoreData?.percentage) || 0;
  const earned = scoreData?.earnedMarks || 0;
  const max = scoreData?.maxMarks || 0;

  let color = "#ef4444";
  if (percentage >= 90) color = "#22c55e";
  else if (percentage >= 70) color = "#14b8a6";
  else if (percentage >= 50) color = "#f97316";

  const SIZE = 68;
  const stroke = 5;
  const radius = (SIZE - stroke) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, percentage)) / 100) * circumference;

  return (
    <DraggableFloating storageKey="marks" style={[{ position: "absolute", right: 24, bottom: 100, zIndex: 40, alignItems: "flex-end" }, style]}>
      {stage === "summary" && (
        <View style={{ marginBottom: 12, width: 224 }}>
          <View
            style={{
              backgroundColor: "#0f172a",
              borderRadius: 16,
              padding: 16,
              borderWidth: 1,
              borderColor: "rgba(55,65,81,0.8)",
            }}
          >
            <View
              className="flex-row items-center justify-between"
              style={{ borderBottomWidth: 1, borderBottomColor: "#1f2937", paddingBottom: 8, marginBottom: 12 }}
            >
              <Text style={{ color: "#d1d5db", fontWeight: "700", fontSize: 11, letterSpacing: 1, textTransform: "uppercase" }}>
                Sadhana Score
              </Text>
              <View style={{ backgroundColor: "#1e293b", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={{ color, fontWeight: "800", fontSize: 11 }}>{percentage}%</Text>
              </View>
            </View>
            <View className="flex-row items-center justify-between" style={{ marginBottom: 8 }}>
              <Text style={{ color: "#9ca3af", fontSize: 12, fontWeight: "500" }}>Earned Marks</Text>
              <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>{String(earned)}</Text>
            </View>
            <View className="flex-row items-center justify-between" style={{ marginBottom: 16 }}>
              <Text style={{ color: "#9ca3af", fontSize: 12, fontWeight: "500" }}>Possible Marks</Text>
              <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>{String(max)}</Text>
            </View>
            <Pressable
              onPress={() => {
                setStage("window");
              }}
              className="flex-row items-center justify-center active:opacity-90"
              style={{ backgroundColor: "#0d9488", borderRadius: 12, paddingVertical: 10, gap: 8 }}
            >
              <Icon name="description" size={16} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>Marks & Marking Scheme</Text>
            </Pressable>
          </View>
        </View>
      )}

      {stage === "window" && (
        <MarksWindow
          scoreData={scoreData}
          activityDate={activityDate}
          onClose={() => setStage("closed")}
          onChanged={onSchemeChanged}
        />
      )}

      <Pressable
        onPress={() => setStage((p) => (p === "closed" ? "summary" : "window"))}
        className="items-center justify-center active:opacity-90"
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          backgroundColor: "#fff",
          borderWidth: 1,
          borderColor: "#d1d5db",
          shadowColor: "#000",
          shadowOpacity: 0.12,
          shadowRadius: 15,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#3b82f6" />
        ) : (
          <>
            <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={radius} fill="none" stroke="#f3f4f6" strokeWidth={stroke} />
              <Circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                strokeLinecap="round"
                transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              />
            </Svg>
            <Text style={{ color, fontSize: 16, fontWeight: "900", lineHeight: 18 }}>{percentage}%</Text>
            <Text style={{ color: "#64748b", fontSize: 8, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: 2 }}>
              Marks
            </Text>
          </>
        )}
      </Pressable>
    </DraggableFloating>
  );
}

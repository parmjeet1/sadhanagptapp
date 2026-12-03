import React, { useMemo } from "react";
import { View, Text, Pressable, Modal, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "./Icon";
import ContributeButton from "./ContributeButton";

const CONFETTI_COLORS = ["#FFD700", "#a78bfa", "#60a5fa", "#f0abfc", "#34d399", "#fb923c"];

function Particle({ left, delay, color, height }) {
  return (
    <MotiView
      from={{ translateY: -10, opacity: 1 }}
      animate={{ translateY: height, opacity: 0 }}
      transition={{ type: "timing", duration: 3500, delay, loop: true, repeatReverse: false }}
      style={{ position: "absolute", left: `${left}%`, top: 0, width: 6, height: 6, borderRadius: 3, backgroundColor: color }}
    />
  );
}

// Full-screen celebration splash (port of web FirstRankSplash).
export default function FirstRankSplash({
  isVisible,
  studentName,
  score,
  rankText = "#1 Rank!",
  subtitle = "You've topped the leaderboard",
  onContinue,
}) {
  const height = Dimensions.get("window").height;
  const particles = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 2500,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      })),
    []
  );

  return (
    <Modal visible={!!isVisible} transparent animationType="fade" onRequestClose={onContinue} statusBarTranslucent>
      <LinearGradient
        colors={["#e0d7ff", "#c7d7ff", "#d4e4ff", "#f5e3ff", "#fff8e1"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, overflow: "hidden" }}
      >
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          {particles.map((p) => (
            <Particle key={p.id} left={p.left} delay={p.delay} color={p.color} height={height} />
          ))}
        </View>

        <MotiView
          from={{ opacity: 0, scale: 0.75, translateY: 50 }}
          animate={{ opacity: 1, scale: 1, translateY: 0 }}
          transition={{ type: "spring", damping: 20, stiffness: 180, delay: 100 }}
          style={{
            width: "100%",
            maxWidth: 384,
            backgroundColor: "rgba(255,255,255,0.7)",
            borderRadius: 28,
            borderWidth: 1.5,
            borderColor: "rgba(255,255,255,0.85)",
            padding: 28,
            shadowColor: "#a78bfa",
            shadowOpacity: 0.25,
            shadowRadius: 40,
            shadowOffset: { width: 0, height: 16 },
            elevation: 12,
          }}
        >
          <MotiView
            from={{ translateY: 0 }}
            animate={{ translateY: -8 }}
            transition={{ type: "timing", duration: 1500, loop: true }}
            style={{ alignItems: "center", marginBottom: 14 }}
          >
            <Text style={{ fontSize: 76, lineHeight: 90 }}>{"\u{1F451}"}</Text>
          </MotiView>

          <Text style={{ textAlign: "center", color: "#a78bfa", fontWeight: "900", fontSize: 11, letterSpacing: 2, textTransform: "uppercase", marginBottom: 6 }}>
            Achievement Unlocked
          </Text>
          <Text style={{ textAlign: "center", color: "#f59e0b", fontWeight: "900", fontSize: 44, lineHeight: 52, marginBottom: 6 }}>
            {rankText}
          </Text>
          <Text style={{ textAlign: "center", color: "#0f172a", fontWeight: "700", fontSize: 17, marginBottom: 2 }}>
            Congratulations, {studentName || "Devotee"}!
          </Text>
          <Text style={{ textAlign: "center", color: "#6b7280", fontWeight: "500", fontSize: 13, marginBottom: 20 }}>{subtitle}</Text>

          {score != null && (
            <View
              className="flex-row items-center self-center"
              style={{
                backgroundColor: "rgba(167,139,250,0.12)",
                borderWidth: 1,
                borderColor: "rgba(167,139,250,0.3)",
                borderRadius: 999,
                paddingHorizontal: 16,
                paddingVertical: 8,
                gap: 8,
                marginBottom: 22,
              }}
            >
              <Icon name="star" size={16} color="#f59e0b" />
              <Text style={{ color: "#7c3aed", fontWeight: "700", fontSize: 14 }}>{String(score)} pts</Text>
              <Text style={{ color: "#9ca3af", fontWeight: "500", fontSize: 12 }}>total score</Text>
            </View>
          )}

          <Pressable onPress={onContinue} className="active:opacity-90" style={{ borderRadius: 16, overflow: "hidden" }}>
            <LinearGradient
              colors={["#a78bfa", "#818cf8", "#60a5fa"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>Continue</Text>
              <Icon name="chevron_right" size={20} color="#fff" />
            </LinearGradient>
          </Pressable>

          {/* Support / Contribution Button */}
          <View style={{ marginTop: 12 }}>
            <ContributeButton variant="full" />
          </View>
        </MotiView>
      </LinearGradient>
    </Modal>
  );
}

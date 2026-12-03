import React from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import { Easing } from "react-native-reanimated";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import { COLORS } from "../../src/theme";

// Blue "Coming Soon" screen — ports blue-web-ref/src/pages/UnderConstruction.jsx:
// animated blue/purple/indigo blobs, a white medallion with a blue construction
// glyph + a rotating orange gear, then an outlined "Go Back" and a blue "Go Home".

// RN has no blur filter, so the decorative "blobs" are low-opacity tinted circles
// that gently drift/scale in a loop to echo the web's animate-blob keyframes.
function Blob({ color, style, delay = 0 }) {
  return (
    <MotiView
      from={{ translateY: 0, translateX: 0, scale: 1 }}
      animate={{ translateY: -14, translateX: 12, scale: 1.15 }}
      transition={{
        type: "timing",
        duration: 4000,
        loop: true,
        repeatReverse: true,
        delay,
        easing: Easing.inOut(Easing.ease),
      }}
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: 160,
          height: 160,
          borderRadius: 999,
          backgroundColor: color,
          opacity: 0.6,
        },
        style,
      ]}
    />
  );
}

export default function Rewards() {
  const router = useRouter();

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-6 overflow-hidden">
        {/* Decorative background blobs (blue / purple / indigo) */}
        <Blob color="#dbeafe" style={{ top: 40, left: 24 }} delay={0} />
        <Blob color="#f3e8ff" style={{ top: 80, right: 24 }} delay={2000} />
        <Blob color="#e0e7ff" style={{ bottom: 40, left: 64 }} delay={4000} />

        <View className="w-full max-w-sm items-center" style={{ marginTop: -60 }}>
          {/* Medallion */}
          <MotiView
            from={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", damping: 15, stiffness: 200 }}
            className="mb-8 h-32 w-32 items-center justify-center rounded-full bg-surface-container-lowest"
            style={{
              borderWidth: 6,
              borderColor: "#f1f5f9",
              shadowColor: "#0f172a",
              shadowOpacity: 0.15,
              shadowRadius: 30,
              shadowOffset: { width: 0, height: 14 },
              elevation: 10,
            }}
          >
            <Icon name="construction" size={60} color={COLORS.primary} />

            {/* Rotating orange gear */}
            <MotiView
              from={{ rotate: "0deg" }}
              animate={{ rotate: "360deg" }}
              transition={{
                type: "timing",
                duration: 8000,
                loop: true,
                repeatReverse: false,
                easing: Easing.linear,
              }}
              className="items-center justify-center rounded-full"
              style={{
                position: "absolute",
                top: -14,
                right: -14,
                height: 48,
                width: 48,
                backgroundColor: "#f97316",
                shadowColor: "#f97316",
                shadowOpacity: 0.4,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 4 },
                elevation: 6,
              }}
            >
              <Icon name="settings" size={26} color="#ffffff" />
            </MotiView>
          </MotiView>

          {/* Text */}
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 300, delay: 100 }}
            className="items-center"
          >
            <Text className="font-display text-tertiary text-center mb-3" style={{ fontSize: 28, letterSpacing: -0.5 }}>
              Coming Soon
            </Text>
          </MotiView>

          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 300, delay: 200 }}
          >
            <Text className="font-body-md text-body-md text-on-surface-variant text-center mb-10 px-2">
              We are currently working hard behind the scenes to build this feature. It will be
              available very soon!
            </Text>
          </MotiView>

          {/* Buttons */}
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 300, delay: 300 }}
            className="w-full flex-row justify-center gap-3 px-2"
          >
            <Pressable
              onPress={() => router.back()}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border-2 border-hairline bg-surface-container-lowest py-3.5 active:opacity-80"
              style={{
                shadowColor: "#0f172a",
                shadowOpacity: 0.05,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 2 },
                elevation: 2,
              }}
            >
              <Icon name="arrow_back" size={20} color={COLORS.secondary} />
              <Text className="font-sans-bold text-secondary" style={{ fontSize: 15 }}>
                Go Back
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.replace("/counsellor/dashboard")}
              className="flex-1 items-center justify-center rounded-xl py-3.5 active:opacity-90"
              style={{
                backgroundColor: COLORS.primary,
                shadowColor: COLORS.primary,
                shadowOpacity: 0.3,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 6 },
                elevation: 6,
              }}
            >
              <Text className="font-sans-bold text-white" style={{ fontSize: 15 }}>
                Go Home
              </Text>
            </Pressable>
          </MotiView>
        </View>
      </View>
    </Screen>
  );
}

import React from "react";
import { Pressable } from "react-native";
import { MotiView } from "moti";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, Circle } from "react-native-svg";
import DraggableFloating from "./DraggableFloating";

/**
 * Bird's Eye View floating button (blue bird) — port of web components/counsellor/BirdsEyeFab.jsx.
 * Shown on the mentor HOME screen only. 68px, draggable like the mic launcher, starts stacked above the
 * mic (mic bottom 188, this 276). Props: onClick (kept as the web prop name), onPress alias.
 */
export default function BirdsEyeFab({ onClick, onPress }) {
  const handle = onClick || onPress;
  return (
    <DraggableFloating storageKey="birds-eye" style={{ position: "absolute", bottom: 276, right: 24, zIndex: 40, width: 68, height: 68 }}>
      <MotiView
        from={{ scale: 1, opacity: 0.4 }}
        animate={{ scale: 1.6, opacity: 0 }}
        transition={{ type: "timing", duration: 1500, loop: true }}
        pointerEvents="none"
        style={{ position: "absolute", top: 0, left: 0, width: 68, height: 68, borderRadius: 34, backgroundColor: "#1a73e8" }}
      />
      <Pressable
        onPress={handle}
        accessibilityLabel="Bird's Eye View"
        className="active:opacity-90"
        style={{
          width: 68,
          height: 68,
          borderRadius: 34,
          shadowColor: "#3b82f6",
          shadowOpacity: 0.4,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}
      >
        <LinearGradient
          colors={["#1a73e8", "#4a9bff"]}
          start={{ x: 0, y: 1 }}
          end={{ x: 1, y: 0 }}
          style={{ width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center" }}
        >
          <MotiView
            from={{ translateY: 0 }}
            animate={{ translateY: -3 }}
            transition={{ type: "timing", duration: 1200, loop: true }}
          >
            <Svg width={38} height={38} viewBox="0 0 48 48" fill="none">
              <Path d="M27 25C25 17 19 11 11 9c1.6 4 2.4 8 2.8 13z" fill="#bcd6ff" />
              <Path d="M12 27L2.5 28.5 4.6 31.2 2.8 34.4 13 31.5z" fill="#e3edff" />
              <Path d="M10.5 28.5C14 22.5 24 21.5 32 23.4c3.6.9 6.4 2.1 8.6 3.9-2.8.9-5.4 2.6-8.6 4.6-6.6 4-15 3.6-21.5-3.4z" fill="#ffffff" />
              <Circle cx={35.2} cy={24} r={4.3} fill="#ffffff" />
              <Path d="M38.6 23.2L45.5 25l-6.9 2z" fill="#f6a623" />
              <Circle cx={36.4} cy={23.1} r={0.95} fill="#0d1b2a" />
              <Circle cx={36.7} cy={22.8} r={0.3} fill="#fff" />
              <Path d="M31.5 25.5C28.5 15.5 20 8 8.5 4.5c2.6 5 4.2 10.5 5.6 21z" fill="#e3edff" stroke="#ffffff" strokeWidth={1} strokeLinejoin="round" />
              <Path d="M27 23C24 16.5 18.5 11.5 12 8.6M22.5 24.5C21 19.5 17.5 15.5 13.5 13" stroke="#8fb8f5" strokeWidth={1} strokeLinecap="round" />
            </Svg>
          </MotiView>
        </LinearGradient>
      </Pressable>
    </DraggableFloating>
  );
}

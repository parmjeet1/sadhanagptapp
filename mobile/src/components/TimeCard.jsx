import React, { useEffect } from "react";
import { View, Text, Pressable } from "react-native";
import SmoothSlider from "./SmoothSlider";
import { COLORS } from "../theme";

const DEFAULT_MIN = 480;

// Accepts "HH:MM" (24h), "H:MM AM/PM", or minutes (number / numeric string). Returns minutes or null.
export function parseTimeValue(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return isFinite(v) ? Math.max(0, Math.min(1439, Math.round(v))) : null;
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?$/);
  if (m) {
    let h = Number(m[1]);
    const mi = Number(m[2]);
    if (m[3]) {
      const pm = m[3].toLowerCase() === "pm";
      h = (h % 12) + (pm ? 12 : 0);
    }
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }
  return null;
}

export const minutesToHHMM = (t) => {
  const x = Math.max(0, Math.min(1439, Math.round(t)));
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};

const readout = (t) => {
  const h = Math.floor(t / 60);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(t % 60).padStart(2, "0")} ${ampm}`;
};

/**
 * Reusable time card (mirrors the dashboard TIME activity card).
 * value: "HH:MM" 24h string or minutes. onChange(next) is called in the SAME format as `value`
 * ("HH:MM" string unless a number was passed, then minutes).
 */
export default function TimeCard({ value, onChange, label, disabled = false, style }) {
  const parsed = parseTimeValue(value);
  const mins = parsed == null ? DEFAULT_MIN : parsed;
  const numeric = typeof value === "number";
  // Seed an empty/invalid value with the displayed default so stored value matches the readout.
  useEffect(() => {
    if (parsed == null && !disabled && onChange) onChange(numeric ? DEFAULT_MIN : minutesToHHMM(DEFAULT_MIN));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed == null]);
  const emit = (t) => {
    const c = Math.max(0, Math.min(1439, t));
    if (onChange) onChange(numeric ? c : minutesToHHMM(c));
  };
  const stepBtn = (delta, text) => (
    <Pressable
      accessibilityLabel={`${delta > 0 ? "Add" : "Subtract"} 5 minutes`}
      disabled={disabled}
      onPress={() => emit(mins + delta)}
      hitSlop={6}
      style={{
        paddingHorizontal: 14,
        height: 34,
        borderRadius: 999,
        backgroundColor: COLORS.surfaceContainerLow,
        borderWidth: 1,
        borderColor: COLORS.hairline,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: "800", color: COLORS.primary }}>{text}</Text>
    </Pressable>
  );
  return (
    <View
      style={[
        {
          borderRadius: 16,
          borderWidth: 1,
          borderColor: COLORS.hairline,
          backgroundColor: COLORS.surfaceContainerLow,
          paddingHorizontal: 14,
          paddingVertical: 12,
          gap: 8,
          opacity: disabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      {!!label && (
        <Text style={{ fontSize: 11, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", color: COLORS.outline }}>
          {label}
        </Text>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        {stepBtn(-5, "-5m")}
        <Text style={{ fontSize: 32, fontWeight: "800", color: COLORS.primary }}>{readout(mins)}</Text>
        {stepBtn(5, "+5m")}
      </View>
      <View pointerEvents={disabled ? "none" : "auto"}>
        <SmoothSlider value={mins} max={1439} step={5} onChange={emit} />
      </View>
    </View>
  );
}

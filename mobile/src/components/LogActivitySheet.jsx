import React, { useState, useEffect } from "react";
import { View, Text, Pressable, TextInput, Modal, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "./Icon";
import { COLORS, SAFFRON_GRADIENT } from "../theme";

// --- Helpers ported verbatim from web ActivityCard (respecting its exact logic) --- //
const minutesToTime = (totalMinutes) => {
  let hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes.toString().padStart(2, "0")} ${ampm}`;
};

const minutesTo24HourTime = (totalMinutes) => {
  if (isNaN(totalMinutes) || totalMinutes == null) return "";
  const hours = Math.floor(totalMinutes / 60);
  const mins = Math.floor(totalMinutes % 60);
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
};

const timeToMinutesOffset = (timeStr) => {
  if (!timeStr || !timeStr.includes(":")) return 480;
  try {
    const parts = timeStr.trim().split(" ");
    const [hPart, mPart] = parts[0].split(":").map(Number);
    const period = parts[1] || (hPart >= 12 ? "PM" : "AM");
    let hours = hPart;
    if (period === "PM" && hours < 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    return hours * 60 + (mPart || 0);
  } catch (e) {
    return 480;
  }
};

const extractMax = (progStr, type) => {
  if (type === "TIME") return 1440;
  if (!progStr) return 1;
  const parts = progStr.split("/");
  if (parts.length === 2) return parseFloat(parts[1]) || 1;
  return 1;
};

const extractCurrent = (progStr, type) => {
  if (type === "TIME") {
    const parts = progStr.split("/");
    return timeToMinutesOffset(parts[0] || "");
  }
  if (!progStr) return 0;
  const parts = progStr.split("/");
  if (parts.length > 0) return parseFloat(parts[0]) || 0;
  return 0;
};

const extractSuffix = (progStr) => {
  if (!progStr) return "";
  const parts = progStr.split("/");
  if (parts.length === 2) {
    const suffixMatch = parts[1].trim().match(/[a-zA-Z]+$/);
    return suffixMatch ? suffixMatch[0] : "";
  }
  return "";
};

// LogActivitySheet — RN <Modal> bottom sheet to log daily progress for one activity.
// onSave(finalVal) posts /add-daily-report; parent handles refetch.
export default function LogActivitySheet({ isOpen, onClose, activity, onSave }) {
  const isBoolean = activity?.type === "YES/NO" || activity?.type === "boolean";
  const isTimeType = activity?.type === "TIME" || activity?.type === "time";

  const maxVal = activity ? extractMax(activity.progress, activity.type) : 1;
  const suffix = activity ? extractSuffix(activity.progress) : "";

  const initialCurrent = () => {
    if (!activity) return 0;
    const isCompleted = activity.status === "Completed";
    return isCompleted && !isTimeType ? maxVal : extractCurrent(activity.progress, activity.type);
  };

  const [currentVal, setCurrentVal] = useState(initialCurrent());
  const [timeText, setTimeText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Re-seed state whenever a new activity/day opens.
  useEffect(() => {
    if (isOpen && activity) {
      const seed = initialCurrent();
      setCurrentVal(seed);
      setTimeText(isTimeType ? minutesTo24HourTime(seed) : "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activity?.id, activity?.progress, activity?.status]);

  if (!activity) return null;

  const step = activity.type === "DURATION" ? 5 : 1;
  const clamp = (v) => Math.max(0, isTimeType ? Math.min(v, 1440) : v);

  const doSave = async (finalVal) => {
    setIsSubmitting(true);
    if (onSave) await onSave(finalVal);
    setIsSubmitting(false);
    onClose && onClose();
  };

  const parseTimeText = (val) => {
    // val is HH:MM (24-hour) -> total minutes offset (matches web <input type="time"> onChange)
    if (!val || !val.includes(":")) return null;
    const [h, m] = val.split(":").map(Number);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          onPress={onClose}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(59,46,37,0.4)" }}
        />
        <View
          className="bg-surface-container-lowest border border-hairline"
          style={{
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 12,
          }}
        >
          {/* Handle */}
          <Pressable onPress={onClose} style={{ paddingTop: 16, paddingBottom: 8, alignItems: "center" }}>
            <View style={{ width: 40, height: 6, borderRadius: 999, backgroundColor: COLORS.outlineVariant }} />
          </Pressable>

          <View style={{ paddingHorizontal: 24, paddingBottom: 32, gap: 20 }}>
            {/* Title */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: activity.iconChipColor || activity.iconBgColor || COLORS.primaryFixed,
                }}
              >
                <Icon name={activity.iconName || "self_improvement"} size={24} color={activity.iconSymbolColor || activity.iconColor || COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text className="font-headline-md text-headline-md text-on-surface" style={{ fontWeight: "700" }}>
                  {activity.title}
                </Text>
                <Text className="font-label-sm text-label-sm text-outline uppercase" style={{ letterSpacing: 1 }}>
                  {activity.type}
                </Text>
              </View>
            </View>

            {/* TIME: HH:MM text input */}
            {isTimeType ? (
              <View style={{ gap: 12 }}>
                <View
                  style={{
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: COLORS.hairline,
                    backgroundColor: COLORS.surfaceContainerLow,
                  }}
                >
                  <TextInput
                    value={timeText}
                    onChangeText={setTimeText}
                    placeholder="HH:MM"
                    placeholderTextColor={COLORS.outline}
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                    style={{ fontSize: 22, fontWeight: "800", letterSpacing: 4, textAlign: "center", color: COLORS.primary, paddingVertical: 16 }}
                  />
                </View>
                <Text className="font-label-sm text-label-sm text-outline" style={{ textAlign: "center" }}>
                  Enter time in 24-hour format (e.g. 05:30)
                </Text>
                <Pressable
                  onPress={() => {
                    const mins = parseTimeText(timeText);
                    if (mins == null) return;
                    setCurrentVal(mins);
                    doSave(mins);
                  }}
                  disabled={isSubmitting}
                  className="active:opacity-90"
                >
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ height: 56, borderRadius: 999, alignItems: "center", justifyContent: "center", opacity: isSubmitting ? 0.7 : 1 }}
                  >
                    {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Log Time</Text>}
                  </LinearGradient>
                </Pressable>
              </View>
            ) : isBoolean ? (
              /* YES/NO toggle -> count 1 / 0 */
              <View style={{ gap: 16 }}>
                <View
                  style={{
                    flexDirection: "row",
                    backgroundColor: COLORS.surfaceVariant,
                    borderRadius: 20,
                    padding: 4,
                    height: 60,
                  }}
                >
                  <Pressable
                    onPress={() => setCurrentVal(1)}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "row",
                      gap: 6,
                      borderRadius: 16,
                      backgroundColor: currentVal === 1 ? "#E8F5E9" : "transparent",
                    }}
                  >
                    {currentVal === 1 && <Icon name="check_circle" size={18} color="#2E7D32" />}
                    <Text style={{ fontWeight: "800", letterSpacing: 2, color: currentVal === 1 ? "#2E7D32" : COLORS.outline }}>YES</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setCurrentVal(0)}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "row",
                      gap: 6,
                      borderRadius: 16,
                      backgroundColor: currentVal === 0 ? "#ffdad6" : "transparent",
                    }}
                  >
                    {currentVal === 0 && <Icon name="cancel" size={18} color={COLORS.onErrorContainer} />}
                    <Text style={{ fontWeight: "800", letterSpacing: 2, color: currentVal === 0 ? COLORS.onErrorContainer : COLORS.outline }}>NO</Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => doSave(currentVal)} disabled={isSubmitting} className="active:opacity-90">
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ height: 56, borderRadius: 999, alignItems: "center", justifyContent: "center", opacity: isSubmitting ? 0.7 : 1 }}
                  >
                    {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Save</Text>}
                  </LinearGradient>
                </Pressable>
              </View>
            ) : (
              /* COUNT / DURATION: +/- stepper */
              <View style={{ gap: 20 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24 }}>
                  <Pressable
                    onPress={() => setCurrentVal((v) => clamp(v - step))}
                    disabled={currentVal <= 0}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: COLORS.hairline,
                      backgroundColor: COLORS.surfaceContainerLow,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: currentVal <= 0 ? 0.4 : 1,
                    }}
                    className="active:opacity-80"
                  >
                    <Icon name="remove" size={28} color={COLORS.primary} />
                  </Pressable>

                  <View style={{ alignItems: "center", minWidth: 100 }}>
                    <Text style={{ fontSize: 40, fontWeight: "900", color: COLORS.tertiary }}>{currentVal}</Text>
                    <Text className="font-label-sm text-label-sm text-outline">
                      {suffix || (activity.type === "DURATION" ? "min" : "")} / {maxVal}{suffix}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => setCurrentVal((v) => clamp(v + step))}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: COLORS.hairline,
                      backgroundColor: COLORS.surfaceContainerLow,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    className="active:opacity-80"
                  >
                    <Icon name="add" size={28} color={COLORS.primary} />
                  </Pressable>
                </View>

                <Pressable onPress={() => doSave(currentVal)} disabled={isSubmitting} className="active:opacity-90">
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ height: 56, borderRadius: 999, alignItems: "center", justifyContent: "center", opacity: isSubmitting ? 0.7 : 1 }}
                  >
                    {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Save Progress</Text>}
                  </LinearGradient>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

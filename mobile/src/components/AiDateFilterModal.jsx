import React, { useState, useEffect } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, Alert } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { COLORS } from "../theme";
import { collectAndRedirectToChatGPT } from "../services/aiDataCollectorService";
import { shareText } from "../lib/chatGptUtils";

const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const PRESETS = [
  { id: "TODAY", label: "Today", desc: "Single day performance", icon: "today" },
  { id: "LAST_7_DAYS", label: "7 Days", desc: "Past week trend", icon: "date_range" },
  { id: "MONTHLY", label: "Monthly", desc: "Current month / 30 days", icon: "calendar_month" },
  { id: "CUSTOM", label: "Custom Range", desc: "Select start & end date", icon: "tune" },
];

// Props mirror web: isOpen, onClose, title, subtitle, strategy, entityParams, onSuccess.
// strategy: BULK_MENTEES | SINGLE_STUDENT | PERSONAL_SADHANA | COUNSELLOR_ANALYTICS | CUSTOM_CALLBACK
// Custom dates are typed as YYYY-MM-DD (no native date picker dependency).
export default function AiDateFilterModal({
  isOpen,
  onClose,
  title = "Analyze with ChatGPT",
  subtitle = "Select date window to collect Sadhana metrics & launch ChatGPT",
  strategy = "BULK_MENTEES",
  entityParams = {},
  onSuccess,
}) {
  const [preset, setPreset] = useState("LAST_7_DAYS");
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return fmt(d);
  });
  const [customTo, setCustomTo] = useState(() => fmt(new Date()));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [parts, setParts] = useState(null); // multi-part prompts, user shares each one

  useEffect(() => {
    if (isOpen) {
      setIsSubmitting(false);
      setStatusMessage("");
      setParts(null);
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    if (preset === "CUSTOM" && (!customFrom || !customTo)) {
      Alert.alert("Dates required", "Please select both start and end dates for custom date range.");
      return;
    }
    if (preset === "CUSTOM" && (!dateRe.test(customFrom) || !dateRe.test(customTo))) {
      Alert.alert("Invalid date", "Use the format YYYY-MM-DD.");
      return;
    }
    if (preset === "CUSTOM" && customFrom > customTo) {
      Alert.alert("Invalid range", "Start date cannot be after end date.");
      return;
    }

    setIsSubmitting(true);
    setStatusMessage("Collecting sadhana metrics...");
    try {
      const result = await collectAndRedirectToChatGPT({
        strategy,
        preset,
        customFrom,
        customTo,
        entityParams,
        onStatusUpdate: (msg) => setStatusMessage(msg),
      });
      if (onSuccess) onSuccess();
      if (result?.mode === "parts") {
        setParts(result.parts);
        setIsSubmitting(false);
        return;
      }
      setTimeout(() => {
        setIsSubmitting(false);
        onClose && onClose();
      }, 500);
    } catch (err) {
      console.log("AI Modal collection error:", err?.message);
      setIsSubmitting(false);
      setStatusMessage("Error launching ChatGPT redirect");
    }
  };

  if (parts) {
    return (
      <BottomSheet visible={isOpen} onClose={onClose}>
        <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface }}>Send in {parts.length} parts</Text>
        <Text style={{ fontSize: 13, color: COLORS.onSurfaceVariant, lineHeight: 19 }}>
          The data is too large for one message. Share each part to ChatGPT in the SAME chat, in order. ChatGPT replies
          "Received part..." until the last part, then gives one combined analysis.
        </Text>
        {parts.map((p, i) => (
          <Pressable
            key={i}
            onPress={() => shareText(p)}
            style={{ backgroundColor: COLORS.primary, borderRadius: 999, paddingVertical: 14, alignItems: "center" }}
          >
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
              Share part {i + 1} of {parts.length}
            </Text>
          </Pressable>
        ))}
        <Pressable onPress={onClose} style={{ paddingVertical: 14, alignItems: "center" }}>
          <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Close</Text>
        </Pressable>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet visible={isOpen} onClose={onClose} dismissable={!isSubmitting}>
      <View>
        <Text style={{ fontSize: 24, fontWeight: "800", color: COLORS.onSurface }}>{title}</Text>
        <Text style={{ fontSize: 13, color: COLORS.onSurfaceVariant, marginTop: 4 }}>{subtitle}</Text>
      </View>

      <View style={{ gap: 12 }}>
        <Text
          style={{ fontSize: 12, fontWeight: "700", color: COLORS.onSurfaceVariant, textTransform: "uppercase", letterSpacing: 1 }}
        >
          Select Date Window
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {PRESETS.map((opt) => {
            const sel = preset === opt.id;
            return (
              <Pressable
                key={opt.id}
                disabled={isSubmitting}
                onPress={() => setPreset(opt.id)}
                style={{
                  width: "47%",
                  flexGrow: 1,
                  alignItems: "center",
                  padding: 16,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: sel ? COLORS.primary : "#f3f4f6",
                  backgroundColor: sel ? "#f0f7ff" : "#fff",
                }}
              >
                {sel && (
                  <View style={{ position: "absolute", top: 10, right: 10 }}>
                    <Icon name="check_circle" size={20} color={COLORS.primary} />
                  </View>
                )}
                <Icon name={opt.icon} size={26} color={sel ? COLORS.primary : COLORS.outline} />
                <Text style={{ fontSize: 15, fontWeight: "700", marginTop: 4, color: sel ? COLORS.onSurface : "#374151" }}>
                  {opt.label}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.outline, textAlign: "center", marginTop: 2 }}>{opt.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {preset === "CUSTOM" && (
        <View style={{ padding: 16, borderRadius: 16, backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#f1f5f9", gap: 12 }}>
          <Text
            style={{ fontSize: 12, fontWeight: "700", color: COLORS.onSurfaceVariant, textTransform: "uppercase", letterSpacing: 1 }}
          >
            Custom Date Range
          </Text>
          <View style={{ flexDirection: "row", gap: 12 }}>
            {[
              ["From Date", customFrom, setCustomFrom],
              ["To Date", customTo, setCustomTo],
            ].map(([lbl, val, set]) => (
              <View key={lbl} style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: COLORS.outline, marginBottom: 4 }}>{lbl}</Text>
                <TextInput
                  value={val}
                  onChangeText={set}
                  editable={!isSubmitting}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outline}
                  maxLength={10}
                  keyboardType="numbers-and-punctuation"
                  style={{
                    backgroundColor: "#fff",
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    borderRadius: 12,
                    padding: 12,
                    fontSize: 14,
                    fontWeight: "700",
                    color: COLORS.onSurface,
                  }}
                />
              </View>
            ))}
          </View>
        </View>
      )}

      {isSubmitting && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 16,
            borderRadius: 16,
            backgroundColor: "#f0f7ff",
            borderWidth: 1,
            borderColor: "#dbeafe",
          }}
        >
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={{ flex: 1, color: COLORS.primary, fontSize: 12, fontWeight: "700" }}>
            {statusMessage || "Collecting metrics & launching ChatGPT..."}
          </Text>
        </View>
      )}

      {!isSubmitting && statusMessage.startsWith("Error") && (
        <Text style={{ color: COLORS.error, fontSize: 12, fontWeight: "700" }}>{statusMessage}</Text>
      )}

      <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 4 }}>
        <Pressable
          onPress={onClose}
          disabled={isSubmitting}
          style={{ flex: 1, paddingVertical: 16, alignItems: "center", opacity: isSubmitting ? 0.5 : 1 }}
        >
          <Text style={{ fontSize: 15, fontWeight: "700", color: COLORS.onSurfaceVariant }}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={handleSubmit}
          disabled={isSubmitting}
          style={{
            flex: 2,
            height: 56,
            borderRadius: 999,
            backgroundColor: COLORS.primary,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 8,
            opacity: isSubmitting ? 0.7 : 1,
          }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Analyze with ChatGPT</Text>
              <Icon name="arrow_forward" size={16} color="#fff" />
            </>
          )}
        </Pressable>
      </View>
    </BottomSheet>
  );
}

export { AiDateFilterModal };

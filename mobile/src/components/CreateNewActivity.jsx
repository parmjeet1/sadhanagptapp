import React, { useState, useEffect } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import TimeCard from "./TimeCard";
import { COLORS } from "../theme";

const TRACKING_TYPES = [
  { id: "min", label: "Duration", icon: "schedule" },
  { id: "numb", label: "Count", icon: "tag" },
  { id: "time", label: "Time", icon: "add" },
  { id: "yes_no", label: "Yes/No", icon: "check" },
];

const UnitToggle = ({ options, unit, setUnit }) => (
  <View style={{ flexDirection: "row", backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 14, padding: 4 }}>
    {options.map((o) => (
      <Pressable
        key={o.value}
        onPress={() => setUnit(o.value)}
        style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: unit === o.value ? COLORS.primary : "transparent" }}
      >
        <Text style={{ fontSize: 13, fontWeight: "700", color: unit === o.value ? "#fff" : COLORS.onSurfaceVariant }}>{o.label}</Text>
      </Pressable>
    ))}
  </View>
);

const Label = ({ children }) => (
  <Text style={{ fontSize: 11, fontWeight: "700", color: COLORS.outline, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>
    {children}
  </Text>
);

// Props: isOpen, onClose, error (optional server message), onSave({ name, activityType, unit, target })
// onSave may be async and should resolve to false when the server did not save the activity: the form is then
// kept (so the person can fix it and retry) and an error line is shown inside the sheet.
export default function CreateNewActivity({ isOpen, onClose, onSave, error }) {
  const [name, setName] = useState("");
  const [activityType, setActivityType] = useState("min");
  const [unit, setUnit] = useState("min");
  const [target, setTarget] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (isOpen) setSaveFailed(false);
  }, [isOpen]);

  // Keep unit aligned with the tracking type (same as web)
  useEffect(() => {
    if (activityType === "time") {
      setUnit("time");
      setTarget("");
    } else if (activityType === "yes_no") {
      setUnit("boolean");
      setTarget("1");
    } else if (activityType === "min") {
      setUnit("min");
      setTarget("");
    } else if (activityType === "numb") {
      setUnit("rounds");
      setTarget("");
    }
  }, [activityType]);

  const handleSave = async () => {
    if (!name.trim() || isSubmitting) return;
    setIsSubmitting(true);
    setSaveFailed(false);
    let saved = true;
    try {
      if (onSave) {
        const result = await onSave({ name, activityType, unit, target: activityType === "yes_no" ? 1 : target });
        saved = result !== false;
      }
    } catch {
      saved = false;
    }
    setIsSubmitting(false);

    // Clear the form only after a successful save; if it failed keep the choices so the person can retry.
    if (saved) {
      setName("");
      setActivityType("min");
      setUnit("min");
      setTarget("");
    } else {
      setSaveFailed(true);
    }
  };

  const inputStyle = {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 12,
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.onSurface,
  };
  const rowStyle = {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 16,
  };

  return (
    <BottomSheet visible={isOpen} onClose={onClose}>
      <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface }}>New Activity</Text>

      <View>
        <Label>Name</Label>
        <View style={rowStyle}>
          <Icon name="edit" size={18} color={COLORS.outline} />
          <TextInput
            placeholder="e.g. Morning Yoga"
            placeholderTextColor={COLORS.outline}
            value={name}
            onChangeText={setName}
            style={inputStyle}
          />
        </View>
      </View>

      <View>
        <Label>Tracking Type</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {TRACKING_TYPES.map((t) => {
            const sel = activityType === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActivityType(t.id)}
                style={{
                  width: "47%",
                  flexGrow: 1,
                  alignItems: "center",
                  padding: 16,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: sel ? COLORS.primary : "#f1f5f9",
                  backgroundColor: sel ? "#f0f7ff" : "#f8fafc",
                }}
              >
                {sel && (
                  <View style={{ position: "absolute", top: 8, right: 8 }}>
                    <Icon name="check_circle" size={16} color={COLORS.primary} />
                  </View>
                )}
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 8,
                    backgroundColor: sel ? "#dbeafe" : "#f1f5f9",
                  }}
                >
                  {t.id === "numb" ? (
                    <Text style={{ fontSize: 10, fontWeight: "800", color: sel ? COLORS.primary : COLORS.outline }}>123</Text>
                  ) : (
                    <Icon name={t.icon} size={20} color={sel ? COLORS.primary : COLORS.outline} />
                  )}
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: sel ? COLORS.onSurface : COLORS.outline }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Duration is always tracked in minutes, so no unit choice is shown for it */}
      {activityType === "numb" && (
        <View>
          <Label>Unit</Label>
          <UnitToggle
            unit={unit}
            setUnit={setUnit}
            options={[
              { value: "rounds", label: "Rounds" },
              { value: "page", label: "Pages" },
            ]}
          />
        </View>
      )}

      {activityType !== "yes_no" && (
        <View>
          <Label>Target</Label>
          {activityType === "time" ? (
            <TimeCard value={String(target)} onChange={setTarget} />
          ) : (
          <View style={rowStyle}>
            <Icon name="flag" size={18} color={COLORS.outline} />
            <TextInput
              key={activityType + "-" + unit}
              keyboardType={activityType === "time" ? "numbers-and-punctuation" : "numeric"}
              placeholder={
                activityType === "numb"
                  ? `Enter target ${unit}`
                  : activityType === "min"
                  ? `Enter target duration (${unit})`
                  : activityType === "time"
                  ? "05:00"
                  : "Enter target"
              }
              placeholderTextColor={COLORS.outline}
              value={String(target)}
              onChangeText={setTarget}
              style={inputStyle}
            />
          </View>
          )}
        </View>
      )}

      {saveFailed && (
        <Text style={{ color: "#dc2626", fontSize: 13, fontWeight: "700" }}>
          {(typeof error === "string" && error) || "Could not save the activity. Please check and try again."}
        </Text>
      )}

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#f1f5f9" }}>
        <Pressable
          onPress={onClose}
          disabled={isSubmitting}
          style={{ flex: 1, paddingVertical: 14, backgroundColor: "#f1f5f9", borderRadius: 12, alignItems: "center", opacity: isSubmitting ? 0.5 : 1 }}
        >
          <Text style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={isSubmitting || !name.trim()}
          style={{
            flex: 1.5,
            paddingVertical: 14,
            backgroundColor: COLORS.primary,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            opacity: isSubmitting || !name.trim() ? 0.5 : 1,
          }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#fff" }}>Save Activity</Text>
          )}
        </Pressable>
      </View>
    </BottomSheet>
  );
}

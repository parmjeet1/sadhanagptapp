import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "./Icon";
import { COLORS, SAFFRON_GRADIENT } from "../theme";

// Tracking type options — mirror the web NewActivityModal/EditActivityModal grid.
const TRACKING_TYPES = [
  { id: "Count", icon: "tag" },
  { id: "Duration", icon: "schedule" },
  { id: "Time", icon: "alarm" },
  { id: "Yes/No", icon: "check" },
];

// Reusable bottom-sheet shell (RN <Modal> sliding up from the bottom).
const Sheet = ({ visible, onClose, children }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: "flex-end" }}>
      {/* Backdrop */}
      <Pressable
        onPress={onClose}
        style={{ ...StyleAbsFill, backgroundColor: "rgba(59,46,37,0.4)" }}
      />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View
          className="bg-surface-container-lowest border border-hairline"
          style={{
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: "88%",
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 12,
          }}
        >
          {/* Drag handle — tap to close */}
          <Pressable onPress={onClose} style={{ paddingTop: 16, paddingBottom: 8, alignItems: "center" }}>
            <View style={{ width: 40, height: 6, borderRadius: 999, backgroundColor: COLORS.outlineVariant }} />
          </Pressable>
          {children}
        </View>
      </KeyboardAvoidingView>
    </View>
  </Modal>
);

const StyleAbsFill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

// Shared form body used by both New and Edit sheets.
const TrackingGrid = ({ trackingType, setTrackingType }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
    {TRACKING_TYPES.map((type) => {
      const isSelected = trackingType === type.id;
      return (
        <Pressable
          key={type.id}
          onPress={() => setTrackingType(type.id)}
          style={{
            width: "47%",
            flexGrow: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 20,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: isSelected ? COLORS.primaryContainer : COLORS.hairline,
            backgroundColor: isSelected ? "rgba(245,130,32,0.10)" : COLORS.surfaceContainerLowest,
          }}
        >
          {isSelected && (
            <View style={{ position: "absolute", top: 10, right: 10 }}>
              <Icon name="check_circle" size={20} color={COLORS.primaryContainer} />
            </View>
          )}
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              backgroundColor: COLORS.surfaceContainerLow,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 8,
            }}
          >
            <Icon name={type.icon} size={20} color={COLORS.outline} />
          </View>
          <Text style={{ fontSize: 14, fontWeight: "700", color: isSelected ? COLORS.tertiary : COLORS.outline }}>
            {type.id}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

const VisibilityGrid = ({ status, setStatus }) => (
  <View style={{ flexDirection: "row", gap: 12 }}>
    <Pressable
      onPress={() => setStatus("0")}
      style={{
        flex: 1,
        alignItems: "center",
        padding: 12,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: status === "0" ? COLORS.primaryContainer : COLORS.hairline,
        backgroundColor: status === "0" ? "rgba(245,130,32,0.10)" : COLORS.surfaceContainerLow,
      }}
    >
      <Icon name="public" size={20} color={status === "0" ? COLORS.primaryContainer : COLORS.outline} />
      <Text style={{ fontSize: 14, fontWeight: "700", marginTop: 6, color: status === "0" ? COLORS.primaryContainer : COLORS.outline }}>
        Public
      </Text>
      <Text style={{ fontSize: 10, marginTop: 2, textAlign: "center", color: status === "0" ? COLORS.primaryContainer : COLORS.outline }}>
        Share with Mentor
      </Text>
    </Pressable>

    <Pressable
      onPress={() => setStatus("1")}
      style={{
        flex: 1,
        alignItems: "center",
        padding: 12,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: status === "1" ? COLORS.secondaryContainer : COLORS.hairline,
        backgroundColor: status === "1" ? "rgba(255,201,113,0.15)" : COLORS.surfaceContainerLow,
      }}
    >
      <Icon name="visibility_off" size={20} color={status === "1" ? COLORS.tertiary : COLORS.outline} />
      <Text style={{ fontSize: 14, fontWeight: "700", marginTop: 6, color: status === "1" ? COLORS.tertiary : COLORS.outline }}>
        Private
      </Text>
      <Text style={{ fontSize: 10, marginTop: 2, textAlign: "center", color: status === "1" ? COLORS.tertiary : COLORS.outline }}>
        Unlisted / Hidden
      </Text>
    </Pressable>
  </View>
);

const Label = ({ children }) => (
  <Text
    className="font-label-sm text-label-sm text-outline uppercase"
    style={{ letterSpacing: 1, fontWeight: "700", marginBottom: 8 }}
  >
    {children}
  </Text>
);

const InputRow = ({ icon, ...props }) => (
  <View
    style={{
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.surfaceContainerLow,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: COLORS.hairline,
      paddingHorizontal: 16,
    }}
  >
    <Icon name={icon} size={20} color={COLORS.outline} />
    <TextInput
      {...props}
      placeholderTextColor={COLORS.outline}
      style={{ flex: 1, paddingVertical: 14, paddingLeft: 12, fontSize: 15, color: COLORS.onSurface, fontWeight: "500" }}
    />
  </View>
);

const SaveButton = ({ onPress, isSubmitting, label }) => (
  <Pressable onPress={onPress} disabled={isSubmitting} style={{ flex: 2 }} className="active:opacity-90">
    <LinearGradient
      colors={SAFFRON_GRADIENT}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ height: 56, borderRadius: 999, alignItems: "center", justifyContent: "center", opacity: isSubmitting ? 0.7 : 1 }}
    >
      {isSubmitting ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>{label}</Text>
      )}
    </LinearGradient>
  </Pressable>
);

// ---------------------------------------------------------------------------
// NewActivityModal
// ---------------------------------------------------------------------------
export const NewActivityModal = ({ isOpen, onClose, onSave }) => {
  const [name, setName] = useState("");
  const [trackingType, setTrackingType] = useState("Duration");
  const [target, setTarget] = useState("");
  const [status, setStatus] = useState("0");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setIsSubmitting(true);
    if (onSave) {
      await onSave({ name, trackingType, target, status });
    }
    setIsSubmitting(false);
    // Reset form
    setName("");
    setTrackingType("Duration");
    setTarget("");
    setStatus("0");
  };

  return (
    <Sheet visible={isOpen} onClose={onClose}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, paddingTop: 8, gap: 24 }} showsVerticalScrollIndicator={false}>
        <Text className="font-serif-header text-tertiary" style={{ fontSize: 26, fontWeight: "700" }}>New Activity</Text>

        <View>
          <Label>Name</Label>
          <InputRow icon="edit" placeholder="e.g. Morning Yoga" value={name} onChangeText={setName} />
        </View>

        <View>
          <Label>Tracking Type</Label>
          <TrackingGrid trackingType={trackingType} setTrackingType={setTrackingType} />
        </View>

        {trackingType.toLowerCase() !== "yes/no" && (
          <View>
            <Label>Target</Label>
            <InputRow
              icon="flag"
              keyboardType={trackingType.toLowerCase() === "time" ? "default" : "numeric"}
              placeholder={
                trackingType.toLowerCase() === "count"
                  ? "Enter target rounds"
                  : trackingType.toLowerCase() === "duration"
                  ? "Enter target duration (mins)"
                  : trackingType.toLowerCase() === "time"
                  ? "05:00"
                  : "Enter target"
              }
              value={String(target)}
              onChangeText={setTarget}
            />
          </View>
        )}

        <View>
          <Label>Visibility</Label>
          <VisibilityGrid status={status} setStatus={setStatus} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 8 }}>
          <Pressable onPress={onClose} disabled={isSubmitting} style={{ flex: 1, paddingVertical: 16, alignItems: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: COLORS.outline }}>Cancel</Text>
          </Pressable>
          <SaveButton onPress={handleSave} isSubmitting={isSubmitting} label="Save Activity" />
        </View>
      </ScrollView>
    </Sheet>
  );
};

// ---------------------------------------------------------------------------
// EditActivityModal
// ---------------------------------------------------------------------------
export const EditActivityModal = ({ isOpen, onClose, onSave, onDelete, activityToEdit }) => {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [trackingType, setTrackingType] = useState("Duration");
  const [status, setStatus] = useState("0");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-populate when opening (mirrors web EditActivityModal effect).
  useEffect(() => {
    if (isOpen && activityToEdit) {
      setName(activityToEdit.title || "");

      if ((activityToEdit.type === "TIME" || activityToEdit.type === "time") && typeof activityToEdit.target === "string") {
        const timeStr = activityToEdit.target.trim();
        if (timeStr.includes(" ")) {
          const [t, p] = timeStr.split(" ");
          let [h, m] = t.split(":");
          if (h === "12") h = p.toUpperCase() === "AM" ? "00" : "12";
          else if (p.toUpperCase() === "PM") h = String(parseInt(h, 10) + 12);
          setTarget(`${String(h).padStart(2, "0")}:${m}`);
        } else {
          setTarget(timeStr);
        }
      } else {
        setTarget(activityToEdit.target || "");
      }

      if (activityToEdit.type === "COUNT") setTrackingType("Count");
      else if (activityToEdit.type === "DURATION") setTrackingType("Duration");
      else if (activityToEdit.type === "TIME") setTrackingType("Time");
      else if (activityToEdit.type === "YES/NO") setTrackingType("Yes/No");

      setStatus(String(activityToEdit.visibility || "0"));
    }
  }, [isOpen, activityToEdit]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setIsSubmitting(true);
    if (onSave) {
      await onSave({
        ...activityToEdit,
        id: activityToEdit.id,
        name,
        target,
        trackingType,
        status,
      });
    }
    setIsSubmitting(false);
  };

  return (
    <Sheet visible={isOpen} onClose={onClose}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, paddingTop: 8, gap: 24 }} showsVerticalScrollIndicator={false}>
        <Text className="font-serif-header text-tertiary" style={{ fontSize: 24, fontWeight: "700" }}>Edit Activity</Text>

        <View>
          <Label>Name</Label>
          <InputRow icon="edit" placeholder="e.g. Morning Yoga" value={name} onChangeText={setName} />
        </View>

        <View>
          <Label>Tracking Type</Label>
          <TrackingGrid trackingType={trackingType} setTrackingType={setTrackingType} />
        </View>

        {trackingType.toLowerCase() !== "yes/no" && (
          <View>
            <Label>Target</Label>
            <InputRow
              icon="flag"
              keyboardType={trackingType.toLowerCase() === "time" ? "default" : "numeric"}
              placeholder={
                trackingType.toLowerCase() === "count"
                  ? "Enter target rounds"
                  : trackingType.toLowerCase() === "duration"
                  ? "Enter target duration (mins)"
                  : trackingType.toLowerCase() === "time"
                  ? "05:00"
                  : "Enter target"
              }
              value={String(target)}
              onChangeText={setTarget}
            />
          </View>
        )}

        <View>
          <Label>Visibility</Label>
          <VisibilityGrid status={status} setStatus={setStatus} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 8 }}>
          <Pressable
            onPress={onClose}
            disabled={isSubmitting}
            style={{ flex: 1, paddingVertical: 16, alignItems: "center", borderRadius: 999, borderWidth: 1, borderColor: COLORS.hairline }}
          >
            <Text style={{ fontSize: 15, fontWeight: "700", color: COLORS.tertiary }}>Cancel</Text>
          </Pressable>
          <SaveButton onPress={handleSave} isSubmitting={isSubmitting} label="Save Changes" />
        </View>

        {/* Delete */}
        <View style={{ paddingTop: 16, marginTop: 4, borderTopWidth: 1, borderTopColor: COLORS.hairline, alignItems: "center" }}>
          <Pressable
            onPress={() => onDelete && onDelete(activityToEdit?.id)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: COLORS.errorContainer,
              paddingVertical: 8,
              paddingHorizontal: 16,
              borderRadius: 12,
            }}
            className="active:opacity-90"
          >
            <Icon name="delete" size={20} color={COLORS.onErrorContainer} />
            <Text style={{ fontWeight: "700", color: COLORS.onErrorContainer }}>Delete Activity</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Sheet>
  );
};

export default { NewActivityModal, EditActivityModal };

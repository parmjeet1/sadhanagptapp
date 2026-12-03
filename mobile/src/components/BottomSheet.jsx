import React from "react";
import { View, Text, Pressable, Modal, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import Icon from "./Icon";
import { COLORS } from "../theme";

// Shared bottom-sheet shell (RN Modal) used by SubGroupModal / ReportSettingsModal / AiDateFilterModal.
// Props: visible, onClose, children, dismissable (default true), scroll (default true)
export default function BottomSheet({ visible, onClose, children, dismissable = true, scroll = true }) {
  const close = dismissable ? onClose : undefined;
  return (
    <Modal visible={!!visible} transparent animationType="slide" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          onPress={close}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(15,23,42,0.4)" }}
        />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View
            style={{
              backgroundColor: "#fff",
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              maxHeight: "92%",
              shadowColor: "#0f172a",
              shadowOpacity: 0.1,
              shadowRadius: 30,
              elevation: 12,
            }}
          >
            <Pressable onPress={close} style={{ paddingTop: 16, paddingBottom: 8, alignItems: "center" }}>
              <View style={{ width: 48, height: 6, borderRadius: 999, backgroundColor: "#e5e7eb" }} />
            </Pressable>
            {scroll ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, paddingTop: 8, gap: 20 }}
              >
                {children}
              </ScrollView>
            ) : (
              children
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

// Modal "select": a Pressable showing the current label that opens a list modal.
// options: [{ value, label }]
export function SelectField({ label, value, options, onChange, placeholder = "Select", disabled = false }) {
  const [open, setOpen] = React.useState(false);
  const current = options.find((o) => String(o.value) === String(value));
  return (
    <View>
      {label ? (
        <Text
          style={{
            fontSize: 11,
            fontWeight: "800",
            color: COLORS.outline,
            letterSpacing: 1,
            textTransform: "uppercase",
            marginBottom: 6,
          }}
        >
          {label}
        </Text>
      ) : null}
      <Pressable
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#f8fafc",
          borderWidth: 1,
          borderColor: "#e2e8f0",
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 12,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: "700", color: COLORS.onSurface }}>
          {current ? current.label : placeholder}
        </Text>
        <Icon name="expand_more" size={20} color={COLORS.outline} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.5)", justifyContent: "center", padding: 24 }}
        >
          <View style={{ backgroundColor: "#fff", borderRadius: 20, maxHeight: "70%", overflow: "hidden" }}>
            <ScrollView>
              {options.map((o) => {
                const active = String(o.value) === String(value);
                return (
                  <Pressable
                    key={String(o.value)}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    style={{
                      paddingVertical: 14,
                      paddingHorizontal: 18,
                      backgroundColor: active ? "#eff6ff" : "#fff",
                      borderBottomWidth: 1,
                      borderBottomColor: "#f1f5f9",
                    }}
                  >
                    <Text
                      style={{ fontSize: 14, fontWeight: active ? "800" : "600", color: active ? COLORS.primary : COLORS.onSurface }}
                    >
                      {o.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

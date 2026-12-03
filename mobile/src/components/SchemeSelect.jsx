import React, { useState } from "react";
import { View, Text, Pressable, Modal, ScrollView } from "react-native";
import Icon from "./Icon";
import { COLORS } from "../theme";

// Pressable that opens a bottom-sheet list (RN has no native <select>).
// options: [{ value, label }]
export default function SchemeSelect({ value, options, onChange, placeholder = "Select", disabled = false, title }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => String(o.value) === String(value));
  return (
    <>
      <Pressable
        disabled={disabled}
        onPress={() => setOpen(true)}
        className={`flex-row items-center justify-between rounded-xl border border-hairline bg-surface-container-lowest px-3 py-3 ${
          disabled ? "opacity-50" : "active:opacity-90"
        }`}
      >
        <Text numberOfLines={1} className="flex-1 text-sm font-sans-bold text-on-surface">
          {current ? current.label : placeholder}
        </Text>
        <Icon name="expand_more" size={20} color={COLORS.outline} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(15,23,42,0.5)" }} onPress={() => setOpen(false)}>
          <Pressable className="max-h-[70%] rounded-t-3xl bg-surface-container-lowest p-5" onPress={() => {}}>
            {title ? <Text className="mb-3 text-base font-sans-bold text-on-surface">{title}</Text> : null}
            <ScrollView>
              {options.map((o) => {
                const selected = String(o.value) === String(value);
                return (
                  <Pressable
                    key={String(o.value)}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={`flex-row items-center justify-between rounded-xl px-3 py-3 ${selected ? "bg-primary-fixed" : ""}`}
                  >
                    <Text className={`flex-1 text-sm ${selected ? "font-sans-bold text-primary" : "text-on-surface"}`}>
                      {o.label}
                    </Text>
                    {selected && <Icon name="check" size={18} color={COLORS.primary} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

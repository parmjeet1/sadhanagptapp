import React, { useState } from "react";
import { View, Text, Pressable, Modal, TextInput, ScrollView, ActivityIndicator } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { COLORS } from "../theme";
import { shareText } from "../lib/chatGptUtils";

// Shared UI pieces for the counsellor mentee / group screens
// (replaces web inline ConfirmDialog / toasts / action menus / export sheet).

// Success/error banners (web: fixed top toasts)
export function Toasts({ error, success }) {
  return (
    <>
      {error ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 70, left: 0, right: 0, alignItems: "center", zIndex: 100 }}>
          <View style={{ backgroundColor: "#fef2f2", borderColor: "#fee2e2", borderWidth: 1, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 12, maxWidth: "90%" }}>
            <Text style={{ color: "#dc2626", fontWeight: "700", fontSize: 13 }}>{error}</Text>
          </View>
        </View>
      ) : null}
      {success ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 70, left: 0, right: 0, alignItems: "center", zIndex: 100 }}>
          <View style={{ backgroundColor: "#f0fdf4", borderColor: "#dcfce7", borderWidth: 1, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 12, maxWidth: "90%" }}>
            <Text style={{ color: "#15803d", fontWeight: "700", fontSize: 13 }}>{success}</Text>
          </View>
        </View>
      ) : null}
    </>
  );
}

// Centered themed confirmation (web ConfirmDialog / ConfirmModal)
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = true,
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal visible={!!isOpen} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        onPress={isLoading ? undefined : onCancel}
        style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.6)", justifyContent: "center", padding: 16 }}
      >
        <Pressable
          onPress={() => {}}
          style={{ backgroundColor: "#fff", borderRadius: 24, padding: 24, alignItems: "center" }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: destructive ? "#fef2f2" : "#eff6ff",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <Icon name="warning" size={32} color={destructive ? "#ef4444" : "#3b82f6"} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface, textAlign: "center", marginBottom: 8 }}>
            {title}
          </Text>
          <Text style={{ fontSize: 14, color: "#6b7280", textAlign: "center", lineHeight: 21, marginBottom: 24 }}>{message}</Text>
          <Pressable
            onPress={onConfirm}
            disabled={isLoading}
            style={{
              width: "100%",
              backgroundColor: destructive ? "#ef4444" : COLORS.primary,
              borderRadius: 16,
              paddingVertical: 14,
              alignItems: "center",
              marginBottom: 12,
              opacity: isLoading ? 0.6 : 1,
            }}
          >
            {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontWeight: "700" }}>{confirmLabel}</Text>}
          </Pressable>
          <Pressable
            onPress={onCancel}
            disabled={isLoading}
            style={{ width: "100%", backgroundColor: "#f3f4f6", borderRadius: 16, paddingVertical: 14, alignItems: "center" }}
          >
            <Text style={{ color: "#374151", fontWeight: "700" }}>{cancelLabel}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Bottom sheet with a single text input (rename group / subgroup / mentee name)
export function TextPromptSheet({ visible, title, subtitle, value, onChange, placeholder, submitLabel = "Save", onSubmit, onClose }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View>
        <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.onSurface }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, color: COLORS.outline, marginTop: 4, fontWeight: "600" }}>{subtitle}</Text> : null}
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={COLORS.outline}
        autoFocus
        style={{ backgroundColor: "#f8fafc", borderRadius: 16, padding: 18, fontSize: 15, fontWeight: "700", color: COLORS.onSurface }}
      />
      <Pressable
        onPress={onSubmit}
        style={{ backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center" }}
      >
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>{submitLabel}</Text>
      </Pressable>
      <Pressable onPress={onClose} style={{ paddingVertical: 8, alignItems: "center" }}>
        <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Cancel</Text>
      </Pressable>
    </BottomSheet>
  );
}

// Bottom-sheet list of actions. items: [{ key, label, sub, icon, destructive, onPress }]
export function ActionSheet({ visible, onClose, title, subtitle, items = [] }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      {title ? (
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color: COLORS.onSurface }}>{title}</Text>
          {subtitle ? <Text style={{ fontSize: 13, color: COLORS.outline, marginTop: 4 }}>{subtitle}</Text> : null}
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        {items.map((it) => {
          const tint = it.destructive ? "#ef4444" : COLORS.primary;
          return (
            <Pressable
              key={it.key || it.label}
              onPress={it.onPress}
              style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 18, backgroundColor: it.destructive ? "#fef2f2" : "#f8fafc" }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: it.destructive ? "#fee2e2" : "#eff6ff",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name={it.icon || "chevron_right"} size={22} color={tint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "700", color: it.destructive ? "#ef4444" : COLORS.onSurface }}>{it.label}</Text>
                {it.sub ? <Text style={{ fontSize: 12, color: COLORS.outline, marginTop: 2 }}>{it.sub}</Text> : null}
              </View>
              <Icon name="chevron_right" size={20} color="#cbd5e1" />
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={onClose} style={{ paddingVertical: 14, borderRadius: 16, borderWidth: 1, borderColor: "#e2e8f0", alignItems: "center" }}>
        <Text style={{ color: "#4b5563", fontWeight: "700", fontSize: 15 }}>Cancel</Text>
      </Pressable>
    </BottomSheet>
  );
}

// Radio-style searchable list row used in the Assign Group sheet
export function RadioRow({ selected, label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: selected ? "#bfdbfe" : "#f3f4f6",
        backgroundColor: selected ? "#eff6ff" : "#fff",
        marginBottom: 6,
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: selected ? "#2563eb" : "#d1d5db",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#2563eb" }} /> : null}
      </View>
      <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: "700", color: COLORS.onSurface }}>
        {label}
      </Text>
    </Pressable>
  );
}

// "+ Create New ..." dashed row that expands into an inline input with confirm / cancel
export function InlineCreateRow({ label, placeholder, value, onChange, onSubmit, isOpen, setOpen }) {
  if (isOpen) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, marginBottom: 16 }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={COLORS.outline}
          autoFocus
          onSubmitEditing={onSubmit}
          style={{ flex: 1, backgroundColor: "#eff6ff", borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, fontWeight: "700", borderWidth: 1, borderColor: "#bfdbfe", color: COLORS.onSurface }}
        />
        <Pressable
          onPress={onSubmit}
          disabled={!value.trim()}
          style={{ padding: 13, backgroundColor: "#2563eb", borderRadius: 16, opacity: value.trim() ? 1 : 0.4 }}
        >
          <Icon name="check" size={18} color="#fff" />
        </Pressable>
        <Pressable onPress={() => setOpen(false)} style={{ padding: 13, backgroundColor: "#f3f4f6", borderRadius: 16 }}>
          <Icon name="close" size={18} color="#6b7280" />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => setOpen(true)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        marginTop: 4,
        marginBottom: 16,
        borderRadius: 16,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: "#bfdbfe",
      }}
    >
      <Icon name="add" size={16} color="#2563eb" />
      <Text style={{ color: "#2563eb", fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export const SectionLabel = ({ children, right }) => (
  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
    <Text style={{ fontSize: 11, fontWeight: "900", color: COLORS.outline, letterSpacing: 1.5, textTransform: "uppercase" }}>{children}</Text>
    {right}
  </View>
);

export const SearchBox = ({ value, onChange, placeholder }) => (
  <View style={{ marginBottom: 12, justifyContent: "center" }}>
    <View style={{ position: "absolute", left: 14, zIndex: 1 }}>
      <Icon name="search" size={16} color="#cbd5e1" />
    </View>
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={COLORS.outline}
      style={{ backgroundColor: "#f8fafc", borderRadius: 16, paddingVertical: 13, paddingLeft: 40, paddingRight: 14, fontSize: 14, fontWeight: "600", color: COLORS.onSurface }}
    />
  </View>
);

// Management list: rows with rename / delete buttons (Manage Groups / Manage Subgroups)
export function ManageListSheet({ visible, onClose, title, emptyText, rows, onEdit, onDelete, footer }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface }}>{title}</Text>
      <View style={{ gap: 8 }}>
        {rows.length === 0 ? (
          <Text style={{ textAlign: "center", color: COLORS.outline, fontStyle: "italic", paddingVertical: 12 }}>{emptyText}</Text>
        ) : (
          rows.map((r) => (
            <View
              key={r.id}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#f8fafc", padding: 14, borderRadius: 16 }}
            >
              <Text numberOfLines={1} style={{ flex: 1, fontWeight: "700", fontSize: 14, color: COLORS.onSurface }}>
                {r.name}
              </Text>
              <View style={{ flexDirection: "row", gap: 4 }}>
                <Pressable onPress={() => onEdit(r)} style={{ padding: 8 }}>
                  <Icon name="edit" size={18} color="#9ca3af" />
                </Pressable>
                <Pressable onPress={() => onDelete(r)} style={{ padding: 8 }}>
                  <Icon name="delete" size={18} color="#9ca3af" />
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>
      {footer}
      <Pressable onPress={onClose} style={{ paddingVertical: 12, alignItems: "center" }}>
        <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Close</Text>
      </Pressable>
    </BottomSheet>
  );
}

// ---- Export (native: CSV text via the Share sheet; no file/xlsx/pdf libs) ----
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const rowsToCsv = (rows = [], startDate, endDate) => {
  const lines = [csvCell("SADHANA PERFORMANCE REPORT"), `${csvCell("Date From")},${csvCell(startDate)}`, `${csvCell("Date To")},${csvCell(endDate)}`, ""];
  lines.push(["Student", "Group", "Subgroup", "Date", "Activity", "Value", "Marks"].map(csvCell).join(","));
  rows.forEach((r) => {
    const hasLog = r.activity_date && r.activity_date !== "-";
    lines.push(
      [r.student_name, r.center_name, r.label_name, hasLog ? r.activity_date : "-", r.activity_name, r.activity_value, r.activity_marks]
        .map(csvCell)
        .join(",")
    );
  });
  return lines.join("\n");
};

export const shareCsv = (rows, startDate, endDate) => shareText(rowsToCsv(rows, startDate, endDate));

const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Resolve an export duration choice ('7' | '30' | '90' | 'all' | 'custom') to a date range
export const resolveExportRange = (duration, customStart, customEnd) => {
  const today = new Date();
  const end = localISO(today);
  if (duration === "all") return { startDate: "2000-01-01", endDate: end };
  if (duration === "custom") return { startDate: customStart, endDate: customEnd };
  const d = new Date();
  d.setDate(d.getDate() - Number(duration));
  return { startDate: localISO(d), endDate: end };
};

// Export sheet: duration chips (+ custom dates typed YYYY-MM-DD) -> onExport({duration,startDate,endDate})
export function ExportSheet({ visible, onClose, title, subtitle, durations = ["7", "30", "custom"], onExport }) {
  const [duration, setDuration] = useState(durations[0]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [format, setFormat] = useState("EXCEL");
  const label = { "7": "7 Days", "30": "30 Days", "90": "90 Days", all: "All Time", custom: "Custom" };
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View>
        <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.onSurface }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 12, color: COLORS.outline, marginTop: 4, fontWeight: "600" }}>{subtitle}</Text> : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {durations.map((d) => (
          <Pressable
            key={d}
            onPress={() => setDuration(d)}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 999,
              backgroundColor: duration === d ? COLORS.primary : "#f1f5f9",
            }}
          >
            <Text style={{ fontWeight: "700", fontSize: 13, color: duration === d ? "#fff" : "#475569" }}>{label[d] || d}</Text>
          </Pressable>
        ))}
      </View>
      {duration === "custom" && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          {[
            ["From", from, setFrom],
            ["To", to, setTo],
          ].map(([l, v, set]) => (
            <View key={l} style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: COLORS.outline, textTransform: "uppercase", marginBottom: 4 }}>{l} Date</Text>
              <TextInput
                value={v}
                onChangeText={set}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.outline}
                maxLength={10}
                style={{ backgroundColor: "#f8fafc", borderRadius: 12, padding: 12, fontWeight: "700", color: COLORS.onSurface }}
              />
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[["EXCEL", "Excel"], ["PDF", "PDF"], ["CSV", "CSV"]].map(([id, l]) => (
          <Pressable
            key={id}
            onPress={() => setFormat(id)}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 12,
              alignItems: "center",
              borderWidth: 2,
              borderColor: format === id ? COLORS.primary : "#e5e7eb",
              backgroundColor: format === id ? "#fff7ed" : "#fff",
            }}
          >
            <Text style={{ fontWeight: "800", fontSize: 13, color: format === id ? COLORS.primary : "#475569" }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ fontSize: 12, color: COLORS.outline }}>
        Exports a file through the share sheet (save to Files, email, or open in a spreadsheet / PDF app).
      </Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Pressable onPress={onClose} style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: "#f3f4f6", alignItems: "center" }}>
          <Text style={{ fontWeight: "800", color: "#374151" }}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={() => onExport({ duration, format, ...resolveExportRange(duration, from, to) })}
          style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: COLORS.primary, alignItems: "center" }}
        >
          <Text style={{ fontWeight: "800", color: "#fff" }}>Export {format === "EXCEL" ? "Excel" : format}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

// Single-choice list sheet (replaces web <select>). options: [{ value, label }]
export function OptionSheet({ visible, title, options, value, onSelect, onClose }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface }}>{title}</Text>
      <View>
        {options.map((o) => (
          <RadioRow key={String(o.value)} selected={String(o.value) === String(value)} label={o.label} onPress={() => onSelect(o.value)} />
        ))}
      </View>
    </BottomSheet>
  );
}

import React, { useState, useEffect } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, Alert } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { COLORS } from "../theme";
import { getRequest } from "../services/api";
import { getDateRangeForPreset } from "../lib/chatGptUtils";
import { exportReport, normalizeStudentRows } from "../lib/exportReport";

const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const PRESETS = [
  { id: "LAST_7_DAYS", label: "7 Days" },
  { id: "MONTHLY", label: "30 Days" },
  { id: "CUSTOM", label: "Custom" },
];
const FORMATS = [
  { id: "EXCEL", title: "Excel", desc: "Best for data analysis.", color: "#059669", tag: "X" },
  { id: "PDF", title: "PDF", desc: "Best for printing and sharing.", color: "#e11d48", tag: "PDF" },
  { id: "CSV", title: "CSV", desc: "Plain data, any app.", color: "#475569", tag: "CSV" },
];

// Port of web StudentExportModal. Props: isOpen, onClose, userDetails, onSuccess
export default function StudentExportModal({ isOpen, onClose, userDetails, onSuccess }) {
  const [preset, setPreset] = useState("LAST_7_DAYS");
  const [format, setFormat] = useState("EXCEL");
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return fmt(d);
  });
  const [customTo, setCustomTo] = useState(() => fmt(new Date()));
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    if (isOpen) {
      setIsProcessing(false);
      setStatusMessage("");
    }
  }, [isOpen]);

  const fetchRows = () => {
    const { startDate, endDate, apiFilter } = getDateRangeForPreset(preset, customFrom, customTo);
    return new Promise((resolve, reject) => {
      getRequest(
        "/student-export-report",
        { user_id: userDetails?.user_id, filter: apiFilter, start_date: startDate, end_date: endDate },
        (response) => {
          if (!response?.data) return reject(new Error("No response"));
          resolve({ rows: normalizeStudentRows(response.data.data, userDetails?.name || "Student"), startDate, endDate });
        }
      );
    });
  };

  const handleExport = async () => {
    if (preset === "CUSTOM") {
      const re = /^\d{4}-\d{2}-\d{2}$/;
      if (!re.test(customFrom) || !re.test(customTo)) return Alert.alert("Invalid dates", "Enter dates as YYYY-MM-DD.");
      if (customFrom > customTo) return Alert.alert("Invalid dates", "Start date cannot be after end date.");
    }
    setIsProcessing(true);
    setStatusMessage("Generating report file...");
    try {
      const { rows, startDate, endDate } = await fetchRows();
      if (!rows.length) {
        setIsProcessing(false);
        return Alert.alert("No data", "No sadhana logs found for the selected date range.");
      }
      const clean = (userDetails?.name || "Student").replace(/\s+/g, "_");
      const res = await exportReport(rows, {
        format,
        startDate,
        endDate,
        baseName: `sadhana_report_${clean}_${startDate}_to_${endDate}`,
        title: `Sadhana Report - ${userDetails?.name || "Student"}`,
      });
      onSuccess && onSuccess(res);
      setIsProcessing(false);
      onClose && onClose();
    } catch (err) {
      console.log("Student export error:", err?.message);
      setIsProcessing(false);
      Alert.alert("Export failed", "Failed to generate report. Please try again.");
    }
  };

  const input = {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.onSurface,
  };

  return (
    <BottomSheet visible={isOpen} onClose={isProcessing ? undefined : onClose}>
      <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: "#dbeafe", alignItems: "center", justifyContent: "center" }}>
          <Icon name="file_download" size={24} color="#2563eb" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#0f172a" }}>Export Report</Text>
          <Text style={{ fontSize: 12, color: "#6b7280", fontWeight: "500" }}>Choose date range and file format.</Text>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 15, fontWeight: "800", color: "#0f172a" }}>Select Date Range</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {PRESETS.map((p) => (
            <Pressable
              key={p.id}
              disabled={isProcessing}
              onPress={() => setPreset(p.id)}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 12,
                alignItems: "center",
                backgroundColor: preset === p.id ? "#2563eb" : "#fff",
                borderWidth: preset === p.id ? 0 : 1,
                borderColor: "#e5e7eb",
              }}
            >
              <Text style={{ fontWeight: "700", fontSize: 13, color: preset === p.id ? "#fff" : "#4b5563" }}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
        {preset === "CUSTOM" && (
          <View style={{ flexDirection: "row", gap: 12, padding: 14, borderRadius: 16, backgroundColor: "#f9fafb", borderWidth: 1, borderColor: "#e5e7eb" }}>
            {[["From Date", customFrom, setCustomFrom], ["To Date", customTo, setCustomTo]].map(([l, v, set]) => (
              <View key={l} style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: "700", color: "#9ca3af", textTransform: "uppercase", marginBottom: 4 }}>{l}</Text>
                <TextInput value={v} onChangeText={set} editable={!isProcessing} placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" style={input} />
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 15, fontWeight: "800", color: "#0f172a" }}>Choose File Format</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {FORMATS.map((f) => (
            <Pressable
              key={f.id}
              disabled={isProcessing}
              onPress={() => setFormat(f.id)}
              style={{
                flex: 1,
                padding: 12,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: format === f.id ? "#2563eb" : "#e5e7eb",
                backgroundColor: format === f.id ? "#eff6ff" : "#fff",
                gap: 8,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: f.color, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 11 }}>{f.tag}</Text>
              </View>
              <Text style={{ fontWeight: "800", fontSize: 14, color: "#0f172a" }}>{f.title}</Text>
              <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "500" }}>{f.desc}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {isProcessing && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: "#eff6ff", borderWidth: 1, borderColor: "#dbeafe" }}>
          <ActivityIndicator color="#2563eb" />
          <Text style={{ color: "#2563eb", fontWeight: "700", fontSize: 12 }}>{statusMessage || "Processing report..."}</Text>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Pressable disabled={isProcessing} onPress={onClose} style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: "#f3f4f6", alignItems: "center", opacity: isProcessing ? 0.5 : 1 }}>
          <Text style={{ fontWeight: "800", color: "#374151", fontSize: 15 }}>Cancel</Text>
        </Pressable>
        <Pressable disabled={isProcessing} onPress={handleExport} style={{ flex: 1.4, paddingVertical: 14, borderRadius: 16, backgroundColor: "#2563eb", alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8, opacity: isProcessing ? 0.5 : 1 }}>
          <Icon name="file_download" size={18} color="#fff" />
          <Text style={{ fontWeight: "800", color: "#fff", fontSize: 15 }}>Export and Share</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

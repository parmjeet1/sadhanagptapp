import React, { useState, useRef, useEffect } from "react";
import { View, Text, Pressable, TextInput, Alert } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import AiDateFilterModal from "./AiDateFilterModal";
import { Toasts, ExportSheet } from "./MenteeUi";
import { COLORS } from "../theme";
import { postRequest } from "../services/api";
import { sendCounsellorNotification, notificationSuccessText } from "../lib/counsellorNotify";
import { exportReport, exportSuccessMessage } from "../lib/exportReport";

// Bottom bar + windows for working on SEVERAL mentees at once from a list screen (used by Bird's Eye View).
// Port of web components/counsellor/BulkMenteeActions.jsx - the same three things as the Mentees / Group Management
// window, with the same server calls:
//   AI Analysis -> asks for the date range first (AiDateFilterModal, strategy BULK_MENTEES)
//   Notify      -> send ONE custom message to every selected mentee (POST /cusotm-notification with student_ids:
//                  one call for all, plus WhatsApp). Shows the WhatsApp result.
//   Export      -> choose 7 days / 30 days / custom + file format (POST /export-bulk-student-reports)
//
// props: selected = [{ id, name }], userId, onClear(), bottomOffset (space for the bottom nav, default 96)

const msgOf = (data, fallback) => {
  const m = data?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};

export default function BulkMenteeActions({ selected, userId, onClear, bottomOffset = 96 }) {
  const [aiOpen, setAiOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { type: 'ok' | 'error', text }
  const noteTimer = useRef(null);

  const ids = selected.map((s) => s.id);
  const count = selected.length;

  useEffect(() => () => clearTimeout(noteTimer.current), []);

  const say = (type, text) => {
    setNote({ type, text });
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 4000);
  };

  const sendNotification = async () => {
    const text = message.trim();
    if (!text) return say("error", "Please enter a message...");
    if (busy) return;
    setBusy(true);
    let result;
    try {
      // One call for all selected mentees: in-app notification + WhatsApp for each.
      result = await sendCounsellorNotification({ userId, studentIds: ids, text });
    } finally {
      setBusy(false);
    }
    if (result.ok) {
      say("ok", notificationSuccessText(result, ids.length));
      setNotifyOpen(false);
      setMessage("");
      onClear?.();
    } else {
      say("error", result.message || "Failed to send notification");
    }
  };

  const runExport = async ({ startDate, endDate, duration, format }) => {
    // the export sheet is a Modal that covers the toast, so date mistakes are shown as an alert
    if (duration === "custom") {
      if (!startDate || !endDate) return Alert.alert("Dates required", "Please select both start and end dates");
      if (startDate > endDate) return Alert.alert("Invalid range", "Start date cannot be after end date");
    }
    if (busy) return;
    setBusy(true);
    setExportOpen(false); // close first so the progress / result toasts below are visible
    say("ok", "Preparing export file...");
    try {
      const res = await postRequest("/export-bulk-student-reports", {
        user_id: userId, // keeps results to this counsellor's own mentees
        filter: duration === "custom" ? "custom" : duration,
        start_date: startDate,
        end_date: endDate,
        student_ids: ids,
      });
      const data = res?.data;
      if (!(data?.status === 1 && Array.isArray(data.data))) {
        say("error", msgOf(data, "Export failed: Unable to fetch report data."));
        return;
      }
      if (data.data.length === 0) {
        say("error", "No data available to export for the selected mentees.");
        return;
      }
      const out = await exportReport(data.data, { format, startDate, endDate });
      say("ok", exportSuccessMessage(out));
    } catch (err) {
      console.log("Bulk export failed:", err?.message);
      say("error", "Export failed: Unable to fetch data from server.");
    } finally {
      setBusy(false);
    }
  };

  const barBtn = {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  };

  return (
    <>
      {count > 0 && (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: bottomOffset, paddingHorizontal: 16, zIndex: 40 }}>
          <View
            style={{
              backgroundColor: "#0f172a",
              borderRadius: 28,
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.15)",
              overflow: "hidden",
              shadowColor: "#000",
              shadowOpacity: 0.4,
              shadowRadius: 25,
              shadowOffset: { width: 0, height: 15 },
              elevation: 14,
            }}
          >
            <View style={{ height: 4, backgroundColor: "#6366f1" }} />
            <View style={{ padding: 18 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, paddingHorizontal: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#34d399" }} />
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>
                    Selected: {count} {count === 1 ? "Student" : "Students"}
                  </Text>
                </View>
                <Pressable
                  onPress={onClear}
                  accessibilityLabel="Deselect all"
                  style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name="close" size={16} color="rgba(255,255,255,0.8)" />
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable
                  onPress={() => setAiOpen(true)}
                  style={[barBtn, { backgroundColor: "#6d28d9", borderColor: "rgba(192,132,252,0.4)" }]}
                >
                  <Icon name="bolt" size={16} color="#e9d5ff" />
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>AI Analysis</Text>
                </Pressable>
                <Pressable onPress={() => setNotifyOpen(true)} style={barBtn}>
                  <Icon name="notifications" size={16} color="#93c5fd" />
                  <Text numberOfLines={2} style={{ color: "#fff", fontWeight: "800", fontSize: 12, textAlign: "center", flexShrink: 1 }}>
                    Notify on WhatsApp
                  </Text>
                </Pressable>
                <Pressable onPress={() => setExportOpen(true)} style={barBtn}>
                  <Icon name="ios_share" size={16} color="#7dd3fc" />
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>Export</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}

      <Toasts error={note?.type === "error" ? note.text : ""} success={note?.type === "ok" ? note.text : ""} />

      {/* Send one message to every selected mentee */}
      <BottomSheet visible={notifyOpen} onClose={() => setNotifyOpen(false)} dismissable={!busy}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: "900", color: COLORS.onSurface }}>Send Notification</Text>
          <Text style={{ fontSize: 13, fontWeight: "700", color: COLORS.outline, marginTop: 4 }}>
            To {count} selected {count === 1 ? "student" : "students"}
          </Text>
        </View>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Message..."
          placeholderTextColor={COLORS.outline}
          multiline
          textAlignVertical="top"
          style={{ minHeight: 110, backgroundColor: "#f8fafc", borderRadius: 14, padding: 16, fontSize: 15, color: COLORS.onSurface }}
        />
        {note?.type === "error" && notifyOpen ? (
          <Text style={{ color: "#dc2626", fontSize: 13, fontWeight: "700" }}>{note.text}</Text>
        ) : null}
        <Pressable
          disabled={busy}
          onPress={sendNotification}
          style={{ backgroundColor: "#2563eb", paddingVertical: 16, borderRadius: 16, alignItems: "center", opacity: busy ? 0.6 : 1 }}
        >
          <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>{busy ? "Sending..." : "Send Now"}</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={() => setNotifyOpen(false)} style={{ paddingVertical: 8, alignItems: "center" }}>
          <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Cancel</Text>
        </Pressable>
      </BottomSheet>

      <ExportSheet
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Students"
        subtitle={`Choose file format and date range to export ${count} selected student${count === 1 ? "" : "s"}.`}
        durations={["7", "30", "custom"]}
        onExport={runExport}
      />

      <AiDateFilterModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        title="AI Mentee Analysis"
        subtitle={`Analyzing ${count} selected mentees`}
        strategy="BULK_MENTEES"
        entityParams={{
          studentIds: ids,
          fallbackStudents: selected,
          userId,
        }}
      />
    </>
  );
}

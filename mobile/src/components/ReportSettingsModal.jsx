import React, { useState, useEffect } from "react";
import { View, Text, Pressable, TextInput, Switch, ActivityIndicator } from "react-native";
import BottomSheet, { SelectField } from "./BottomSheet";
import Icon from "./Icon";
import { COLORS } from "../theme";
import { postRequest, getRequest } from "../services/api";
import { exportReport, exportSuccessMessage } from "../lib/exportReport";

const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return fmt(d);
};

const Label = ({ children }) => (
  <Text style={{ fontSize: 11, fontWeight: "900", color: COLORS.outline, letterSpacing: 1, textTransform: "uppercase" }}>
    {children}
  </Text>
);

const Seg = ({ active, onPress, children }) => (
  <Pressable
    onPress={onPress}
    style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: active ? "#2563eb" : "transparent" }}
  >
    <Text style={{ fontSize: 10, fontWeight: "700", color: active ? "#fff" : COLORS.onSurfaceVariant }}>{children}</Text>
  </Pressable>
);

// Props: isOpen, onClose, userDetails, showToast(message, 'success' | 'error'),
//        isPushEnabled (default true => push banner hidden; pass false + onEnablePush to show it).
export default function ReportSettingsModal({ isOpen, onClose, userDetails, showToast, isPushEnabled = true, onEnablePush }) {
  const toast = (m, t) => showToast && showToast(m, t);

  const [autoReportStatus, setAutoReportStatus] = useState(false); // off until the counsellor switches it on
  const [reportFrequencyDays, setReportFrequencyDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderDays, setReminderDays] = useState(3);

  // Export Students panel
  const [groups, setGroups] = useState([]);
  const [subgroups, setSubgroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [selectedSubgroup, setSelectedSubgroup] = useState("all");
  const [datePreset, setDatePreset] = useState("LAST_30_DAYS");
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState("EXCEL");
  const [startDate, setStartDate] = useState(daysAgo(29));
  const [endDate, setEndDate] = useState(fmt(new Date()));

  const uid = userDetails?.user_id;

  useEffect(() => {
    if (isOpen && uid) {
      getRequest("/group-list", { user_id: uid }, (res) => {
        const data = res?.data?.data || res?.data;
        if (Array.isArray(data)) setGroups(data);
      });
    }
  }, [isOpen, uid]);

  useEffect(() => {
    if (isOpen && uid && selectedGroup && selectedGroup !== "all") {
      getRequest("/lable-list", { user_id: uid, center_id: selectedGroup }, (res) => {
        const data = res?.data?.data || res?.data;
        if (Array.isArray(data)) setSubgroups(data.map((l) => ({ id: l.label_id || l.id, name: l.label_name || l.name })));
        else setSubgroups([]);
      });
    } else {
      setSubgroups([]);
      setSelectedSubgroup("all");
    }
  }, [isOpen, uid, selectedGroup]);

  // Latest profile settings every time the sheet opens
  useEffect(() => {
    if (isOpen && uid) {
      getRequest("/counslor-user-profile", { user_id: uid }, (response) => {
        const res = response?.data;
        if (res?.code === 200 || res?.status === 1 || res?.success) {
          const profile = res.data?.user || {};
          setAutoReportStatus(profile.auto_report_status === 1);
          setReportFrequencyDays(profile.report_frequency_days || 7);
          setReminderEnabled(
            profile.reminder_enabled === 1 ||
              profile.reminder_enabled === true ||
              profile.reminder_status === 1 ||
              profile.reminder_status === true
          );
          setReminderDays(profile.reminder_days || 3);
        }
      });
    }
  }, [isOpen, uid]);

  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    setEndDate(fmt(new Date()));
    if (preset === "TODAY") setStartDate(fmt(new Date()));
    else if (preset === "LAST_7_DAYS") setStartDate(daysAgo(6));
    else if (preset === "LAST_30_DAYS") setStartDate(daysAgo(29));
  };

  const handleExportStudents = async () => {
    if (!uid) {
      toast("User details not loaded.", "error");
      return;
    }
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    if (datePreset === "CUSTOM" && (!dateRe.test(startDate) || !dateRe.test(endDate) || startDate > endDate)) {
      toast("Enter a valid date range (YYYY-MM-DD).", "error");
      return;
    }
    setIsExporting(true);
    try {
      const payload = {
        user_id: uid,
        center_id: selectedGroup === "all" ? "" : selectedGroup,
        label_id: selectedSubgroup === "all" ? "" : selectedSubgroup,
        filter:
          datePreset === "CUSTOM" ? "custom" : datePreset === "LAST_7_DAYS" ? "7days" : datePreset === "TODAY" ? "today" : "30days",
        start_date: startDate,
        end_date: endDate,
      };
      const res = await postRequest("/export-bulk-student-reports", payload);
      const data = res?.data;
      if (data?.status === 1 && Array.isArray(data.data) && data.data.length > 0) {
        const res = await exportReport(data.data, { format: exportFormat, startDate, endDate, baseName: `students_export_${startDate}_to_${endDate}` });
        toast(exportSuccessMessage(res), "success");
      } else {
        toast(data?.message?.[0] || data?.message || "No data available to export for selected filters.", "error");
      }
    } catch (err) {
      console.log("Export error:", err?.message);
      toast("Export failed: Unable to generate report", "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleToggleActivityReminders = (turningOn) => {
    setReminderEnabled(turningOn);
    postRequest(
      "/update-reminder-preferences",
      { user_id: uid, reminder_enabled: turningOn, reminder_days: reminderDays || 3 },
      (res) => {
        if (res?.data?.status !== 1 && !res?.data?.success && res?.data?.code !== 200) {
          toast("Failed to update reminder settings.", "error");
          setReminderEnabled(!turningOn);
        }
      }
    );
  };

  const handleSave = () => {
    setIsSubmitting(true);
    const emailPayload = {
      user_id: uid,
      auto_report_status: autoReportStatus ? 1 : 0,
      report_frequency_days: Number(reportFrequencyDays),
    };
    const reminderPayload = { user_id: uid, reminder_enabled: reminderEnabled ? 1 : 0, reminder_days: reminderDays };

    Promise.all([
      new Promise((resolve) => postRequest("/toggle-email-report", emailPayload, resolve)),
      new Promise((resolve) => postRequest("/update-reminder-preferences", reminderPayload, resolve)),
    ])
      .then(() => {
        setIsSubmitting(false);
        toast("Settings updated successfully!", "success");
        onClose && onClose();
      })
      .catch(() => {
        setIsSubmitting(false);
        toast("Failed to update settings.", "error");
      });
  };

  const inputBox = {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.onSurface,
  };

  const groupOptions = [
    { value: "all", label: "All Groups" },
    ...groups.map((g) => ({ value: g.id || g.center_id, label: g.name || g.group_name || `Group ${g.id}` })),
  ];
  const subgroupOptions = [{ value: "all", label: "All Subgroups" }, ...subgroups.map((s) => ({ value: s.id, label: s.name }))];
  const freqOptions = [
    { value: 3, label: "Every 3 Days" },
    { value: 7, label: "Weekly (Every 7 Days)" },
    { value: 14, label: "Bi-Weekly (Every 14 Days)" },
    { value: 30, label: "Monthly (Every 30 Days)" },
  ];

  return (
    <BottomSheet visible={isOpen} onClose={onClose}>
      <Text style={{ fontSize: 24, fontWeight: "800", color: COLORS.onSurface }}>Export Data</Text>

      {/* Export Students */}
      <View style={{ backgroundColor: "#f5f9ff", borderWidth: 1, borderColor: "#dbeafe", borderRadius: 24, padding: 20, gap: 16 }}>
        <View style={{ flexDirection: "row", gap: 14 }}>
          <View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: "#2563eb", alignItems: "center", justifyContent: "center" }}>
            <Icon name="file_download" size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: "800", color: COLORS.onSurface }}>Export Students</Text>
            <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: "500" }}>
              Select group and date range to export student data (Excel, PDF or CSV via share sheet).
            </Text>
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Label>Date Range</Label>
            <View style={{ flexDirection: "row", backgroundColor: "#fff", padding: 2, borderRadius: 8, borderWidth: 1, borderColor: "#e5e7eb" }}>
              <Seg active={datePreset === "TODAY"} onPress={() => handlePresetChange("TODAY")}>Today</Seg>
              <Seg active={datePreset === "LAST_7_DAYS"} onPress={() => handlePresetChange("LAST_7_DAYS")}>7 Days</Seg>
              <Seg active={datePreset === "LAST_30_DAYS"} onPress={() => handlePresetChange("LAST_30_DAYS")}>30 Days</Seg>
              <Seg active={datePreset === "CUSTOM"} onPress={() => handlePresetChange("CUSTOM")}>Custom</Seg>
            </View>
          </View>
          {datePreset === "CUSTOM" && (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9, fontWeight: "700", color: COLORS.outline }}>FROM</Text>
                <TextInput
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  maxLength={10}
                  keyboardType="numbers-and-punctuation"
                  style={inputBox}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9, fontWeight: "700", color: COLORS.outline }}>TO</Text>
                <TextInput
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  maxLength={10}
                  keyboardType="numbers-and-punctuation"
                  style={inputBox}
                />
              </View>
            </View>
          )}
        </View>

        <SelectField label="Group" value={selectedGroup} options={groupOptions} onChange={setSelectedGroup} />
        <SelectField
          label="Subgroup"
          value={selectedSubgroup}
          options={subgroupOptions}
          onChange={setSelectedSubgroup}
          disabled={selectedGroup === "all" || subgroups.length === 0}
        />

        <View style={{ gap: 6 }}>
          <Label>File Format</Label>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[["EXCEL", "Excel"], ["PDF", "PDF"], ["CSV", "CSV"]].map(([id, l]) => (
              <Pressable
                key={id}
                onPress={() => setExportFormat(id)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 12,
                  alignItems: "center",
                  borderWidth: 2,
                  borderColor: exportFormat === id ? "#2563eb" : "#e5e7eb",
                  backgroundColor: exportFormat === id ? "#eff6ff" : "#fff",
                }}
              >
                <Text style={{ fontWeight: "800", fontSize: 13, color: exportFormat === id ? "#2563eb" : "#475569" }}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable
          onPress={handleExportStudents}
          disabled={isExporting}
          style={{
            backgroundColor: "#2563eb",
            borderRadius: 16,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: isExporting ? 0.8 : 1,
          }}
        >
          {isExporting ? (
            <>
              <ActivityIndicator color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>Generating Export...</Text>
            </>
          ) : (
            <>
              <Icon name="file_download" size={18} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>Export {exportFormat === "EXCEL" ? "Excel" : exportFormat} Report</Text>
            </>
          )}
        </Pressable>
      </View>

      <View style={{ height: 1, backgroundColor: "#f3f4f6" }} />

      {!isPushEnabled && onEnablePush && (
        <View style={{ backgroundColor: "#1a73e8", borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
            <Icon name="notifications" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>Enable Reminders</Text>
            <Text style={{ color: "#dbeafe", fontSize: 12 }}>Get push notifications for mentee updates.</Text>
          </View>
          <Pressable onPress={onEnablePush} style={{ backgroundColor: "#fff", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 }}>
            <Text style={{ color: "#1a73e8", fontWeight: "700", fontSize: 12 }}>Allow</Text>
          </Pressable>
        </View>
      )}

      {/* Activity Reminders */}
      <View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.onSurface, fontWeight: "700" }}>Activity Reminders</Text>
            <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant }}>Get notified if you miss Sadhana</Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={handleToggleActivityReminders}
            trackColor={{ false: "#e5e7eb", true: "#f97316" }}
            thumbColor="#fff"
          />
        </View>
        {reminderEnabled && (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16 }}>
            <Text style={{ color: COLORS.onSurface, fontWeight: "700", fontSize: 13 }}>Remind me after missing</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#f8fafc", borderRadius: 12, overflow: "hidden" }}>
                <Pressable
                  onPress={() => reminderDays > 1 && setReminderDays(reminderDays - 1)}
                  style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name="remove" size={16} color={COLORS.outline} />
                </Pressable>
                <TextInput
                  value={String(reminderDays)}
                  onChangeText={(t) => setReminderDays(Math.min(30, Math.max(1, parseInt(t, 10) || 1)))}
                  keyboardType="number-pad"
                  style={{ width: 40, textAlign: "center", fontWeight: "700", fontSize: 14, color: COLORS.onSurface }}
                />
                <Pressable
                  onPress={() => reminderDays < 30 && setReminderDays(reminderDays + 1)}
                  style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name="add" size={16} color={COLORS.outline} />
                </Pressable>
              </View>
              <Text style={{ fontSize: 13, fontWeight: "700", color: COLORS.outline }}>days</Text>
            </View>
          </View>
        )}
        <View style={{ height: 1, backgroundColor: "#f3f4f6", marginTop: 16 }} />
      </View>

      {/* Email Reports */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: COLORS.onSurface, fontWeight: "700" }}>Email Reports</Text>
          <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant }}>Receive automated CSV mentee logs</Text>
        </View>
        <Switch
          value={!!autoReportStatus}
          onValueChange={setAutoReportStatus}
          trackColor={{ false: "#e5e7eb", true: "#1a73e8" }}
          thumbColor="#fff"
        />
      </View>

      <View style={{ opacity: autoReportStatus ? 1 : 0.4 }} pointerEvents={autoReportStatus ? "auto" : "none"}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <Text style={{ color: COLORS.onSurface, fontWeight: "700" }}>Report Frequency</Text>
          <View style={{ backgroundColor: "#eff6ff", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
            <Text style={{ color: "#2563eb", fontSize: 10, fontWeight: "900", textTransform: "uppercase" }}>
              Active: {reportFrequencyDays} Days
            </Text>
          </View>
        </View>
        <SelectField value={reportFrequencyDays} options={freqOptions} onChange={(v) => setReportFrequencyDays(Number(v))} />
        <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 8 }}>
          This determines how many days backwards the PDF looks.
        </Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 8 }}>
        <Pressable onPress={onClose} style={{ flex: 1, paddingVertical: 16, alignItems: "center" }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: COLORS.onSurfaceVariant }}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={handleSave}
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
            <>
              <ActivityIndicator color="#fff" />
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Saving...</Text>
            </>
          ) : (
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Save Settings</Text>
          )}
        </Pressable>
      </View>
    </BottomSheet>
  );
}

export { ReportSettingsModal };

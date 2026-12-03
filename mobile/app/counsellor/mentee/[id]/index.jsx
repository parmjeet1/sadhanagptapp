import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Image,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  Svg,
  Path,
  Line,
  Circle,
  Text as SvgText,
  TSpan,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  G,
} from "react-native-svg";
import Screen from "../../../../src/components/Screen";
import BottomNav from "../../../../src/components/BottomNav";
import Icon from "../../../../src/components/Icon";
import AiDateFilterModal from "../../../../src/components/AiDateFilterModal";
import { getRequest } from "../../../../src/services/api";
import { sendCounsellorNotification, whatsappLine } from "../../../../src/lib/counsellorNotify";
import AssignGroupSheet from "../../../../src/components/AssignGroupSheet";
import { useUser } from "../../../../src/hooks/useUser";

// --- Premium Chart Helpers (same math as web StudentReport / PersonalSadhanaAnalytics) ---
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const timeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  if (typeof timeStr === "number") return timeStr;
  if (typeof timeStr !== "string") return 0;
  const cleanTime = timeStr.trim().toUpperCase();
  if (!cleanTime.includes(":")) return Number(cleanTime) || 0;
  try {
    const period = cleanTime.includes("PM")
      ? "PM"
      : cleanTime.includes("AM")
      ? "AM"
      : null;
    const timePart = cleanTime.replace("AM", "").replace("PM", "").trim();
    let [hours, minutes] = timePart.split(":").map(Number);
    if (period === "PM" && hours < 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    return hours * 60 + (minutes || 0);
  } catch (e) {
    return 0;
  }
};

const minutesToTime = (totalMinutes) => {
  if (isNaN(totalMinutes) || totalMinutes === null) return "00:00 AM";
  let hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${String(minutes).padStart(2, "0")} ${ampm}`;
};

// Dark floating tooltip (matches web DailyTooltip: #0f172a card, white text, caret).
const DailyTooltip = ({ dateStr, value, label, left }) => {
  let displayDate = "";
  if (dateStr) {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) displayDate = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }
  const W = 104;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: left - W / 2,
        top: -58,
        width: W,
        alignItems: "center",
        zIndex: 50,
      }}
    >
      <View
        className="items-center rounded-2xl border px-4 py-2"
        style={{
          backgroundColor: "rgba(15,23,42,0.96)",
          borderColor: "rgba(255,255,255,0.1)",
          shadowColor: "#0f172a",
          shadowOpacity: 0.35,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }}
      >
        <Text
          className="font-sans-extrabold uppercase"
          style={{ fontSize: 9, letterSpacing: 1.5, color: "#94a3b8", marginBottom: 1 }}
        >
          {displayDate}
        </Text>
        <Text style={{ color: "#fff", fontSize: 15 }} className="font-sans-extrabold">
          {value}
          {label ? (
            <Text style={{ color: "#94a3b8", fontSize: 11 }} className="font-sans-bold">
              {" "}
              {label}
            </Text>
          ) : null}
        </Text>
      </View>
      {/* caret */}
      <View
        style={{
          width: 12,
          height: 12,
          backgroundColor: "#0f172a",
          transform: [{ rotate: "45deg" }],
          marginTop: -6,
          borderRightWidth: 1,
          borderBottomWidth: 1,
          borderColor: "rgba(255,255,255,0.05)",
        }}
      />
    </View>
  );
};

// react-native-svg reimplementation of the web MiniChart:
// smooth cubic line (#1a73e8), area fill, dashed #cbd5e1 gridlines, dark touch tooltip.
const MiniChart = ({ data, dates, color, label }) => {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [containerW, setContainerW] = useState(0);

  const svgWidth = 320;
  const svgHeight = 160;
  const margin = { top: 15, right: 15, bottom: 30, left: 45 };
  const width = svgWidth - margin.left - margin.right;
  const height = svgHeight - margin.top - margin.bottom;

  const isTimeType =
    label.toLowerCase() === "time" ||
    label.toLowerCase().includes("avg. time");

  const values = data.map((v) => {
    if (typeof v === "string" && v.includes(":")) return timeToMinutes(v);
    return Number(v || 0);
  });

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const step = width / Math.max(values.length - 1, 1);

  const points = values.map((val, i) => ({
    x: margin.left + i * step,
    y: margin.top + height - ((val - min) / range) * height,
  }));

  const pathData = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cpX = prev.x + (p.x - prev.x) / 2;
      return `C ${cpX} ${prev.y}, ${cpX} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaData = `${pathData} L ${points[points.length - 1].x} ${
    margin.top + height
  } L ${points[0].x} ${margin.top + height} Z`;

  const gradId = `grad-mentee-${label.replace(/[^a-zA-Z0-9]/g, "")}-${data.length}`;

  const yTicks = [max, min + range * 0.66, min + range * 0.33, min];
  const formatY = (v) =>
    isTimeType
      ? minutesToTime(Math.round(v))
      : Number(v) % 1 === 0
      ? v
      : Number(v).toFixed(1);

  const skipFactor = Math.ceil(data.length / 8);

  const handleTouch = (evt) => {
    if (!containerW) return;
    const rawX = evt.nativeEvent.locationX;
    const xInsideChart = (rawX / containerW) * svgWidth - margin.left;
    const percent = Math.max(0, Math.min(1, xInsideChart / width));
    const index = Math.round(percent * (data.length - 1));
    if (index >= 0 && index < data.length) setHoverIndex(index);
  };

  const activeIndex = hoverIndex !== null ? hoverIndex : points.length - 1;
  const activePoint = points[activeIndex];
  const tooltipLeft = containerW ? (activePoint.x / svgWidth) * containerW : 0;

  return (
    <View
      className="mt-8 w-full"
      style={{ aspectRatio: svgWidth / svgHeight }}
      onLayout={(e) => setContainerW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={handleTouch}
      onResponderMove={handleTouch}
      onResponderRelease={() => setTimeout(() => setHoverIndex(null), 900)}
    >
      {hoverIndex !== null && containerW > 0 && (
        <DailyTooltip
          dateStr={dates?.[hoverIndex] || ""}
          value={isTimeType ? minutesToTime(values[hoverIndex]) : data[hoverIndex]}
          label={isTimeType ? "" : label}
          left={tooltipLeft}
        />
      )}
      <Svg width="100%" height="100%" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
        <Defs>
          <SvgLinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <Stop offset="100%" stopColor={color} stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>

        <G opacity={0.6}>
          {/* Y axis dashed gridlines + labels */}
          {yTicks.map((yVal, idx) => {
            const yPos = margin.top + height - ((yVal - min) / range) * height;
            const fVal = formatY(yVal);
            const split = String(fVal).split(" ");
            return (
              <G key={`y-${idx}`}>
                <Line
                  x1={margin.left}
                  y1={yPos}
                  x2={margin.left + width}
                  y2={yPos}
                  stroke="#cbd5e1"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                {split.length > 1 ? (
                  <SvgText
                    x={margin.left - 8}
                    y={yPos}
                    fontSize="10"
                    fill="#64748b"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    <TSpan x={margin.left - 8} dy="-2">
                      {split[0]}
                    </TSpan>
                    <TSpan x={margin.left - 8} dy="10" fontSize="8">
                      {split[1]}
                    </TSpan>
                  </SvgText>
                ) : (
                  <SvgText
                    x={margin.left - 8}
                    y={yPos}
                    fontSize="10"
                    fill="#64748b"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    <TSpan x={margin.left - 8} dy="3">
                      {String(fVal)}
                    </TSpan>
                  </SvgText>
                )}
              </G>
            );
          })}

          {/* X axis dashed gridlines + date labels */}
          {points.map((p, idx) => {
            if (idx % skipFactor !== 0 && idx !== points.length - 1) return null;
            const dateStr = dates?.[idx];
            let d = null;
            if (dateStr) {
              const dp = new Date(dateStr);
              if (!isNaN(dp.getTime())) d = dp;
            }
            return (
              <G key={`x-${idx}`}>
                <Line
                  x1={p.x}
                  y1={margin.top}
                  x2={p.x}
                  y2={margin.top + height}
                  stroke="#cbd5e1"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                {d && (
                  <SvgText
                    x={p.x}
                    y={margin.top + height + 14}
                    fontSize="9"
                    fill="#94a3b8"
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    <TSpan x={p.x} dy="0">
                      {d.getDate()}
                    </TSpan>
                    <TSpan x={p.x} dy="10" fontSize="8">
                      {MONTHS[d.getMonth()]}
                    </TSpan>
                  </SvgText>
                )}
              </G>
            );
          })}
        </G>

        {/* Area fill */}
        <Path d={areaData} fill={`url(#${gradId})`} />

        {/* Smooth line */}
        <Path
          d={pathData}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Active point marker + guide (hover, else latest) */}
        <Line
          x1={activePoint.x}
          y1={margin.top}
          x2={activePoint.x}
          y2={margin.top + height}
          stroke={color}
          strokeWidth="1.5"
          strokeOpacity={hoverIndex !== null ? 0.4 : 0.1}
        />
        <Circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="5"
          fill="white"
          stroke={color}
          strokeWidth="2.5"
        />
      </Svg>
    </View>
  );
};

const DummyChart = ({ label }) => (
  <View className="mt-4 h-40 w-full items-center justify-center rounded-xl border border-dashed border-[#e2e8f0]">
    <Text className="text-[12px]" style={{ color: "#cbd5e1" }}>
      No data for {label}
    </Text>
  </View>
);

const formatValue = (val) => {
  if (val === null || val === undefined) return "0";
  const strVal = String(val);
  if (strVal.includes(":")) {
    const [h, m, s] = strVal.split(":").map((n) => parseInt(n, 10) || 0);
    return `${h * 60 + m + (s > 30 ? 1 : 0)}`;
  }
  return parseFloat(val).toFixed(1).replace(/\.0$/, "");
};

// The average shown beside each activity name. For time activities (Wakeup, Chanting completion, ...)
// the server sends a clock time like "05:30:12.5000"; show it as "5:30 AM" instead of turning it into minutes.
const formatAverage = (label, val) => {
  const isTime = String(label || "").toLowerCase().includes("time");
  if (!isTime) return val === null || val === undefined || val === "" ? "0" : formatValue(val);
  const strVal = String(val ?? "").trim();
  // no entries (server sends 0, empty, or nothing)
  if (strVal === "" || strVal === "0" || strVal === "0.00") return "—";
  if (!strVal.includes(":")) return formatValue(val);
  // "5:30 AM" / "1:45 PM" are shown as they are; "05:30:12" (24-hour) is turned into 12-hour time
  if (/[AP]M/i.test(strVal)) return timeToMinutes(strVal) % 1440 === 0 ? "12:00 AM" : minutesToTime(timeToMinutes(strVal));
  const [h, m, sec] = strVal.split(":").map((n) => parseFloat(n) || 0);
  const total = Math.round(h * 60 + m + (sec >= 30 ? 1 : 0)) % 1440;
  return total === 0 ? "12:00 AM" : minutesToTime(total);
};

const formatDateSnippet = (dateStr) => {
  if (!dateStr || dateStr === "N/A") return "N/A";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getDate()}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
};

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

const StudentReport = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { userDetails } = useUser();

  const [isLoading, setIsLoading] = useState(true);
  const [reportData, setReportData] = useState(null);
  const [activeTab, setActiveTab] = useState("7 Days");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [notificationDesc, setNotificationDesc] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isGroupEditOpen, setIsGroupEditOpen] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const fetchStudentDetails = useCallback(() => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);
    let filter =
      activeTab === "Month" ? "30days" : activeTab === "Custom" ? "custom" : "7days";
    getRequest(
      "/student-details",
      {
        user_id: userDetails.user_id,
        student_id: id,
        filter,
        start_date: customStartDate,
        end_date: customEndDate,
      },
      (response) => {
        if (response.data?.status === 1) setReportData(response.data.data);
        else showToast(response.data?.message || "Failed to load report");
        setIsLoading(false);
      }
    );
  }, [userDetails?.user_id, id, activeTab, customStartDate, customEndDate]);

  useEffect(() => {
    fetchStudentDetails();
  }, [fetchStudentDetails]);

  const handleSendNotification = async () => {
    if (!notificationDesc.trim()) return showToast("Please enter a message...");
    setIsSending(true);
    // Same reusable sender as Birds Eye View, with just this one student.
    const result = await sendCounsellorNotification({
      userId: userDetails.user_id,
      studentIds: [id],
      text: notificationDesc,
    });
    setIsSending(false);
    if (result.ok) {
      setIsNotificationModalOpen(false);
      showToast(["Notification Sent!", whatsappLine(result, 1)].filter(Boolean).join(" "));
      setNotificationDesc("");
    } else {
      showToast(result.message || "Failed to send notification");
    }
  };

  const studentInfo = reportData?.student || { name: "Loading..." };
  const avatarUri =
    studentInfo.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      studentInfo.name || "Student"
    )}&background=1a73e8&color=fff&bold=true`;

  return (
    <Screen>
      <View className="flex-1" style={{ backgroundColor: "#ffffff" }}>
        {/* Top App Bar */}
        <View className="w-full flex-row items-center justify-between border-b border-[#f1f5f9] px-6 py-5">
          <Pressable
            onPress={() => router.back()}
            className="h-8 w-8 items-center justify-center active:opacity-70"
          >
            <Icon name="arrow_back" size={26} color="#0f172a" />
          </Pressable>
          <Text className="font-sans-extrabold text-[18px] text-[#0f172a]">
            Mentee Report
          </Text>
          <Pressable
            onPress={() => setIsAiModalOpen(true)}
            className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5 active:opacity-90"
            style={{ backgroundColor: "#2563eb" }}
          >
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" }} />
            <Text className="font-sans-extrabold text-[12px]" style={{ color: "#fff" }}>
              AI Analysis
            </Text>
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 190, paddingHorizontal: 24, paddingTop: 32 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Profile Block */}
          <View className="mb-8 items-center">
            <View
              className="mb-4 rounded-full border-4 border-[#eff6ff]"
              style={{ width: 96, height: 96, ...CARD_SHADOW, shadowOpacity: 0.12 }}
            >
              <Image
                source={{ uri: avatarUri }}
                className="h-full w-full rounded-full"
                resizeMode="cover"
              />
            </View>

            <Text className="text-center font-sans-extrabold text-[24px] leading-7 text-[#0f172a]">
              {studentInfo.name}
            </Text>
            <Pressable
              onPress={() => setIsGroupEditOpen(true)}
              accessibilityLabel="Change group / subgroup"
              className="mb-3 mt-1 flex-row items-center gap-1.5 rounded-full px-3 py-1 active:opacity-70"
            >
              <Text className="font-sans-bold text-[13px] text-[#1a73e8]">
                {studentInfo.center_name || "No Group"} •{" "}
                {studentInfo.label_name || "No Label"}
              </Text>
              <Icon name="edit" size={14} color="#1a73e8" />
            </Pressable>

            <Pressable
              onPress={() => setIsAiModalOpen(true)}
              className="mb-5 flex-row items-center gap-2 rounded-full px-4 py-2 active:opacity-90"
              style={{ backgroundColor: "#2563eb" }}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" }} />
              <Text className="font-sans-extrabold text-[12px]" style={{ color: "#fff" }}>
                AI Sadhana Analysis
              </Text>
            </Pressable>

            {/* 3-cell stat grid */}
            <View className="w-full flex-row gap-2">
              <View className="flex-1 items-center rounded-2xl bg-[#f8fafc] p-3">
                <Text className="mb-1 font-sans-extrabold uppercase text-[#94a3b8]" style={{ fontSize: 10, letterSpacing: 1 }}>
                  Label
                </Text>
                <Text className="text-center font-sans-extrabold text-[13px] leading-4 text-[#1e293b]">
                  {studentInfo.label_name || "—"}
                </Text>
              </View>
              <View className="flex-1 items-center rounded-2xl bg-[#f8fafc] p-3">
                <Text className="mb-1 font-sans-extrabold uppercase text-[#94a3b8]" style={{ fontSize: 10, letterSpacing: 1 }}>
                  Birthday
                </Text>
                <Text className="text-center font-sans-extrabold text-[13px] leading-4 text-[#1e293b]">
                  {formatDateSnippet(studentInfo.birthday)}
                </Text>
              </View>
              <View className="flex-1 items-center rounded-2xl bg-[#f8fafc] p-3">
                <Text className="mb-1 font-sans-extrabold uppercase text-[#94a3b8]" style={{ fontSize: 10, letterSpacing: 1 }}>
                  Joined
                </Text>
                <Text className="text-center font-sans-extrabold text-[13px] leading-4 text-[#1e293b]">
                  {formatDateSnippet(studentInfo.created_at)}
                </Text>
              </View>
            </View>

            <View className="mt-3 flex-row items-center gap-2">
              <Icon name="mail" size={14} color="#94a3b8" />
              <Text className="font-sans-bold text-[12px] text-[#94a3b8]">
                {studentInfo.email || "N/A"}
              </Text>
            </View>
          </View>

          {/* Filter Control */}
          <View className="mb-8">
            <View className="flex-row rounded-full bg-[#f1f5f9] p-1">
              {["7 Days", "Month", "Custom"].map((t) => {
                const active = activeTab === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setActiveTab(t)}
                    className="flex-1 items-center rounded-full py-2"
                    style={
                      active
                        ? {
                            backgroundColor: "#1a73e8",
                            shadowColor: "#1a73e8",
                            shadowOpacity: 0.25,
                            shadowRadius: 8,
                            shadowOffset: { width: 0, height: 4 },
                            elevation: 3,
                          }
                        : undefined
                    }
                  >
                    <Text
                      className="font-sans-bold text-[14px]"
                      style={{ color: active ? "#ffffff" : "#94a3b8" }}
                    >
                      {t}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {activeTab === "Custom" && (
              <View className="mt-4 flex-row items-center gap-3">
                <TextInput
                  value={customStartDate}
                  onChangeText={setCustomStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  className="h-11 flex-1 rounded-xl bg-[#f1f5f9] px-3 text-[14px] text-[#0f172a]"
                />
                <Text className="text-[#64748b]">to</Text>
                <TextInput
                  value={customEndDate}
                  onChangeText={setCustomEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  className="h-11 flex-1 rounded-xl bg-[#f1f5f9] px-3 text-[14px] text-[#0f172a]"
                />
              </View>
            )}
          </View>

          {/* Activity chart cards */}
          {isLoading ? (
            <View className="items-center gap-3 py-20">
              <ActivityIndicator size="large" color="#1a73e8" />
              <Text className="font-sans-bold text-[#94a3b8]">Loading analysis...</Text>
            </View>
          ) : (
            <View className="gap-6">
              {reportData?.activities_analytics?.map((act) => (
                <View
                  key={act.activity_id}
                  className="rounded-2xl border border-[#f1f5f9] bg-white p-5"
                  style={CARD_SHADOW}
                >
                  <View className="flex-row items-start justify-between">
                    <Text className="flex-1 font-sans-extrabold text-[16px] text-[#0f172a]">
                      {act.name}
                    </Text>
                    <View className="items-end">
                      <Text className="font-sans-extrabold text-[20px] text-[#1a73e8]">
                        {formatAverage(act.label, act.value)}
                      </Text>
                      <Text className="font-sans-bold uppercase text-[#94a3b8]" style={{ fontSize: 10, letterSpacing: 1 }}>
                        {act.label}
                      </Text>
                    </View>
                  </View>
                  {act.daily_data && act.daily_data.length > 0 ? (
                    <MiniChart
                      data={act.daily_data.map((d) => d.count)}
                      dates={act.daily_data.map((d) => d.activity_date)}
                      color={act.color || "#1a73e8"}
                      label={act.label}
                    />
                  ) : (
                    <DummyChart label={act.label} />
                  )}
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Toast banner */}
        {toastMessage ? (
          <View className="absolute left-0 right-0 top-6 z-50 items-center">
            <View
              className="rounded-full px-6 py-3"
              style={{ backgroundColor: "#1f2937", ...CARD_SHADOW, shadowOpacity: 0.2 }}
            >
              <Text className="font-sans-bold text-[14px]" style={{ color: "#fff" }}>
                {toastMessage}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Fixed Bottom Action Bar (sits above BottomNav) */}
        <View
          className="absolute left-0 right-0 flex-row gap-3 px-6 py-4"
          style={{ bottom: 80, backgroundColor: "rgba(255,255,255,0.9)" }}
        >
          <Pressable
            onPress={() => setIsAiModalOpen(true)}
            className="h-14 flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl active:opacity-90"
            style={{ backgroundColor: "#2563eb" }}
          >
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" }} />
            <Text className="font-sans-extrabold text-[12px]" style={{ color: "#fff" }}>
              AI Analysis
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: `/counsellor/mentee/${id}/conversation`,
                params: { name: studentInfo.name || "Student" },
              })
            }
            className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-90"
            style={{
              backgroundColor: "#4c51bf",
              shadowColor: "#4c51bf",
              shadowOpacity: 0.3,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 6,
            }}
          >
            <Icon name="edit_note" size={18} color="#fff" />
            <Text className="font-sans-extrabold text-[12px]" style={{ color: "#fff" }}>
              Notes
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsNotificationModalOpen(true)}
            className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-90"
            style={{
              flex: 1.7,
              backgroundColor: "#1a73e8",
              shadowColor: "#1a73e8",
              shadowOpacity: 0.3,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 6,
            }}
          >
            <Icon name="notifications" size={18} color="#fff" />
            <Text className="font-sans-extrabold text-[12px]" style={{ color: "#fff" }}>
              Notify on WhatsApp
            </Text>
          </Pressable>
        </View>

        <BottomNav role="counsellor" />
      </View>

      <AiDateFilterModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        title="AI Mentee Analysis"
        subtitle={`Analyze Sadhana performance for ${studentInfo.name || "Mentee"}`}
        strategy="SINGLE_STUDENT"
        entityParams={{
          userId: userDetails?.user_id,
          studentId: id,
          studentName: studentInfo.name || "Mentee",
        }}
      />

      <AssignGroupSheet
        open={isGroupEditOpen}
        onClose={() => setIsGroupEditOpen(false)}
        userId={userDetails?.user_id}
        studentIds={[id]}
        title={`Group / Subgroup: ${studentInfo.name || "Mentee"}`}
        currentGroupName={studentInfo.center_name}
        currentSubgroupName={studentInfo.label_name}
        onAssigned={(msg) => {
          showToast(msg || "Group updated");
          fetchStudentDetails();
        }}
        onChanged={fetchStudentDetails}
      />

      {/* Notify bottom-sheet Modal */}
      <Modal
        visible={isNotificationModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsNotificationModalOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.4)" }}
          onPress={() => setIsNotificationModalOpen(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <Pressable
              onPress={() => {}}
              className="w-full rounded-t-[32px] bg-white p-8"
            >
              <Pressable
                onPress={() => setIsNotificationModalOpen(false)}
                className="absolute right-6 top-6 h-9 w-9 items-center justify-center rounded-full bg-[#f8fafc] active:opacity-80"
              >
                <Icon name="close" size={20} color="#94a3b8" />
              </Pressable>

              <Text className="mb-6 pr-10 font-sans-extrabold text-[20px] text-[#0f172a]">
                Send Notification
              </Text>

              <TextInput
                value={notificationDesc}
                onChangeText={setNotificationDesc}
                placeholder="Message..."
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                className="mb-6 rounded-xl bg-[#f8fafc] p-4 text-[15px] text-[#0f172a]"
                style={{ minHeight: 110 }}
              />

              <Pressable
                onPress={handleSendNotification}
                disabled={isSending}
                className="h-14 items-center justify-center rounded-2xl active:opacity-90"
                style={{
                  backgroundColor: "#1a73e8",
                  opacity: isSending ? 0.7 : 1,
                  shadowColor: "#1a73e8",
                  shadowOpacity: 0.2,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 5,
                }}
              >
                <Text className="font-sans-extrabold text-[15px]" style={{ color: "#fff" }}>
                  {isSending ? "Sending..." : "Send Now"}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setIsNotificationModalOpen(false)}
                className="h-12 items-center justify-center active:opacity-70"
              >
                <Text className="font-sans-bold text-[14px] text-[#94a3b8]">Cancel</Text>
              </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </Screen>
  );
};

export default StudentReport;

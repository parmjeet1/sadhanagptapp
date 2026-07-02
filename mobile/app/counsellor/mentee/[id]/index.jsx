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
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../../../src/components/Screen";
import BottomNav from "../../../../src/components/BottomNav";
import Icon from "../../../../src/components/Icon";
import { COLORS, SAFFRON_GRADIENT } from "../../../../src/theme";
import { getRequest, postRequest } from "../../../../src/services/api";
import { useUser } from "../../../../src/hooks/useUser";

// --- Premium Chart Helpers (same as web StudentReport / PersonalSadhanaAnalytics) ---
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

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// react-native-svg reimplementation of the web MiniChart:
// smooth cubic line, saffron area fill, dashed #ddc1b0 gridlines,
// latest point marked with a dot + faint vertical guide.
const MiniChart = ({ data, dates, color, label }) => {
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
  const lastIdx = points.length - 1;
  const lastPoint = points[lastIdx];
  const lastValueLabel = isTimeType
    ? minutesToTime(values[lastIdx])
    : String(data[lastIdx]);

  return (
    <View className="mt-2 w-full" style={{ aspectRatio: svgWidth / svgHeight }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
        <Defs>
          <SvgLinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <Stop offset="100%" stopColor={color} stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>

        {/* Y axis dashed gridlines + labels */}
        {yTicks.map((yVal, idx) => {
          const yPos = margin.top + height - ((yVal - min) / range) * height;
          const fVal = formatY(yVal);
          const split = String(fVal).split(" ");
          return (
            <React.Fragment key={`y-${idx}`}>
              <Line
                x1={margin.left}
                y1={yPos}
                x2={margin.left + width}
                y2={yPos}
                stroke="#ddc1b0"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity={0.7}
              />
              {split.length > 1 ? (
                <>
                  <SvgText
                    x={margin.left - 8}
                    y={yPos - 2}
                    fontSize="10"
                    fill="#8a7264"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    {split[0]}
                  </SvgText>
                  <SvgText
                    x={margin.left - 8}
                    y={yPos + 8}
                    fontSize="8"
                    fill="#8a7264"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    {split[1]}
                  </SvgText>
                </>
              ) : (
                <SvgText
                  x={margin.left - 8}
                  y={yPos + 3}
                  fontSize="10"
                  fill="#8a7264"
                  textAnchor="end"
                  fontWeight="bold"
                >
                  {String(fVal)}
                </SvgText>
              )}
            </React.Fragment>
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
            <React.Fragment key={`x-${idx}`}>
              <Line
                x1={p.x}
                y1={margin.top}
                x2={p.x}
                y2={margin.top + height}
                stroke="#ddc1b0"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity={0.7}
              />
              {d && (
                <>
                  <SvgText
                    x={p.x}
                    y={margin.top + height + 14}
                    fontSize="9"
                    fill="#8a7264"
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    {d.getDate()}
                  </SvgText>
                  <SvgText
                    x={p.x}
                    y={margin.top + height + 24}
                    fontSize="8"
                    fill="#8a7264"
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    {MONTHS[d.getMonth()]}
                  </SvgText>
                </>
              )}
            </React.Fragment>
          );
        })}

        {/* Saffron area fill */}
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

        {/* Latest point marker + faint guide */}
        <Line
          x1={lastPoint.x}
          y1={margin.top}
          x2={lastPoint.x}
          y2={margin.top + height}
          stroke={color}
          strokeWidth="1.5"
          strokeOpacity={0.1}
        />
        <Circle
          cx={lastPoint.x}
          cy={lastPoint.y}
          r="5"
          fill="white"
          stroke={color}
          strokeWidth="2.5"
        />
        <SvgText
          x={lastPoint.x}
          y={Math.max(lastPoint.y - 10, 10)}
          fontSize="11"
          fill={color}
          textAnchor={lastPoint.x > svgWidth - 40 ? "end" : "middle"}
          fontWeight="bold"
        >
          {lastValueLabel}
        </SvgText>
      </Svg>
    </View>
  );
};

const DummyChart = ({ label }) => (
  <View className="mt-2 h-40 w-full items-center justify-center rounded-xl border border-dashed border-hairline">
    <Text className="text-body-md" style={{ color: COLORS.outline }}>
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

const formatDateSnippet = (dateStr) => {
  if (!dateStr || dateStr === "N/A") return "N/A";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getDate()}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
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

  const handleSendNotification = () => {
    if (!notificationDesc.trim()) return showToast("Please enter a message...");
    setIsSending(true);
    postRequest(
      "/cusotm-notification",
      {
        user_id: userDetails.user_id,
        student_id: id,
        heading: "",
        description: notificationDesc,
      },
      (res) => {
        setIsSending(false);
        // Handle both { status: 1 } and { success: true } API response wrappers
        if (res.data?.status === 1 || res.data?.success === true) {
          setIsNotificationModalOpen(false);
          showToast("Notification Sent!");
          setNotificationDesc("");
        } else {
          showToast(res.data?.message || "Failed to send notification");
        }
      }
    );
  };

  const studentInfo = reportData?.student || { name: "Loading..." };
  const avatarUri =
    studentInfo.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      studentInfo.name || "Student"
    )}&background=f58220&color=fff&bold=true`;

  return (
    <Screen>
      <View className="flex-1">
        {/* Top App Bar */}
        <View className="w-full flex-row items-center justify-between border-b border-hairline bg-surface px-4 py-2">
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => router.back()}
              className="h-10 w-10 items-center justify-center active:opacity-80"
            >
              <Icon name="arrow_back" size={28} color={COLORS.primary} />
            </Pressable>
            <Text className="font-display text-headline-md text-primary">
              Mentee Report
            </Text>
          </View>
          <Pressable className="h-10 w-10 items-center justify-center active:opacity-80">
            <Icon name="more_vert" size={24} color={COLORS.primary} />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 200, paddingHorizontal: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Profile Block */}
          <View className="mb-8 items-center pt-6">
            <View className="relative mb-4">
              <View
                className="rounded-full border-[3px] border-hairline p-1"
                style={{ width: 96, height: 96 }}
              >
                <Image
                  source={{ uri: avatarUri }}
                  className="h-full w-full rounded-full"
                  resizeMode="cover"
                />
              </View>
              <View className="absolute bottom-0 right-0 h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-primary">
                <Icon name="verified" size={14} color="#fff" />
              </View>
            </View>

            <Text className="mb-1 text-center font-display text-headline-lg text-on-surface">
              {studentInfo.name}
            </Text>
            <Text
              className="mb-6 font-label-md text-label-md"
              style={{ color: COLORS.primaryContainer }}
            >
              {studentInfo.center_name || "No Group"} •{" "}
              {studentInfo.label_name || "No Label"}
            </Text>

            {/* 3-cell stat grid */}
            <View className="w-full flex-row gap-3">
              <View
                className="flex-1 items-center rounded-2xl border border-hairline bg-surface-container-low p-3"
                style={cardShadow}
              >
                <Text className="mb-1 font-label-sm text-label-sm uppercase text-outline">
                  Label
                </Text>
                <Text className="text-center font-sans-semibold text-body-md text-on-surface">
                  {studentInfo.label_name || "—"}
                </Text>
              </View>
              <View
                className="flex-1 items-center rounded-2xl border border-hairline bg-surface-container-low p-3"
                style={cardShadow}
              >
                <Text className="mb-1 font-label-sm text-label-sm uppercase text-outline">
                  Birthday
                </Text>
                <Text className="text-center font-sans-semibold text-body-md text-on-surface">
                  {formatDateSnippet(studentInfo.birthday)}
                </Text>
              </View>
              <View
                className="flex-1 items-center overflow-hidden rounded-2xl border border-hairline bg-surface-container-low p-3"
                style={cardShadow}
              >
                <Text className="mb-1 font-label-sm text-label-sm uppercase text-outline">
                  Joined
                </Text>
                <Text className="text-center font-sans-semibold text-body-md text-on-surface">
                  {formatDateSnippet(studentInfo.created_at)}
                </Text>
              </View>
            </View>

            <View className="mt-3 flex-row items-center gap-2">
              <Icon name="mail" size={16} color={COLORS.outline} />
              <Text className="font-sans-medium text-label-sm text-outline">
                {studentInfo.email || "N/A"}
              </Text>
            </View>
          </View>

          {/* Filter Control */}
          <View className="mb-8">
            <View className="flex-row gap-1 rounded-full border border-hairline bg-surface-container-lowest p-1">
              {["7 Days", "Month", "Custom"].map((t) => {
                const active = activeTab === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setActiveTab(t)}
                    className={`flex-1 items-center rounded-full py-2 ${
                      active ? "bg-primary-container" : ""
                    }`}
                  >
                    <Text
                      className="font-label-md text-label-md"
                      style={{ color: active ? "#fff" : COLORS.onSurfaceVariant }}
                    >
                      {t}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {activeTab === "Custom" && (
              <View className="mt-4 flex-row items-center gap-2">
                <TextInput
                  value={customStartDate}
                  onChangeText={setCustomStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outline}
                  autoCapitalize="none"
                  className="h-10 flex-1 rounded-xl border border-hairline bg-surface-container-low px-3 text-body-md text-on-surface"
                />
                <Text style={{ color: COLORS.onSurfaceVariant }}>to</Text>
                <TextInput
                  value={customEndDate}
                  onChangeText={setCustomEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outline}
                  autoCapitalize="none"
                  className="h-10 flex-1 rounded-xl border border-hairline bg-surface-container-low px-3 text-body-md text-on-surface"
                />
              </View>
            )}
          </View>

          {/* Activity chart cards */}
          {isLoading ? (
            <View className="items-center gap-3 py-20">
              <ActivityIndicator size="large" color={COLORS.primaryContainer} />
              <Text className="font-sans-bold text-on-surface-variant">
                Loading analysis...
              </Text>
            </View>
          ) : (
            <View className="gap-6">
              {reportData?.activities_analytics?.map((act) => (
                <View
                  key={act.activity_id}
                  className="rounded-2xl border border-hairline bg-surface-container-lowest p-5"
                  style={cardShadow}
                >
                  <View className="mb-2 flex-row items-start justify-between">
                    <Text className="flex-1 font-display text-headline-md text-on-surface">
                      {act.name}
                    </Text>
                    <View className="items-end">
                      <Text className="font-sans-bold text-headline-md text-primary">
                        {formatValue(act.value)}
                      </Text>
                      <Text className="font-label-sm text-label-sm uppercase text-on-surface-variant">
                        {act.label}
                      </Text>
                    </View>
                  </View>
                  {act.daily_data && act.daily_data.length > 0 ? (
                    <MiniChart
                      data={act.daily_data.map((d) => d.count)}
                      dates={act.daily_data.map((d) => d.activity_date)}
                      color={act.color || "#964900"}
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
          <View className="absolute left-0 right-0 top-4 z-50 items-center">
            <View className="rounded-full bg-inverse-surface px-6 py-3">
              <Text
                className="font-sans-bold text-sm"
                style={{ color: COLORS.inverseOnSurface }}
              >
                {toastMessage}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Fixed Bottom Action Bar (sits above BottomNav) */}
        <View
          className="absolute left-0 right-0 flex-row gap-3 border-t border-hairline bg-surface px-4 py-4"
          style={{ bottom: 72 }}
        >
          <Pressable
            onPress={() =>
              router.push(`/counsellor/mentee/${id}/conversation`)
            }
            className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-tertiary active:opacity-90"
            style={cardShadow}
          >
            <Icon name="edit_note" size={20} color="#fff" />
            <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>
              Counselling Notes
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsNotificationModalOpen(true)}
            className="h-14 flex-1 active:opacity-90"
          >
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                borderRadius: 999,
              }}
            >
              <Icon name="send" size={20} color="#fff" />
              <Text
                className="font-label-md text-label-md"
                style={{ color: "#fff" }}
              >
                Notify
              </Text>
            </LinearGradient>
          </Pressable>
        </View>

        <BottomNav role="counsellor" />
      </View>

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
              className="w-full rounded-t-2xl border-t border-hairline bg-surface-container-lowest p-6"
            >
              <View className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-outline-variant" />

              <View className="mb-6 flex-row items-center gap-4">
                <View className="h-12 w-12 overflow-hidden rounded-full border border-hairline">
                  <Image
                    source={{ uri: avatarUri }}
                    className="h-full w-full"
                    resizeMode="cover"
                  />
                </View>
                <View>
                  <Text className="font-display text-headline-md text-on-surface">
                    Send Notification
                  </Text>
                  <Text className="font-label-sm text-label-sm text-on-surface-variant">
                    To: {studentInfo.name}
                  </Text>
                </View>
              </View>

              <View className="mb-6">
                <Text className="mb-2 px-1 font-label-sm text-label-sm uppercase text-on-surface-variant">
                  Message
                </Text>
                <TextInput
                  value={notificationDesc}
                  onChangeText={setNotificationDesc}
                  placeholder="Type your encouragement or feedback..."
                  placeholderTextColor={COLORS.outline}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  className="rounded-2xl border border-hairline bg-surface-container-low p-4 text-body-md text-on-surface"
                  style={{ minHeight: 110 }}
                />
              </View>

              <View className="gap-3">
                <Pressable
                  onPress={handleSendNotification}
                  disabled={isSending}
                  className="h-14 active:opacity-90"
                  style={{ opacity: isSending ? 0.6 : 1 }}
                >
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      borderRadius: 999,
                    }}
                  >
                    <Text
                      className="font-label-md text-label-md"
                      style={{ color: "#fff" }}
                    >
                      {isSending ? "Sending..." : "Send Encouragement"}
                    </Text>
                  </LinearGradient>
                </Pressable>
                <Pressable
                  onPress={() => setIsNotificationModalOpen(false)}
                  className="h-12 items-center justify-center active:opacity-70"
                >
                  <Text className="font-label-md text-label-md text-on-surface-variant">
                    Cancel
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </Screen>
  );
};

const cardShadow = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export default StudentReport;

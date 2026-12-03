import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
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
import BottomNav from "../../src/components/BottomNav";
import SadhnaAssistantLauncher from "../../src/components/SadhnaAssistantLauncher";
import Icon from "../../src/components/Icon";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";
import { onSadhnaActivityUpdated } from "../../src/lib/sadhnaEvents";
import StudentExportModal from "../../src/components/StudentExportModal";
import AiDateFilterModal from "../../src/components/AiDateFilterModal";
import StudentNotificationsPanel from "../../src/components/StudentNotificationsPanel";

// Helper to convert time string (05:00 AM) to numeric minutes for graphing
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

    const total = hours * 60 + (minutes || 0);
    return Number.isFinite(total) ? total : 0;
  } catch (e) {
    return 0;
  }
};

const minutesToTime = (totalMinutes) => {
  if (isNaN(totalMinutes) || totalMinutes === null || totalMinutes === 0) return "00:00 AM";
  let hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${String(minutes).padStart(2, "0")} ${ampm}`;
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// react-native-svg reimplementation of the web HTML/SVG MiniChart.
// Smooth cubic line, soft area fill, dashed gridlines (blue design slate tones).
// Latest point marked with a dot + faint vertical guide and a floating value label.
const MiniChart = ({ data, dates, color, label }) => {
  const svgWidth = 320;
  const svgHeight = 160;
  const margin = { top: 15, right: 15, bottom: 30, left: 45 };
  const width = svgWidth - margin.left - margin.right;
  const height = svgHeight - margin.top - margin.bottom;

  const safeLabel = String(label ?? "");
  const isTimeType =
    safeLabel.toLowerCase() === "time" ||
    safeLabel.toLowerCase().includes("target") ||
    safeLabel.toLowerCase().includes("avg. time");

  // NaN/Infinity must never reach react-native-svg (invalid path/coords can crash the Android native view).
  const safeData = Array.isArray(data) && data.length > 0 ? data : [0, 0, 0, 0, 0, 0, 0];
  const values = safeData.map((v) => {
    const n = typeof v === "string" && v.includes(":") ? timeToMinutes(v) : Number(v || 0);
    return Number.isFinite(n) ? n : 0;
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
      const cpX1 = prev.x + (p.x - prev.x) / 2;
      const cpX2 = prev.x + (p.x - prev.x) / 2;
      return `C ${cpX1} ${prev.y}, ${cpX2} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaData = `${pathData} L ${points[points.length - 1].x} ${
    margin.top + height
  } L ${points[0].x} ${margin.top + height} Z`;

  const gradId = `grad-${safeLabel.replace(/[^a-zA-Z0-9]/g, "")}-${safeData.length}`;

  const yTicks = [max, min + range * 0.66, min + range * 0.33, min];
  const formatYValue = (v) => {
    if (isTimeType) return minutesToTime(Math.round(v));
    return Number(v) % 1 === 0 ? v : Number(v).toFixed(1);
  };

  const skipFactor = Math.max(1, Math.ceil(safeData.length / 8));
  const lastIdx = points.length - 1;
  const lastPoint = points[lastIdx];
  const lastValueLabel = isTimeType
    ? minutesToTime(values[lastIdx])
    : String(safeData[lastIdx]);

  return (
    <View className="mt-8 w-full" style={{ aspectRatio: svgWidth / svgHeight }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
        <Defs>
          <SvgLinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <Stop offset="100%" stopColor={color} stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>

        {/* Y axis gridlines + labels */}
        {yTicks.map((yVal, idx) => {
          const yPos = margin.top + height - ((yVal - min) / range) * height;
          const fVal = formatYValue(yVal);
          const splitVal = String(fVal).split(" ");
          return (
            <React.Fragment key={`y-${idx}`}>
              <Line
                x1={margin.left}
                y1={yPos}
                x2={margin.left + width}
                y2={yPos}
                stroke="#cbd5e1"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity={0.6}
              />
              {splitVal.length > 1 ? (
                <>
                  <SvgText
                    x={margin.left - 8}
                    y={yPos - 2}
                    fontSize="10"
                    fill="#64748b"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    {splitVal[0]}
                  </SvgText>
                  <SvgText
                    x={margin.left - 8}
                    y={yPos + 8}
                    fontSize="8"
                    fill="#64748b"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    {splitVal[1]}
                  </SvgText>
                </>
              ) : (
                <SvgText
                  x={margin.left - 8}
                  y={yPos + 3}
                  fontSize="10"
                  fill="#64748b"
                  textAnchor="end"
                  fontWeight="bold"
                >
                  {String(fVal)}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}

        {/* X axis gridlines + date labels */}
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
                stroke="#cbd5e1"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity={0.6}
              />
              {d && (
                <>
                  <SvgText
                    x={p.x}
                    y={margin.top + height + 14}
                    fontSize="9"
                    fill="#94a3b8"
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    {d.getDate()}
                  </SvgText>
                  <SvgText
                    x={p.x}
                    y={margin.top + height + 24}
                    fontSize="8"
                    fill="#94a3b8"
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

        {/* Latest point marker + guide */}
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

const Analytics = () => {
  const router = useRouter();
  const { userDetails } = useUser();
  const [activeTab, setActiveTab] = useState("Weekly");

  const todayDate = new Date().toISOString().split("T")[0];
  const lastWeekDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const [fromDate, setFromDate] = useState(lastWeekDate);
  const [toDate, setToDate] = useState(todayDate);
  const [activitiesData, setActivitiesData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const tabs = ["Weekly", "30 Days", "Custom"];

  const fetchAnalytics = () => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);

    const filterMap = {
      Weekly: "7days",
      "30 Days": "30days",
      Custom: "custom",
    };

    const params = {
      user_id: userDetails.user_id,
      filter: filterMap[activeTab] || "7days",
    };

    if (activeTab === "Custom") {
      params.start_date = fromDate;
      params.end_date = toDate;
    }

    getRequest("/student-activities-analytics", params, (response) => {
      console.log("Analytics response:", response);
      const res = response.data;
      const dataObj = res?.data || res;
      let payloadArray = [];

      if (Array.isArray(dataObj)) payloadArray = dataObj;
      else if (dataObj && Array.isArray(dataObj.activities_analytics))
        payloadArray = dataObj.activities_analytics;
      else if (dataObj && Array.isArray(dataObj.data))
        payloadArray = dataObj.data;

      const mapped = payloadArray.filter(Boolean).map((act) => {
        const chartData = Array.isArray(act.daily_data)
          ? act.daily_data.map((d) => {
              const rawCount = d?.count;
              if (typeof rawCount === "string" && rawCount.includes(":")) {
                return timeToMinutes(rawCount);
              }
              return Number(rawCount || 0);
            })
          : Array.isArray(act.data)
          ? act.data
          : [];

        const chartDates = Array.isArray(act.daily_data)
          ? act.daily_data.map((d) => d?.activity_date)
          : [];

        // Native React thematic mapping
        const n = String(act.name || "").toLowerCase();
        const t = String(act.activity_type || act.type || "").toLowerCase();
        const l = String(act.label || "").toLowerCase();

        let resolvedColor = act.color || "#1a73e8";
        let resolvedLabel = String(act.label || "Count");
        const unit = String(act.unit || "").toLowerCase();

        // Detect if it is a time type based on type or label or name
        const isTimeNode =
          t === "time" ||
          l.includes("time") ||
          l.includes("target") ||
          n.includes("time");

        // Blue web design per-activity palette
        if (isTimeNode) {
          resolvedColor = "#06b6d4";
          resolvedLabel = "Time";
        } else if (
          t === "min" ||
          t === "duration" ||
          unit === "min" ||
          l.includes("min")
        ) {
          resolvedColor = "#20c997";
          resolvedLabel = "Mins";
        } else if (n.includes("chant")) {
          resolvedColor = "#1a73e8";
          resolvedLabel = "Rounds";
        } else if (n.includes("read")) {
          resolvedColor = "#a855f7";
          resolvedLabel = "Mins";
        } else if (n.includes("meditat") || n.includes("hear")) {
          resolvedColor = "#20c997";
          resolvedLabel = "Mins";
        } else if (t === "numb" || t === "count") {
          resolvedColor = "#f59e0b";
          resolvedLabel = "Count";
        } else if (t === "boolean" || t === "yes/no" || t === "yes_no") {
          resolvedColor = "#10b981";
          resolvedLabel = "Times";
        }

        // Clean up time values and handle formatting
        let displayVal = act.value ?? act.average_count ?? 0;
        if (isTimeNode) {
          const dv = String(displayVal ?? "").trim();
          displayVal = dv === "" || dv === "0" || dv === "0.00" ? "—" : minutesToTime(timeToMinutes(dv));
        } else if (String(displayVal).includes(":")) {
          displayVal = String(displayVal).split(".")[0]; // Handle HH:mm:ss.ms
        }

        return {
          ...act,
          data: chartData.length > 0 ? chartData : [0, 0, 0, 0, 0, 0, 0],
          dates: chartDates,
          color: resolvedColor,
          value: displayVal,
          label: resolvedLabel,
          name: String(act.name || "ACTIVITY"),
          trend: String(act.trend || "Stable"),
          type: t,
        };
      });
      setActivitiesData(mapped);
      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, fromDate, toDate, userDetails]);

  // Live-refresh when the Sadhna Assistant saves a change.
  useEffect(() => {
    return onSadhnaActivityUpdated(() => fetchAnalytics());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, fromDate, toDate, userDetails]);

  return (
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: "#f8fafc" }}
    >
      <View className="flex-1 bg-[#f8fafc]">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 112 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="w-full self-center px-6" style={{ maxWidth: 448 }}>
            {/* Header */}
            <View className="flex-row items-center justify-between pt-4 pb-6">
              <Pressable
                onPress={() => router.push("/student/dashboard")}
                className="h-12 w-12 items-center justify-center rounded-full bg-white active:opacity-90"
                style={{
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.06,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 2,
                }}
              >
                <Icon name="chevron_left" size={24} color="#0f172a" />
              </Pressable>

              <View className="items-center">
                <Text className="font-sans-extrabold text-[#0f172a]" style={{ fontSize: 20 }}>
                  Analytics
                </Text>
                <View className="mt-1 flex-row items-center" style={{ gap: 8 }}>
                <Pressable
                  onPress={() => setIsAiModalOpen(true)}
                  className="active:opacity-90"
                >
                  <LinearGradient
                    colors={["#2563eb", "#4f46e5"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 4,
                      borderRadius: 999,
                    }}
                  >
                    <MotiView
                      from={{ opacity: 0.4 }}
                      animate={{ opacity: 1 }}
                      transition={{ loop: true, type: "timing", duration: 800 }}
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 999,
                        backgroundColor: "#fff",
                      }}
                    />
                    <Text
                      className="font-sans-extrabold uppercase"
                      style={{ color: "#fff", fontSize: 10, letterSpacing: 0.5 }}
                    >
                      AI Analysis
                    </Text>
                  </LinearGradient>
                </Pressable>
                <Pressable onPress={() => setIsExportModalOpen(true)} className="active:opacity-90">
                  <LinearGradient
                    colors={["#059669", "#0d9488"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 }}
                  >
                    <Icon name="file_download" size={12} color="#fff" />
                    <Text className="font-sans-extrabold uppercase" style={{ color: "#fff", fontSize: 10, letterSpacing: 0.5 }}>
                      Export
                    </Text>
                  </LinearGradient>
                </Pressable>
                </View>
              </View>

              <Pressable
                onPress={() => setShowNotifications(true)}
                className="h-12 w-12 items-center justify-center rounded-full bg-white active:opacity-90"
                style={{
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.06,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 2,
                }}
              >
                <Icon name="notifications" size={24} color="#0f172a" />
              </Pressable>
            </View>

            {/* Tabs / Segmented Control */}
            <View className="mb-6">
              <View
                className="flex-row items-center justify-between rounded-[24px] bg-white p-1.5"
                style={{
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.05,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 2,
                }}
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab;
                  return (
                    <Pressable
                      key={tab}
                      onPress={() => setActiveTab(tab)}
                      className={`flex-1 items-center rounded-[20px] py-3 ${
                        active ? "bg-[#1a73e8]" : ""
                      }`}
                      style={
                        active
                          ? {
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
                        className="font-sans-bold"
                        style={{
                          fontSize: 15,
                          color: active ? "#ffffff" : "#9ca3af",
                        }}
                      >
                        {tab}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Custom Date Picker Section */}
            {activeTab === "Custom" && (
              <MotiView
                from={{ opacity: 0, translateY: -8 }}
                animate={{ opacity: 1, translateY: 0 }}
                className="mb-8 flex-row items-center gap-4 rounded-[32px] border border-[#f1f5f9] bg-white p-6"
                style={{
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.05,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 3,
                }}
              >
                <View className="flex-1 gap-1.5">
                  <Text
                    className="ml-2 font-sans-extrabold uppercase text-[#9ca3af]"
                    style={{ fontSize: 10, letterSpacing: 1.5 }}
                  >
                    From
                  </Text>
                  <TextInput
                    value={fromDate}
                    onChangeText={setFromDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    className="rounded-2xl border border-transparent bg-[#f8fafc] px-4 py-3 font-sans-bold text-[#0f172a]"
                    style={{ fontSize: 14 }}
                  />
                </View>
                <View className="pt-5">
                  <Icon name="arrow_forward" size={20} color="#d1d5db" />
                </View>
                <View className="flex-1 gap-1.5">
                  <Text
                    className="ml-2 font-sans-extrabold uppercase text-[#9ca3af]"
                    style={{ fontSize: 10, letterSpacing: 1.5 }}
                  >
                    To
                  </Text>
                  <TextInput
                    value={toDate}
                    onChangeText={setToDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    className="rounded-2xl border border-transparent bg-[#f8fafc] px-4 py-3 font-sans-bold text-[#0f172a]"
                    style={{ fontSize: 14 }}
                  />
                </View>
              </MotiView>
            )}

            {/* Date Range Label */}
            {activeTab !== "Custom" && (
              <View className="mb-8 items-center">
                <Text className="font-sans-bold text-[#9ca3af]" style={{ fontSize: 16 }}>
                  {activeTab === "Weekly" ? "Last 7 Days" : "Last 30 Days"}
                </Text>
              </View>
            )}

            {/* Cards List */}
            <View className="gap-8" style={{ minHeight: 360 }}>
              {isLoading ? (
                <View className="items-center justify-center gap-3 pt-20">
                  <ActivityIndicator size="large" color="#1a73e8" />
                  <Text className="font-sans-medium text-[#64748b]">
                    Loading analytics...
                  </Text>
                </View>
              ) : activitiesData.length > 0 ? (
                activitiesData.map((activity, idx) => (
                  <MotiView
                    key={activity.name}
                    from={{ opacity: 0, translateY: 20 }}
                    animate={{ opacity: 1, translateY: 0 }}
                    transition={{ delay: idx * 100 }}
                    className="rounded-[40px] border border-[#f1f5f9] bg-white p-8"
                    style={{
                      shadowColor: "#000000",
                      shadowOpacity: 0.03,
                      shadowRadius: 40,
                      shadowOffset: { width: 0, height: 15 },
                      elevation: 4,
                    }}
                  >
                    {/* Trend Badge */}
                    <View className="absolute right-8 top-8">
                      <View
                        className={`flex-row items-center gap-1.5 rounded-full px-4 py-1.5 ${
                          activity.trend === "Stable"
                            ? "bg-[#f0f7ff]"
                            : "bg-[#f0fdf4]"
                        }`}
                      >
                        {activity.trend !== "Stable" && (
                          <Icon name="trending_up" size={14} color="#16a34a" />
                        )}
                        <Text
                          className="font-sans-extrabold"
                          style={{
                            fontSize: 12,
                            color:
                              activity.trend === "Stable" ? "#1a73e8" : "#16a34a",
                          }}
                        >
                          {activity.trend}
                        </Text>
                      </View>
                    </View>

                    <View className="mb-2">
                      <Text
                        className="font-sans-extrabold uppercase text-[#d1d5db]"
                        style={{ fontSize: 12, letterSpacing: 1.68 }}
                      >
                        {activity.name}
                      </Text>
                      <View className="mt-2 flex-row items-baseline gap-2">
                        <Text
                          className="font-sans-extrabold text-[#0f172a]"
                          style={{
                            fontSize: String(activity.value).length > 6 ? 32 : 48,
                            lineHeight: String(activity.value).length > 6 ? 34 : 50,
                          }}
                        >
                          {String(activity.value)}
                        </Text>
                        <Text
                          className="font-sans-bold text-[#9ca3af]"
                          style={{ fontSize: 17 }}
                        >
                          {activity.label}
                        </Text>
                      </View>
                    </View>

                    {/* Interactive Premium Chart */}
                    <MiniChart
                      data={activity.data}
                      dates={activity.dates}
                      color={activity.color}
                      label={activity.label}
                    />
                  </MotiView>
                ))
              ) : (
                <View className="items-center pt-10">
                  <Text className="font-sans-medium text-[#64748b]" style={{ fontSize: 18 }}>
                    No analytics data found
                  </Text>
                </View>
              )}
            </View>
          </View>
        </ScrollView>

        <SadhnaAssistantLauncher bottom={110} />
      <BottomNav role="student" />

        <AiDateFilterModal
          isOpen={isAiModalOpen}
          onClose={() => setIsAiModalOpen(false)}
          title="AI Sadhana Analysis"
          subtitle="Select date window for ChatGPT analysis"
          strategy="PERSONAL_SADHANA"
          entityParams={{ userId: userDetails?.user_id, counsellorName: userDetails?.name || "Student" }}
        />
        <StudentExportModal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} userDetails={userDetails} />
        <StudentNotificationsPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} userDetails={userDetails} />
      </View>
    </SafeAreaView>
  );
};

export default Analytics;

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import Svg, {
  Path,
  Line,
  Circle,
  Defs,
  LinearGradient,
  Stop,
  Text as SvgTextEl,
  Tspan,
} from "react-native-svg";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import StudentNotificationsPanel from "../../src/components/StudentNotificationsPanel";
import { getRequest } from "../../src/services/api";
import AiDateFilterModal from "../../src/components/AiDateFilterModal";
import StudentExportModal from "../../src/components/StudentExportModal";
import { useUser } from "../../src/hooks/useUser";

// Helper to convert time string (05:00 AM) to numeric minutes for graphing
const timeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  if (typeof timeStr === "number") return timeStr;
  if (typeof timeStr !== "string") return 0;

  const cleanTime = timeStr.trim().toUpperCase();
  if (!cleanTime.includes(":")) return Number(cleanTime) || 0;

  try {
    const period = cleanTime.includes("PM") ? "PM" : cleanTime.includes("AM") ? "AM" : null;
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Small shadow for the white header pill buttons (web: shadow-sm).
const SOFT_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

// Larger card shadow (web: 0 15px 40px rgba(0,0,0,0.03)).
const CARD_SHADOW = {
  shadowColor: "#000000",
  shadowOpacity: 0.05,
  shadowRadius: 40,
  shadowOffset: { width: 0, height: 15 },
  elevation: 5,
};

// Floating tooltip rendered above the chart (mirrors web DailyTooltip).
const DailyTooltip = ({ dateStr, value, label, x }) => {
  let displayDate = "";
  if (dateStr) {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) displayDate = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: x, top: -58, transform: [{ translateX: -55 }], zIndex: 50 }}
    >
      <View
        className="rounded-2xl px-4 py-2 items-center"
        style={{ backgroundColor: "rgba(15,23,42,0.95)", minWidth: 90 }}
      >
        {!!displayDate && (
          <Text
            className="font-sans-extrabold uppercase"
            style={{ fontSize: 9, letterSpacing: 2, color: "#9ca3af", marginBottom: 1 }}
          >
            {displayDate}
          </Text>
        )}
        <Text className="font-sans-extrabold" style={{ fontSize: 15, color: "#ffffff" }}>
          {value}
          {!!label && (
            <Text className="font-sans-bold" style={{ fontSize: 11, color: "#9ca3af" }}>
              {" "}
              {label}
            </Text>
          )}
        </Text>
      </View>
      <View
        style={{
          position: "absolute",
          bottom: -4,
          left: "50%",
          marginLeft: -6,
          width: 12,
          height: 12,
          backgroundColor: "#0f172a",
          transform: [{ rotate: "45deg" }],
        }}
      />
    </View>
  );
};

// Line chart reimplemented with react-native-svg. Line/area recolored to the web
// per-activity palette (passed in via `color`); slate gridlines; touch scrubbing.
const MiniChart = ({ data, dates, color, label }) => {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [layoutW, setLayoutW] = useState(0);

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

  const areaData = `${pathData} L ${points[points.length - 1].x} ${margin.top + height} L ${
    points[0].x
  } ${margin.top + height} Z`;

  const gradId = `grad-${safeLabel.replace(/[^a-zA-Z0-9]/g, "")}-${safeData.length}`;

  const yTicks = [max, min + range * 0.66, min + range * 0.33, min];
  const formatYValue = (v) => {
    if (isTimeType) return minutesToTime(Math.round(v));
    return Number(v) % 1 === 0 ? v : Number(v).toFixed(1);
  };

  const skipFactor = Math.max(1, Math.ceil(safeData.length / 8));

  // Touch scrubbing: map container x -> nearest data index (web onPointerMove).
  const handleTouch = (evt) => {
    if (!layoutW) return;
    const scaleX = svgWidth / layoutW;
    const xInsideChart = evt.nativeEvent.locationX * scaleX - margin.left;
    const percent = Math.max(0, Math.min(1, xInsideChart / width));
    const index = Math.round(percent * (safeData.length - 1));
    if (index >= 0 && index < safeData.length) setHoverIndex(index);
  };

  const activeIndex = hoverIndex !== null ? hoverIndex : points.length - 1;
  const activePoint = points[activeIndex];
  const tooltipX = layoutW ? (activePoint.x / svgWidth) * layoutW : 0;

  return (
    <View
      className="w-full mt-8"
      onLayout={(e) => setLayoutW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={handleTouch}
      onResponderMove={handleTouch}
      onResponderRelease={() => setTimeout(() => setHoverIndex(null), 1000)}
    >
      {hoverIndex !== null && (
        <DailyTooltip
          dateStr={dates?.[hoverIndex] || ""}
          value={isTimeType ? minutesToTime(values[hoverIndex]) : safeData[hoverIndex]}
          label={isTimeType ? "" : label}
          x={tooltipX}
        />
      )}

      <View style={{ aspectRatio: svgWidth / svgHeight, width: "100%" }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={color} stopOpacity="0.2" />
              <Stop offset="100%" stopColor={color} stopOpacity="0" />
            </LinearGradient>
          </Defs>

          {/* Y gridlines + labels */}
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
                  <SvgTextEl
                    x={margin.left - 8}
                    y={yPos}
                    fontSize="10"
                    fill="#64748b"
                    fontWeight="bold"
                    textAnchor="end"
                  >
                    <Tspan x={margin.left - 8} dy="-2">
                      {splitVal[0]}
                    </Tspan>
                    <Tspan x={margin.left - 8} dy="10" fontSize="8">
                      {splitVal[1]}
                    </Tspan>
                  </SvgTextEl>
                ) : (
                  <SvgTextEl
                    x={margin.left - 8}
                    y={yPos + 3}
                    fontSize="10"
                    fill="#64748b"
                    fontWeight="bold"
                    textAnchor="end"
                  >
                    {String(fVal)}
                  </SvgTextEl>
                )}
              </React.Fragment>
            );
          })}

          {/* X gridlines + date labels */}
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
                  <SvgTextEl
                    x={p.x}
                    y={margin.top + height + 14}
                    fontSize="9"
                    fill="#94a3b8"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    <Tspan x={p.x} dy="0">
                      {d.getDate()}
                    </Tspan>
                    <Tspan x={p.x} dy="10" fontSize="8">
                      {MONTHS[d.getMonth()]}
                    </Tspan>
                  </SvgTextEl>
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

          {/* Active point indicator (last point by default; follows touch) */}
          <Line
            x1={activePoint.x}
            y1={margin.top}
            x2={activePoint.x}
            y2={margin.top + height}
            stroke={color}
            strokeWidth="1.5"
            strokeOpacity={hoverIndex !== null ? 0.4 : 0.1}
          />
          <Circle cx={activePoint.x} cy={activePoint.y} r="5" fill="#ffffff" stroke={color} strokeWidth="2.5" />
          {hoverIndex === null && (
            <SvgTextEl
              x={activePoint.x}
              y={Math.max(activePoint.y - 10, 10)}
              fontSize="11"
              fill={color}
              textAnchor={activePoint.x > svgWidth - 40 ? "end" : "middle"}
              fontWeight="bold"
            >
              {isTimeType ? minutesToTime(values[activeIndex]) : String(safeData[activeIndex])}
            </SvgTextEl>
          )}
        </Svg>
      </View>
    </View>
  );
};

export default function PersonalSadhanaAnalytics() {
  const router = useRouter();
  const { userDetails } = useUser();
  const [showNotifications, setShowNotifications] = useState(false);
  const [activeTab, setActiveTab] = useState("Weekly");

  const todayDate = new Date().toISOString().split("T")[0];
  const lastWeekDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const [fromDate, setFromDate] = useState(lastWeekDate);
  const [toDate, setToDate] = useState(todayDate);
  const [activitiesData, setActivitiesData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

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
      else if (dataObj && Array.isArray(dataObj.data)) payloadArray = dataObj.data;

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

        // Detect if it is a time type based on type or label or name
        const isTimeNode = t === "time" || l.includes("time") || l.includes("target") || n.includes("time");

        // Blue web per-activity palette (recolored line/area per type)
        if (isTimeNode) {
          resolvedColor = "#06b6d4";
          resolvedLabel = "Time";
        } else if (n.includes("chant")) {
          resolvedColor = "#1a73e8";
          resolvedLabel = "Rounds";
        } else if (n.includes("read")) {
          resolvedColor = "#a855f7";
          resolvedLabel = "Mins";
        } else if (n.includes("meditat") || n.includes("hear") || l.includes("min")) {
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

  return (
    <Screen>
      <View className="flex-1 bg-[#f8fafc]">
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pt-4 pb-6">
          <Pressable
            onPress={() => router.push("/counsellor/dashboard")}
            className="w-12 h-12 rounded-full items-center justify-center active:opacity-90"
            style={{ backgroundColor: "#ffffff", ...SOFT_SHADOW }}
          >
            <Icon name="chevron_left" size={26} color="#0f172a" />
          </Pressable>

          <View className="items-center">
            <Text className="font-sans-extrabold" style={{ fontSize: 20, color: "#0f172a", letterSpacing: -0.4 }}>
              My Sadhana
            </Text>
            <View className="flex-row items-center" style={{ marginTop: 4, gap: 8 }}>
            <Pressable
              onPress={() => setIsAiModalOpen(true)}
              className="flex-row items-center rounded-full active:opacity-80"
              style={{ gap: 6, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: "#2563eb" }}
            >
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" }} />
              <Text className="font-sans-extrabold" style={{ fontSize: 10, color: "#fff", letterSpacing: 0.5 }}>
                AI ANALYSIS
              </Text>
            </Pressable>
              <Pressable
                onPress={() => setIsExportModalOpen(true)}
                className="flex-row items-center rounded-full active:opacity-80"
                style={{ gap: 6, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: "#059669" }}
              >
                <Icon name="file_download" size={12} color="#fff" />
                <Text className="font-sans-extrabold" style={{ fontSize: 10, color: "#fff", letterSpacing: 0.5 }}>
                  EXPORT
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={() => setShowNotifications(true)}
            className="w-12 h-12 rounded-full items-center justify-center active:opacity-90"
            style={{ backgroundColor: "#ffffff", ...SOFT_SHADOW }}
          >
            <Icon name="notifications" size={24} color="#0f172a" />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 112 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Segmented Control */}
          <View className="px-6 mb-6">
            <View
              className="flex-row items-center justify-between p-1.5 rounded-[24px]"
              style={{ backgroundColor: "#ffffff", ...SOFT_SHADOW }}
            >
              {tabs.map((tab) => {
                const active = activeTab === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => setActiveTab(tab)}
                    className="flex-1 py-3 rounded-[20px] items-center"
                    style={active ? { backgroundColor: "#1a73e8", ...SOFT_SHADOW } : {}}
                  >
                    <Text
                      className="font-sans-bold"
                      style={{ fontSize: 15, color: active ? "#ffffff" : "#94a3b8" }}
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
            <View className="px-6 mb-8">
              <View
                className="flex-row items-center gap-4 p-6 rounded-[32px]"
                style={{ backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#f1f5f9", ...SOFT_SHADOW }}
              >
                <View className="flex-1 gap-1.5">
                  <Text
                    className="font-sans-extrabold uppercase ml-2"
                    style={{ fontSize: 10, letterSpacing: 1.5, color: "#94a3b8" }}
                  >
                    From
                  </Text>
                  <TextInput
                    value={fromDate}
                    onChangeText={setFromDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    className="w-full font-sans-bold rounded-2xl py-3 px-4"
                    style={{ backgroundColor: "#f8fafc", color: "#0f172a", fontSize: 14 }}
                  />
                </View>
                <View className="pt-5">
                  <Icon name="arrow_forward" size={20} color="#cbd5e1" />
                </View>
                <View className="flex-1 gap-1.5">
                  <Text
                    className="font-sans-extrabold uppercase ml-2"
                    style={{ fontSize: 10, letterSpacing: 1.5, color: "#94a3b8" }}
                  >
                    To
                  </Text>
                  <TextInput
                    value={toDate}
                    onChangeText={setToDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    className="w-full font-sans-bold rounded-2xl py-3 px-4"
                    style={{ backgroundColor: "#f8fafc", color: "#0f172a", fontSize: 14 }}
                  />
                </View>
              </View>
            </View>
          )}

          {/* Date Range Label */}
          {activeTab !== "Custom" && (
            <View className="items-center mb-8">
              <Text className="font-sans-bold" style={{ fontSize: 16, color: "#94a3b8" }}>
                {activeTab === "Weekly" ? "Last 7 Days" : "Last 30 Days"}
              </Text>
            </View>
          )}

          {/* Cards List */}
          <View className="px-6 gap-8" style={{ minHeight: 320 }}>
            {isLoading ? (
              <View className="items-center justify-center pt-20 gap-3">
                <ActivityIndicator size="large" color="#1a73e8" />
                <Text className="font-sans-medium" style={{ color: "#64748b" }}>
                  Loading analytics...
                </Text>
              </View>
            ) : activitiesData.length > 0 ? (
              activitiesData.map((activity, idx) => {
                const isStable = activity.trend === "Stable";
                return (
                  <View
                    key={activity.name + idx}
                    className="rounded-[40px] p-8"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#f1f5f9",
                      ...CARD_SHADOW,
                    }}
                  >
                    {/* Trend badge */}
                    <View style={{ position: "absolute", top: 32, right: 32 }}>
                      <View
                        className="flex-row items-center gap-1.5 px-4 py-1.5 rounded-full"
                        style={{ backgroundColor: isStable ? "#f0f7ff" : "#f0fdf4" }}
                      >
                        {!isStable && <Icon name="trending_up" size={14} color="#16a34a" />}
                        <Text
                          className="font-sans-extrabold"
                          style={{ fontSize: 12, color: isStable ? "#1a73e8" : "#16a34a" }}
                        >
                          {activity.trend}
                        </Text>
                      </View>
                    </View>

                    {/* Activity name */}
                    <Text
                      className="font-sans-extrabold uppercase"
                      style={{ fontSize: 12, letterSpacing: 1.7, color: "#cbd5e1" }}
                    >
                      {activity.name}
                    </Text>

                    {/* Metric */}
                    <View className="flex-row items-baseline gap-2 mt-2">
                      <Text
                        className="font-sans-extrabold"
                        style={{
                          fontSize: String(activity.value).length > 6 ? 32 : 48,
                          color: "#0f172a",
                          letterSpacing: -0.5,
                        }}
                      >
                        {String(activity.value)}
                      </Text>
                      <Text className="font-sans-bold" style={{ fontSize: 17, color: "#94a3b8" }}>
                        {activity.label}
                      </Text>
                    </View>

                    {/* Chart */}
                    <MiniChart
                      data={activity.data}
                      dates={activity.dates}
                      color={activity.color}
                      label={activity.label}
                    />
                  </View>
                );
              })
            ) : (
              <View className="items-center pt-10">
                <Text className="font-sans-medium" style={{ fontSize: 18, color: "#64748b" }}>
                  No analytics data found
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <AiDateFilterModal
          isOpen={isAiModalOpen}
          onClose={() => setIsAiModalOpen(false)}
          title="Personal Sadhana Analysis"
          subtitle="Analyze your personal Sadhana performance with ChatGPT"
          strategy="PERSONAL_SADHANA"
          entityParams={{
            userId: userDetails?.user_id,
            counsellorName: userDetails?.name || "Counsellor",
          }}
        />

        <StudentExportModal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} userDetails={userDetails} />

        <StudentNotificationsPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} userDetails={userDetails} />
        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

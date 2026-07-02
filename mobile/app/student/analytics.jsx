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
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import Icon from "../../src/components/Icon";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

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

// react-native-svg reimplementation of the web HTML/SVG MiniChart.
// Smooth cubic line, soft area fill, dashed gridlines. Latest point marked
// with a dot + faint vertical guide and a floating value label.
const MiniChart = ({ data, dates, color, label }) => {
  const svgWidth = 320;
  const svgHeight = 160;
  const margin = { top: 15, right: 15, bottom: 30, left: 45 };
  const width = svgWidth - margin.left - margin.right;
  const height = svgHeight - margin.top - margin.bottom;

  const isTimeType =
    label.toLowerCase() === "time" ||
    label.toLowerCase().includes("target") ||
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
      const cpX1 = prev.x + (p.x - prev.x) / 2;
      const cpX2 = prev.x + (p.x - prev.x) / 2;
      return `C ${cpX1} ${prev.y}, ${cpX2} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaData = `${pathData} L ${points[points.length - 1].x} ${
    margin.top + height
  } L ${points[0].x} ${margin.top + height} Z`;

  const gradId = `grad-${label.replace(/[^a-zA-Z0-9]/g, "")}-${data.length}`;

  const yTicks = [max, min + range * 0.66, min + range * 0.33, min];
  const formatYValue = (v) => {
    if (isTimeType) return minutesToTime(Math.round(v));
    return Number(v) % 1 === 0 ? v : Number(v).toFixed(1);
  };

  const skipFactor = Math.ceil(data.length / 8);
  const lastIdx = points.length - 1;
  const lastPoint = points[lastIdx];
  const lastValueLabel = isTimeType
    ? minutesToTime(values[lastIdx])
    : String(data[lastIdx]);

  return (
    <View className="mt-8 w-full" style={{ aspectRatio: svgWidth / svgHeight }}>
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      >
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
                stroke="#ddc1b0"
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
                    fill="#8a7264"
                    textAnchor="end"
                    fontWeight="bold"
                  >
                    {splitVal[0]}
                  </SvgText>
                  <SvgText
                    x={margin.left - 8}
                    y={yPos + 8}
                    fontSize="8"
                    fill="#8a7264"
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
                stroke="#ddc1b0"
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

      const mapped = payloadArray.map((act) => {
        const chartData = Array.isArray(act.daily_data)
          ? act.daily_data.map((d) => {
              const rawCount = d.count;
              if (typeof rawCount === "string" && rawCount.includes(":")) {
                return timeToMinutes(rawCount);
              }
              return Number(rawCount || 0);
            })
          : Array.isArray(act.data)
          ? act.data
          : [];

        const chartDates = Array.isArray(act.daily_data)
          ? act.daily_data.map((d) => d.activity_date)
          : [];

        // Native React thematic mapping
        const n = (act.name || "").toLowerCase();
        const t = (act.activity_type || act.type || "").toLowerCase();
        const l = (act.label || "").toLowerCase();

        let resolvedColor = act.color || "#f58220";
        let resolvedLabel = act.label || "Count";
        const unit = (act.unit || "").toLowerCase();

        // Detect if it is a time type based on type or label or name
        const isTimeNode =
          t === "time" ||
          l.includes("time") ||
          l.includes("target") ||
          n.includes("time");

        // Warm saffron palette per-activity tones
        if (isTimeNode) {
          resolvedColor = "#9b423f";
          resolvedLabel = "Time";
        } else if (
          t === "min" ||
          t === "duration" ||
          unit === "min" ||
          l.includes("min")
        ) {
          resolvedColor = "#e7b96a";
          resolvedLabel = "Mins";
        } else if (n.includes("chant")) {
          resolvedColor = "#f58220";
          resolvedLabel = "Rounds";
        } else if (n.includes("read")) {
          resolvedColor = "#964900";
          resolvedLabel = "Pages";
        } else if (n.includes("meditat") || n.includes("hear")) {
          resolvedColor = "#e7b96a";
          resolvedLabel = "Mins";
        } else if (t === "numb" || t === "count") {
          resolvedColor = "#f58220";
          resolvedLabel = "Count";
        } else if (t === "boolean" || t === "yes/no" || t === "yes_no") {
          resolvedColor = "#7e5703";
          resolvedLabel = "Times";
        }

        // Clean up time values and handle formatting
        let displayVal = act.value ?? act.average_count ?? 0;
        if (isTimeNode) {
          displayVal = minutesToTime(timeToMinutes(String(displayVal)));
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
          name: act.name || "ACTIVITY",
          trend: act.trend || "Stable",
          type: t,
        };
      });
      setActivitiesData(mapped);
      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchAnalytics();
  }, [activeTab, fromDate, toDate, userDetails]);

  return (
    <Screen>
      <View className="flex-1">
        {/* Top App Bar */}
        <View className="w-full flex-row items-center justify-between border-b border-hairline bg-surface px-4 py-2">
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => router.push("/student/dashboard")}
              className="h-10 w-10 items-center justify-center active:opacity-80"
            >
              <Icon name="arrow_back" size={24} color={COLORS.primary} />
            </Pressable>
            <Text className="font-display text-headline-md text-tertiary">
              Analytics
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => router.push("/student/ai-chat")}
              className="active:opacity-90"
            >
              <LinearGradient
                colors={SAFFRON_GRADIENT}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 16,
                  paddingVertical: 6,
                  borderRadius: 999,
                }}
              >
                <Icon name="auto_awesome" size={16} color="#fff" />
                <Text
                  className="font-label-sm text-label-sm uppercase"
                  style={{ color: "#fff", letterSpacing: 1 }}
                >
                  Ask AI
                </Text>
              </LinearGradient>
            </Pressable>
            <Pressable
              onPress={() => {}}
              className="h-10 w-10 items-center justify-center active:opacity-80"
            >
              <Icon name="notifications" size={24} color={COLORS.primary} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 112, paddingHorizontal: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Segmented Control */}
          <View className="mt-6 flex-row rounded-full border border-hairline bg-surface-container-lowest p-1">
            {tabs.map((tab) => {
              const active = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  className={`flex-1 items-center rounded-full py-2 ${
                    active ? "bg-primary-container" : ""
                  }`}
                >
                  <Text
                    className="font-label-sm text-label-sm"
                    style={{ color: active ? "#fff" : COLORS.outline }}
                  >
                    {tab}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Custom Date Picker Section */}
          {activeTab === "Custom" && (
            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-6 flex-row items-center gap-4 rounded-2xl border border-hairline bg-surface-container-lowest p-5"
              style={{
                shadowColor: "#2a1e16",
                shadowOpacity: 0.05,
                shadowRadius: 30,
                shadowOffset: { width: 0, height: 10 },
                elevation: 4,
              }}
            >
              <View className="flex-1 gap-1.5">
                <Text className="ml-1 font-label-sm text-label-sm uppercase text-outline">
                  From
                </Text>
                <TextInput
                  value={fromDate}
                  onChangeText={setFromDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outline}
                  autoCapitalize="none"
                  className="rounded-xl border border-hairline bg-surface-container-low px-4 py-3 font-sans-semibold text-on-surface"
                  style={{ fontSize: 14 }}
                />
              </View>
              <View className="pt-5">
                <Icon name="arrow_forward" size={20} color={COLORS.outline} />
              </View>
              <View className="flex-1 gap-1.5">
                <Text className="ml-1 font-label-sm text-label-sm uppercase text-outline">
                  To
                </Text>
                <TextInput
                  value={toDate}
                  onChangeText={setToDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outline}
                  autoCapitalize="none"
                  className="rounded-xl border border-hairline bg-surface-container-low px-4 py-3 font-sans-semibold text-on-surface"
                  style={{ fontSize: 14 }}
                />
              </View>
            </MotiView>
          )}

          {/* Date Range Label */}
          {activeTab !== "Custom" && (
            <View className="mt-5 items-center">
              <Text className="font-sans-semibold text-body-md text-outline">
                {activeTab === "Weekly" ? "Last 7 Days" : "Last 30 Days"}
              </Text>
            </View>
          )}

          {/* Cards List */}
          <View className="mt-8 gap-6" style={{ minHeight: 360 }}>
            {isLoading ? (
              <View className="items-center justify-center gap-3 pt-20">
                <ActivityIndicator size="large" color={COLORS.primaryContainer} />
                <Text className="font-sans-medium text-on-surface-variant">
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
                  className="rounded-2xl border border-hairline bg-surface-container-lowest p-6"
                  style={{
                    shadowColor: "#2a1e16",
                    shadowOpacity: 0.05,
                    shadowRadius: 30,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 4,
                  }}
                >
                  {/* Trend Badge */}
                  <View className="absolute right-6 top-6">
                    <View
                      className={`flex-row items-center gap-1 rounded-full border px-3 py-1 ${
                        activity.trend === "Stable"
                          ? "border-hairline bg-surface-container-high"
                          : "border-green-100 bg-green-50"
                      }`}
                    >
                      <Icon
                        name={activity.trend === "Stable" ? "remove" : "trending_up"}
                        size={14}
                        color={
                          activity.trend === "Stable" ? COLORS.onSurfaceVariant : "#15803d"
                        }
                      />
                      <Text
                        className="font-sans-semibold uppercase"
                        style={{
                          fontSize: 10,
                          letterSpacing: 0.5,
                          color:
                            activity.trend === "Stable"
                              ? COLORS.onSurfaceVariant
                              : "#15803d",
                        }}
                      >
                        {activity.trend}
                      </Text>
                    </View>
                  </View>

                  <View className="mb-2">
                    <Text className="font-sans-semibold text-label-sm uppercase text-outline">
                      {activity.name}
                    </Text>
                    <View className="mt-2 flex-row items-baseline gap-2">
                      <Text
                        className="font-display text-tertiary"
                        style={{
                          fontSize: String(activity.value).length > 6 ? 28 : 32,
                          lineHeight: String(activity.value).length > 6 ? 32 : 36,
                        }}
                      >
                        {activity.value}
                      </Text>
                      <Text className="font-sans-medium text-body-md text-outline">
                        {activity.label}
                      </Text>
                    </View>
                  </View>

                  {/* Chart */}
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
                <Text className="font-sans-medium text-body-lg text-on-surface-variant">
                  No analytics data found
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <BottomNav role="student" />
      </View>
    </Screen>
  );
};

export default Analytics;

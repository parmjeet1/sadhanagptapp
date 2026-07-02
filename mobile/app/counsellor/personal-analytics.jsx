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
import Svg, { Path, Line, Defs, LinearGradient, Stop, Text as SvgTextEl } from "react-native-svg";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import { COLORS } from "../../src/theme";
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
    const period = cleanTime.includes("PM") ? "PM" : cleanTime.includes("AM") ? "AM" : null;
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Axis label helper: matches web (#8a7264, bold). `anchor` maps to textAnchor.
const SvgText = ({ x, y, fontSize, anchor = "end", children }) => (
  <SvgTextEl
    x={x}
    y={y}
    fontSize={fontSize}
    fill="#8a7264"
    fontWeight="bold"
    textAnchor={anchor}
  >
    {children}
  </SvgTextEl>
);

// Line chart reimplemented with react-native-svg (line path + saffron area fill + dashed gridlines).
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

  const areaData = `${pathData} L ${points[points.length - 1].x} ${margin.top + height} L ${
    points[0].x
  } ${margin.top + height} Z`;

  const gradId = `grad-${label.replace(/[^a-zA-Z0-9]/g, "")}-${data.length}`;

  const yTicks = [max, min + range * 0.66, min + range * 0.33, min];
  const formatYValue = (v) => {
    if (isTimeType) return minutesToTime(Math.round(v));
    return Number(v) % 1 === 0 ? v : Number(v).toFixed(1);
  };

  const skipFactor = Math.ceil(data.length / 8);

  return (
    <View className="w-full mt-8" style={{ aspectRatio: svgWidth / svgHeight }}>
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
                stroke="#ddc1b0"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity={0.6}
              />
              {splitVal.length > 1 ? (
                <>
                  <SvgText x={margin.left - 8} y={yPos - 2} fontSize="10">
                    {splitVal[0]}
                  </SvgText>
                  <SvgText x={margin.left - 8} y={yPos + 8} fontSize="8">
                    {splitVal[1]}
                  </SvgText>
                </>
              ) : (
                <SvgText x={margin.left - 8} y={yPos + 3} fontSize="10">
                  {String(fVal)}
                </SvgText>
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
                stroke="#ddc1b0"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity={0.6}
              />
              {d && (
                <>
                  <SvgText x={p.x} y={margin.top + height + 14} fontSize="9" anchor="middle">
                    {d.getDate()}
                  </SvgText>
                  <SvgText x={p.x} y={margin.top + height + 24} fontSize="8" anchor="middle">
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
      </Svg>
    </View>
  );
};

export default function PersonalSadhanaAnalytics() {
  const router = useRouter();
  const { userDetails } = useUser();
  const [activeTab, setActiveTab] = useState("Weekly");

  const todayDate = new Date().toISOString().split("T")[0];
  const lastWeekDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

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
      else if (dataObj && Array.isArray(dataObj.data)) payloadArray = dataObj.data;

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

        // Detect if it is a time type based on type or label or name
        const isTimeNode = t === "time" || l.includes("time") || l.includes("target") || n.includes("time");

        // Saffron design palette: line stroke is primary-container (#f58220) across all charts
        if (isTimeNode) {
          resolvedColor = "#f58220";
          resolvedLabel = "Time";
        } else if (n.includes("chant")) {
          resolvedColor = "#f58220";
          resolvedLabel = "Rounds";
        } else if (n.includes("read")) {
          resolvedColor = "#f58220";
          resolvedLabel = "Pages";
        } else if (n.includes("meditat") || n.includes("hear") || l.includes("min")) {
          resolvedColor = "#f58220";
          resolvedLabel = "Mins";
        } else if (t === "numb" || t === "count") {
          resolvedColor = "#f58220";
          resolvedLabel = "Count";
        } else if (t === "boolean" || t === "yes/no" || t === "yes_no") {
          resolvedColor = "#f58220";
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, fromDate, toDate, userDetails]);

  return (
    <Screen>
      <View className="flex-1 bg-background">
        {/* Top App Bar */}
        <View className="flex-row justify-between items-center px-4 py-3 bg-surface border-b border-hairline">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 items-center justify-center active:opacity-80"
          >
            <Icon name="arrow_back_ios_new" size={22} color={COLORS.tertiary} />
          </Pressable>

          <Text className="font-serif-header text-tertiary" style={{ fontSize: 24, lineHeight: 32 }}>
            My Sadhana
          </Text>

          <View className="w-10 h-10" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 112 }}
        >
          {/* Segmented Control */}
          <View className="mt-6">
            <View className="flex-row bg-surface-container-lowest p-1 rounded-full border border-hairline">
              {tabs.map((tab) => {
                const active = activeTab === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => setActiveTab(tab)}
                    className={`flex-1 py-2 items-center rounded-full ${
                      active ? "bg-primary-container" : ""
                    }`}
                  >
                    <Text
                      className="font-sans-semibold"
                      style={{
                        fontSize: 14,
                        letterSpacing: 0.7,
                        color: active ? COLORS.white : COLORS.outline,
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
            <View className="mt-6">
              <View className="bg-surface-container-low p-5 rounded-2xl border border-hairline flex-row items-center gap-4">
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-bold text-outline uppercase ml-1" style={{ fontSize: 10, letterSpacing: 1.5 }}>
                    From
                  </Text>
                  <TextInput
                    value={fromDate}
                    onChangeText={setFromDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={COLORS.outlineVariant}
                    className="w-full bg-surface-container-lowest text-on-surface font-sans-semibold rounded-xl py-3 px-4 border border-hairline"
                    style={{ fontSize: 14 }}
                  />
                </View>
                <View className="pt-5">
                  <Icon name="arrow_forward" size={20} color={COLORS.outline} />
                </View>
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-bold text-outline uppercase ml-1" style={{ fontSize: 10, letterSpacing: 1.5 }}>
                    To
                  </Text>
                  <TextInput
                    value={toDate}
                    onChangeText={setToDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={COLORS.outlineVariant}
                    className="w-full bg-surface-container-lowest text-on-surface font-sans-semibold rounded-xl py-3 px-4 border border-hairline"
                    style={{ fontSize: 14 }}
                  />
                </View>
              </View>
            </View>
          )}

          {/* Date Range Label */}
          {activeTab !== "Custom" && (
            <View className="items-center mt-6">
              <Text className="font-sans-semibold text-outline" style={{ fontSize: 15 }}>
                {activeTab === "Weekly" ? "Last 7 Days" : "Last 30 Days"}
              </Text>
            </View>
          )}

          {/* Cards List */}
          <View className="mt-8 gap-6" style={{ minHeight: 320 }}>
            {isLoading ? (
              <View className="items-center justify-center pt-20 gap-3">
                <ActivityIndicator size="large" color={COLORS.primaryContainer} />
                <Text className="text-outline font-sans-medium">Loading analytics...</Text>
              </View>
            ) : activitiesData.length > 0 ? (
              activitiesData.map((activity, idx) => {
                const isStable = activity.trend === "Stable";
                return (
                  <View
                    key={activity.name + idx}
                    className="bg-surface-container-lowest rounded-2xl p-6 border border-hairline"
                    style={{
                      shadowColor: "#2a1e16",
                      shadowOpacity: 0.05,
                      shadowRadius: 30,
                      shadowOffset: { width: 0, height: 10 },
                      elevation: 4,
                    }}
                  >
                    {/* Header row: label + trend badge */}
                    <View className="flex-row justify-between items-start mb-2">
                      <Text
                        className="font-sans-semibold text-outline uppercase"
                        style={{ fontSize: 12, letterSpacing: 1.5, flex: 1 }}
                      >
                        {activity.name}
                      </Text>
                      <View
                        className={`flex-row items-center gap-1 px-2 py-0.5 rounded-full border ${
                          isStable
                            ? "bg-surface-container-high border-hairline"
                            : "border-green-100"
                        }`}
                        style={isStable ? {} : { backgroundColor: "#f0fdf4" }}
                      >
                        <Icon
                          name={isStable ? "remove" : "trending_up"}
                          size={14}
                          color={isStable ? COLORS.onSurfaceVariant : "#15803d"}
                        />
                        <Text
                          className="font-sans-semibold uppercase"
                          style={{
                            fontSize: 10,
                            letterSpacing: 0.5,
                            color: isStable ? COLORS.onSurfaceVariant : "#15803d",
                          }}
                        >
                          {activity.trend}
                        </Text>
                      </View>
                    </View>

                    {/* Metric */}
                    <View className="flex-row items-baseline gap-2 mb-2">
                      <Text
                        className="font-display text-tertiary"
                        style={{ fontSize: String(activity.value).length > 6 ? 32 : 40 }}
                      >
                        {String(activity.value)}
                      </Text>
                      <Text className="text-outline" style={{ fontSize: 16 }}>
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
                <Text className="text-outline font-sans-medium" style={{ fontSize: 18 }}>
                  No analytics data found
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

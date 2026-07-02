import React, { useState, useEffect, useRef } from "react";
import { View, Text, Pressable, ScrollView, FlatList, ActivityIndicator, Alert } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT, activityVisual } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { NewActivityModal, EditActivityModal } from "../../src/components/ActivityModals";
import LogActivitySheet from "../../src/components/LogActivitySheet";
import { randomSloka } from "../../src/lib/slokas";

// Icon chip styling cycles through the palette — mirrors web getColors index cycling,
// but resolved through the shared theme activityVisual() as the guide requires.
const CHIP_PALETTE = [
  { chip: COLORS.primaryFixed, icon: COLORS.primary },
  { chip: "#ffdad7", icon: COLORS.tertiary },
  { chip: COLORS.secondaryFixed, icon: COLORS.secondary },
  { chip: COLORS.primaryFixedDim, icon: COLORS.primary },
  { chip: "#e8e6ff", icon: "#4b3fbf" },
];
const getColors = (index) => CHIP_PALETTE[index % CHIP_PALETTE.length];

// Compute a 0..1 progress fraction from a "count / target" progress string (best-effort,
// presentation-only; underlying data/status computed exactly per web logic).
const progressFraction = (act) => {
  if (!act) return 0;
  const isBoolean = act.type === "YES/NO" || act.type === "boolean";
  if (isBoolean) return act.status === "Completed" ? 1 : 0;
  if (act.status === "Completed") return 1;
  const parts = String(act.progress || "").split("/");
  if (parts.length < 2) return 0;
  const cur = parseFloat(String(parts[0]).replace(/[^\d.]/g, ""));
  const tgt = parseFloat(String(parts[1]).replace(/[^\d.]/g, ""));
  if (!isFinite(cur) || !isFinite(tgt) || tgt <= 0) return 0;
  return Math.max(0, Math.min(1, cur / tgt));
};

const statusStyle = (status) => {
  if (status === "Completed") return { bg: "#E8F5E9", fg: "#2E7D32" };
  if (status === "In Progress") return { bg: COLORS.secondaryFixed, fg: COLORS.secondary };
  return { bg: COLORS.surfaceContainerHigh, fg: COLORS.outline }; // Pending
};

export default function StudentDashboard() {
  const { userDetails } = useUser();
  const router = useRouter();
  const [activities, setActivities] = useState([]);
  const [dates, setDates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sloka] = useState(() => randomSloka());
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNewActivityOpen, setIsNewActivityOpen] = useState(false);
  const [isEditActivityOpen, setIsEditActivityOpen] = useState(false);
  const [activityToEdit, setActivityToEdit] = useState(null);
  const [logActivity, setLogActivity] = useState(null);

  // Exact Match to Mentor Logic: fetchDailyReport inside fetchActivities chain
  const fetchDailyReport = async (dateObj, currentActivities) => {
    const resolveActivities = currentActivities || activities;
    if (!resolveActivities || !Array.isArray(resolveActivities) || resolveActivities.length === 0) {
      setIsLoading(false);
      return;
    }

    if (!userDetails?.user_id) return;

    try {
      setIsLoading(true);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
      const dd = String(dateObj.getDate()).padStart(2, "0");
      const formattedDate = `${yyyy}-${mm}-${dd}`;

      const payload = { user_id: userDetails.user_id, activity_date: formattedDate };

      postRequest("/report-as-per-date", payload, (response) => {
        if (!response?.data) {
          setIsLoading(false);
          return;
        }
        const res = response.data;
        if (res?.data?.daily_reports && Array.isArray(res.data.daily_reports)) {
          const reports = res.data.daily_reports;
          setActivities((prev) =>
            (prev || []).map((act) => {
              const report = reports.find((r) => String(r.activity_id) === String(act.id));
              const count = report ? report.count : 0;

              const isTimeType = act.type === "TIME" || act.type === "time";
              const target = act.target || (isTimeType ? "05:00 AM" : 10);
              const isBoolean = act.type === "YES/NO" || act.type === "boolean";

              let newProgress = "";
              let newStatus = "Pending";

              if (isBoolean) {
                newProgress = "";
                newStatus = count > 0 ? "Completed" : "Pending";
              } else if (isTimeType) {
                // Return 'actual / target', so the slider receives '5:00 AM / 08:00 AM'
                newProgress = `${count || "00:00 AM"} / ${target}`;
                newStatus = count ? "Completed" : "Pending"; // Time activities are complete if they have any logged time
              } else {
                newProgress = `${count} / ${target}`;
                newStatus = count >= target ? "Completed" : "Pending";
              }

              return { ...act, progress: newProgress, status: newStatus };
            })
          );
        } else {
          // No reports for this day or API failed, reset all counts to 0
          setActivities((prev) =>
            (prev || []).map((act) => {
              const isTimeType = act.type === "TIME" || act.type === "time";
              const target = act.target || (isTimeType ? "05:00 AM" : 10);
              const isBoolean = act.type === "YES/NO" || act.type === "boolean";
              return {
                ...act,
                progress: isBoolean ? "" : isTimeType ? `0 / ${target}` : `0 / ${target}`,
                status: "Pending",
              };
            })
          );
        }
        setIsLoading(false);
      });
    } catch (e) {
      console.error(e);
      setIsLoading(false);
    }
  };

  const fetchActivities = async () => {
    try {
      const user_id = userDetails?.user_id;
      if (!user_id) {
        setIsLoading(false);
        return;
      }

      getRequest("/activity-list", { user_id }, (response) => {
        const { message, type } = processResponse(response.data);
        const res = response.data;
        if (type !== "success") {
          Alert.alert("Error", Array.isArray(message) ? message[0] : String(message));
          setIsLoading(false);
          return;
        }

        const acctvtines_list = res?.data?.all_activities;

        if (Array.isArray(acctvtines_list) && acctvtines_list.length > 0) {
          const transformed = acctvtines_list.map((act, index) => {
            const colors = getColors(index);
            const typeMap = { numb: "COUNT", min: "DURATION", time: "TIME", boolean: "YES/NO", yes_no: "YES/NO" };

            return {
              id: act.activity_id,
              title: act.name,
              type: typeMap[act.activity_type] || "COUNT",
              progress: act.activity_type === "time" ? `0 / ${act.target || "05:00"}` : `0 / ${act.target || 10}`,
              status: "Pending",
              iconChipColor: colors.chip,
              iconSymbolColor: colors.icon,
              iconName: activityVisual(act.name).icon,
              unit: act.unit,
              description: act.description,
              target: act.target,
              visibility: act.status,
            };
          });

          setActivities(transformed);

          // Fetch progress for currently active date
          setDates((prevDates) => {
            const activeDateObj = prevDates?.find((d) => d.active)?.fullDate || new Date();
            fetchDailyReport(activeDateObj, transformed);
            return prevDates;
          });
        } else {
          setActivities([]);
          setIsLoading(false);
        }
      });
    } catch (error) {
      console.error("Fetch Activities Error:", error);
      setIsLoading(false);
    }
  };

  const hasFetchedNotif = useRef(false);
  useEffect(() => {
    if (userDetails?.user_id && !hasFetchedNotif.current) {
      fetchActivities();

      // Initial notification check for badge
      hasFetchedNotif.current = true;
      getRequest("/student-notification-list", { user_id: userDetails.user_id, page_no: 1 }, (res) => {
        if (res.data?.status === 1) {
          const list = Array.isArray(res.data.data) ? res.data.data : res.data.data?.data || [];
          // Count only unread (status '0' or 0)
          const unread = list.filter((n) => String(n.status) === "0").length;
          setUnreadCount(unread);
        }
      });
    }
  }, [userDetails?.user_id]);

  // Generate the last 30 days starting with 30 days ago, ending at Today
  useEffect(() => {
    const generatedDates = [];
    const today = new Date();
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      generatedDates.push({
        id: `date-${i}`,
        day: days[d.getDay()],
        date: d.getDate().toString(),
        month: months[d.getMonth()],
        fullDate: d,
        active: i === 0, // Today is active by default
      });
    }
    setDates(generatedDates);
  }, []);

  const handleDateSelect = (id) => {
    setDates((prev) => {
      const newDates = prev.map((d) => ({ ...d, active: d.id === id }));
      const selected = newDates.find((d) => d.active);
      if (selected) {
        fetchDailyReport(selected.fullDate);
      }
      return newDates;
    });
  };

  // ---- Activity write handlers (payloads copied EXACTLY from web StudentDashboard) ---- //

  const activeDateObj = () => dates?.find((d) => d.active)?.fullDate || new Date();

  const formatDate = (dateObj) => {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  // Add new activity -> POST /add-acitivity, then re-run fetchActivities().
  const handleAddActivity = (activityData) => {
    try {
      let unit = "count";
      let activityType = "numb";
      switch (activityData.trackingType) {
        case "Count": unit = "rounds"; activityType = "numb"; break;
        case "Duration": unit = "min"; activityType = "min"; break;
        case "Time": unit = "time"; activityType = "time"; break;
        case "Yes/No": unit = "boolean"; activityType = "yes_no"; break;
      }

      const payload = {
        user_id: userDetails.user_id,
        name: activityData.name,
        target: activityType === "yes_no" ? 0 : (activityData.target ? (activityType === "time" ? activityData.target : Number(activityData.target)) : null),
        unit: unit,
        activity_type: activityType,
        status: activityData.status || "0",
      };

      postRequest("/add-acitivity", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          setIsNewActivityOpen(false);
          fetchActivities();
        } else {
          Alert.alert("Error", Array.isArray(message) ? message[0] : String(message));
        }
      });
    } catch (error) {
      console.error("Error creating activity:", error);
      Alert.alert("Error", error.message || "Failed to create activity");
    }
  };

  const handleEditClick = (activity) => {
    if (!activity) return;
    setActivityToEdit(activity);
    setIsEditActivityOpen(true);
  };

  // Edit activity -> POST /edit-acitivity, then re-run fetchActivities().
  const handleSaveActivity = (updatedActivityData) => {
    try {
      let unit = "count";
      let activityType = "numb";
      switch (updatedActivityData.trackingType) {
        case "Count": unit = "rounds"; activityType = "numb"; break;
        case "Duration": unit = "min"; activityType = "min"; break;
        case "Time": unit = "time"; activityType = "time"; break;
        case "Yes/No": unit = "boolean"; activityType = "yes_no"; break;
      }

      const payload = {
        activity_id: updatedActivityData.id,
        user_id: userDetails.user_id,
        name: updatedActivityData.name,
        target: activityType === "yes_no" ? 0 : (updatedActivityData.target ? (activityType === "time" ? updatedActivityData.target : Number(updatedActivityData.target)) : null),
        unit: unit,
        activity_type: activityType,
        status: updatedActivityData.status || "0",
      };

      postRequest("/edit-acitivity", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          setIsEditActivityOpen(false);
          fetchActivities();
        } else {
          Alert.alert("Error", Array.isArray(message) ? message[0] : String(message));
        }
      });
    } catch (error) {
      console.error("Error editing activity:", error);
      Alert.alert("Error", error.message || "Failed to edit activity");
    }
  };

  // Delete activity -> confirm via Alert -> POST /delete-acitivity.
  const handleDeleteActivity = (id) => {
    Alert.alert("Delete Activity", "Are you sure you want to delete this activity?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          try {
            const payload = { activity_id: id, user_id: userDetails.user_id };
            postRequest("/delete-acitivity", payload, (response) => {
              const { message, type } = processResponse(response.data);
              if (type === "success") {
                setActivities((prev) => (prev || []).filter((act) => act.id !== id));
                setIsEditActivityOpen(false);
              } else {
                Alert.alert("Error", Array.isArray(message) ? message[0] : String(message));
              }
            });
          } catch (error) {
            console.error("Error deleting activity:", error);
            Alert.alert("Error", error.message);
          }
        },
      },
    ]);
  };

  // Log daily progress -> POST /add-daily-report (payload copied EXACTLY from web ActivityCard),
  // then refetch that date's report.
  const handleLogSave = async (finalVal) => {
    if (!logActivity) return;
    const dObj = activeDateObj();
    const formattedDate = formatDate(dObj);

    const payload = {
      activity_id: logActivity.id,
      count: finalVal,
      activity_date: formattedDate,
      user_id: userDetails.user_id,
    };

    await new Promise((resolve) => {
      postRequest("/add-daily-report", payload, (response) => {
        const { message, type } = processResponse(response?.data);
        if (type !== "success") {
          Alert.alert("Error", Array.isArray(message) ? message[0] : String(message));
        }
        resolve();
      });
    });

    // Refetch this date's report so the card reflects the new count/status.
    fetchDailyReport(dObj);
  };

  // Resolve today's date for marking the "Today" pill
  const todayObj = new Date();
  const isSameDay = (a, b) =>
    a && b && a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();

  // Greeting name from the logged-in user (falls back gracefully)
  const greetingName = userDetails?.name || userDetails?.first_name || "Devotee";

  // Auto-scroll the date strip to the right so "Today" is visible on mount.
  const dateListRef = useRef(null);
  const hasScrolledRef = useRef(false);
  const onDateStripLayout = () => {
    if (dates.length > 0 && !hasScrolledRef.current && dateListRef.current) {
      hasScrolledRef.current = true;
      requestAnimationFrame(() => {
        try {
          dateListRef.current?.scrollToEnd({ animated: false });
        } catch (e) {}
      });
    }
  };

  const renderDate = ({ item }) => {
    const isToday = isSameDay(item.fullDate, todayObj);
    if (item.active) {
      return (
        <Pressable onPress={() => handleDateSelect(item.id)} className="active:opacity-90 mx-1">
          <LinearGradient
            colors={SAFFRON_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              width: 56,
              height: 80,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: "#964900",
              shadowOpacity: 0.15,
              shadowRadius: 30,
              shadowOffset: { width: 0, height: 10 },
              elevation: 6,
            }}
          >
            <Text className="font-label-md text-label-md uppercase" style={{ color: "#fff", letterSpacing: 1 }}>
              {isToday ? "Today" : item.day}
            </Text>
            <Text className="font-headline-md text-headline-md" style={{ color: "#fff", fontWeight: "800" }}>
              {item.date}
            </Text>
          </LinearGradient>
        </Pressable>
      );
    }
    return (
      <Pressable
        onPress={() => handleDateSelect(item.id)}
        className="w-12 h-16 rounded-full border border-hairline items-center justify-center active:opacity-80"
      >
        <Text className="font-label-sm text-label-sm text-on-surface">{isToday ? "Today" : item.day}</Text>
        <Text className="font-body-lg text-body-lg text-on-surface" style={{ fontWeight: "700" }}>
          {item.date}
        </Text>
      </Pressable>
    );
  };

  return (
    <Screen>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 112 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top App Bar */}
        <View className="flex-row items-center justify-between px-5 py-4">
          <Text className="font-headline-md text-headline-md text-tertiary">My Sadhana</Text>
          <Pressable onPress={() => setUnreadCount(0)} className="relative active:opacity-80">
            <Icon name="notifications" size={26} color={COLORS.primary} />
            {unreadCount > 0 ? (
              <View
                className="absolute -top-1 -right-1 h-4 w-4 items-center justify-center rounded-full"
                style={{ backgroundColor: COLORS.secondary, borderWidth: 2, borderColor: COLORS.surface }}
              >
                <Text style={{ color: "#fff", fontSize: 9, fontWeight: "700" }}>
                  {unreadCount > 9 ? "9+" : String(unreadCount)}
                </Text>
              </View>
            ) : (
              <View
                className="absolute top-0 right-0 rounded-full"
                style={{ width: 10, height: 10, backgroundColor: COLORS.secondary, borderWidth: 2, borderColor: COLORS.surface }}
              />
            )}
          </Pressable>
        </View>

        {/* Hero Greeting */}
        <View className="px-5 mb-6">
          <Text className="font-headline-md text-headline-md text-on-surface-variant" style={{ fontStyle: "italic" }}>
            Hari Bol, {greetingName}
          </Text>
          <Text className="font-body-md text-body-md text-outline mt-1">
            May your focus today be as steady as a flame.
          </Text>
        </View>

        {/* 30-Day Date Strip */}
        <View className="mb-8" onLayout={onDateStripLayout}>
          <FlatList
            ref={dateListRef}
            data={dates}
            keyExtractor={(item) => item.id}
            renderItem={renderDate}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 12, alignItems: "center" }}
          />
        </View>

        {/* Sadhana Activities */}
        <View className="px-5">
          {isLoading ? (
            <View className="items-center justify-center pt-10 gap-3">
              <ActivityIndicator size="large" color={COLORS.primaryContainer} />
              <Text className="font-body-md text-body-md text-outline">Loading activities...</Text>
            </View>
          ) : activities?.length > 0 ? (
            <View style={{ gap: 16 }}>
              {activities.map((act) => {
                if (!act) return null;
                const s = statusStyle(act.status);
                const frac = progressFraction(act);
                const targetLabel =
                  act.type === "YES/NO"
                    ? "Yes / No"
                    : act.progress
                    ? act.progress
                    : `Target: ${act.target ?? "-"}`;
                return (
                  <Pressable
                    key={act.id}
                    onPress={() => setLogActivity(act)}
                    className="rounded-2xl border border-hairline bg-surface-container-lowest p-4 active:opacity-90"
                    style={{
                      shadowColor: "#2a1e16",
                      shadowOpacity: 0.05,
                      shadowRadius: 30,
                      shadowOffset: { width: 0, height: 10 },
                      elevation: 4,
                    }}
                  >
                    <View className="flex-row items-center">
                      <View
                        className="h-12 w-12 items-center justify-center rounded-full"
                        style={{ backgroundColor: act.iconChipColor }}
                      >
                        <Icon name={act.iconName} size={24} color={act.iconSymbolColor} />
                      </View>
                      <View className="flex-1 ml-3">
                        <Text className="font-headline-md text-body-md text-on-surface" style={{ fontWeight: "700" }}>
                          {act.title}
                        </Text>
                        <Text className="font-label-sm text-label-sm text-outline mt-0.5">{targetLabel}</Text>
                      </View>
                      <View className="rounded-full px-3 py-1" style={{ backgroundColor: s.bg }}>
                        <Text className="font-label-sm text-label-sm" style={{ color: s.fg, fontWeight: "700" }}>
                          {act.status}
                        </Text>
                      </View>
                      <Pressable
                        onPress={(e) => { e.stopPropagation && e.stopPropagation(); handleEditClick(act); }}
                        hitSlop={8}
                        className="ml-2 p-1 active:opacity-70"
                      >
                        <Icon name="edit" size={20} color={COLORS.outlineVariant} />
                      </Pressable>
                    </View>

                    {/* Progress bar (track + fill) */}
                    <View
                      className="mt-4 rounded-full overflow-hidden"
                      style={{ height: 8, backgroundColor: COLORS.surfaceContainerHigh }}
                    >
                      <View
                        style={{
                          height: 8,
                          width: `${Math.round(frac * 100)}%`,
                          borderRadius: 999,
                          backgroundColor: act.status === "Completed" ? COLORS.sage : COLORS.primaryContainer,
                        }}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View className="items-center pt-10">
              <Text className="font-headline-md text-headline-md text-on-surface-variant">No activities found</Text>
              <Text className="font-body-md text-body-md text-outline mt-1">Tap the + button to add one</Text>
            </View>
          )}
        </View>

        {/* Quote Card — only after the page has finished loading */}
        {!isLoading && (
          <View className="px-5 mt-10 mb-6">
            <View
              className="rounded-2xl p-6"
              style={{
                backgroundColor: COLORS.tertiary,
                borderLeftWidth: 4,
                borderLeftColor: COLORS.secondary,
                overflow: "hidden",
              }}
            >
              <Text className="font-headline-md text-headline-md" style={{ color: "#fff", fontStyle: "italic" }}>
                "{sloka.text}"
              </Text>
              <Text
                className="font-label-md text-label-md mt-4 uppercase"
                style={{ color: COLORS.secondaryFixed, letterSpacing: 2 }}
              >
                {sloka.ref}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* FAB -> open New Activity modal */}
      <Pressable
        onPress={() => setIsNewActivityOpen(true)}
        className="absolute right-6 active:opacity-90"
        style={{ bottom: 96 }}
      >
        <LinearGradient
          colors={SAFFRON_GRADIENT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: 64,
            height: 64,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#964900",
            shadowOpacity: 0.35,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
            elevation: 10,
          }}
        >
          <Icon name="add" size={34} color="#fff" />
        </LinearGradient>
      </Pressable>

      <BottomNav role="student" />

      {/* Write feature modals */}
      <NewActivityModal
        isOpen={isNewActivityOpen}
        onClose={() => setIsNewActivityOpen(false)}
        onSave={handleAddActivity}
      />
      <EditActivityModal
        isOpen={isEditActivityOpen}
        onClose={() => setIsEditActivityOpen(false)}
        activityToEdit={activityToEdit}
        onSave={handleSaveActivity}
        onDelete={handleDeleteActivity}
      />
      <LogActivitySheet
        isOpen={!!logActivity}
        onClose={() => setLogActivity(null)}
        activity={logActivity}
        onSave={handleLogSave}
      />
    </Screen>
  );
}

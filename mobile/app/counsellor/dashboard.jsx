import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT, activityVisual } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { NewActivityModal, EditActivityModal } from "../../src/components/ActivityModals";
import LogActivitySheet from "../../src/components/LogActivitySheet";

// Chip palette cycles through the Devotional Premium tokens (mirrors web getColors).
const getColors = (index) => {
  const palettes = [
    { bg: "#ffdcc6", text: "#964900", bar: "#f58220" },
    { bg: "#ffdad7", text: "#9b423f", bar: "#9b423f" },
    { bg: "#ffdead", text: "#7e5703", bar: "#7e5703" },
    { bg: "#ffb786", text: "#964900", bar: "#964900" },
    { bg: "#eef2ff", text: "#4338ca", bar: "#4338ca" },
  ];
  return palettes[index % palettes.length];
};

export default function CounsellorDashboard() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [activities, setActivities] = useState([]);
  const [dates, setDates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNewActivityOpen, setIsNewActivityOpen] = useState(false);
  const [isEditActivityOpen, setIsEditActivityOpen] = useState(false);
  const [activityToEdit, setActivityToEdit] = useState(null);
  const [logActivity, setLogActivity] = useState(null);

  // Fetch a single day's report and merge counts/status into the activities list.
  const fetchDailyReport = async (dateObj, currentActivities) => {
    const resolveActivities = currentActivities || activities;
    if (!resolveActivities || resolveActivities.length === 0) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
      const dd = String(dateObj.getDate()).padStart(2, "0");
      const formattedDate = `${yyyy}-${mm}-${dd}`;

      const payload = { user_id: userDetails.user_id, activity_date: formattedDate };

      postRequest("/report-as-per-date", payload, (response) => {
        const res = response.data;
        if (res?.data?.daily_reports && Array.isArray(res.data.daily_reports)) {
          const reports = res.data.daily_reports;
          setActivities((prev) =>
            prev.map((act) => {
              const report = reports.find(
                (r) => String(r.activity_id) === String(act.id)
              );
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
                newProgress = `${count || "00:00 AM"} / ${target}`;
                newStatus = count ? "Completed" : "Pending";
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
            prev.map((act) => {
              const isTimeType = act.type === "TIME" || act.type === "time";
              const target = act.target || (isTimeType ? "05:00 AM" : 10);
              const isBoolean = act.type === "YES/NO" || act.type === "boolean";
              return {
                ...act,
                progress: isBoolean
                  ? ""
                  : isTimeType
                  ? `0 / ${target}`
                  : `0 / ${target}`,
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

  // 1. Fetch activities from API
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
          Alert.alert("Error", Array.isArray(message) ? message[0] : message);
          setIsLoading(false);
          return;
        }

        const acctvtines_list = res?.data?.all_activities;

        if (Array.isArray(acctvtines_list) && acctvtines_list.length > 0) {
          const transformed = acctvtines_list.map((act, index) => {
            const colors = getColors(index);
            const typeMap = {
              numb: "COUNT",
              min: "DURATION",
              time: "TIME",
              boolean: "YES/NO",
              yes_no: "YES/NO",
            };

            return {
              id: act.activity_id,
              title: act.name,
              type: typeMap[act.activity_type] || "COUNT",
              progress:
                act.activity_type === "time"
                  ? `0 / ${act.target || "05:00"}`
                  : `0 / ${act.target || 10}`,
              status: "Pending",
              iconBgColor: colors.bg,
              iconColor: colors.text,
              barColor: colors.bar,
              unit: act.unit,
              description: act.description,
              target: act.target,
              visibility: act.status,
            };
          });

          setActivities(transformed);

          // Fetch progress for currently active date
          setDates((prevDates) => {
            const activeDateObj =
              prevDates.find((d) => d.active)?.fullDate || new Date();
            fetchDailyReport(activeDateObj, transformed);
            return prevDates;
          });
        } else {
          setIsLoading(false);
        }
      });
    } catch (error) {
      console.error("Fetch Activities Error:", error);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  // 2. Generate the last 30 days (chronological, Today last & active).
  useEffect(() => {
    const generatedDates = [];
    const today = new Date();
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      generatedDates.push({
        id: `date-${i}`,
        day: days[d.getDay()],
        date: d.getDate().toString(),
        month: months[d.getMonth()],
        fullDate: d,
        active: i === 0,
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

    fetchDailyReport(dObj);
  };

  const greetingName =
    userDetails?.name || userDetails?.first_name || "Devotee";

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-background">
        {/* Top App Bar */}
        <View className="w-full flex-row justify-between items-center px-6 py-4 bg-surface border-b border-hairline">
          <Text className="font-serif-header text-headline-md-mobile text-tertiary">
            My Sadhana
          </Text>
          <View className="flex-row items-center gap-4">
            <Pressable
              onPress={() => router.push("/counsellor/personal-analytics")}
              className="active:opacity-80"
            >
              <Icon name="insights" size={26} color={COLORS.primary} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/counsellor/notifications")}
              className="relative active:opacity-80"
            >
              <Icon name="notifications" size={26} color={COLORS.primary} />
              <View
                className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-secondary border-2 border-surface"
                style={{ backgroundColor: COLORS.secondary }}
              />
            </Pressable>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 112 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Greeting */}
          <View className="mb-8">
            <Text className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface-variant italic">
              Hari Bol, {greetingName}
            </Text>
            <Text className="font-body-md text-body-md text-outline">
              May your focus today be as steady as a flame.
            </Text>
          </View>

          {/* 30-Day Date Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-6 mb-10"
            contentContainerStyle={{ paddingHorizontal: 24, gap: 12, paddingVertical: 8 }}
          >
            {dates.map((item) => {
              if (item.active) {
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleDateSelect(item.id)}
                    className="active:opacity-90"
                  >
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
                      <Text
                        className="font-label-md text-label-md uppercase"
                        style={{ color: "#fff", letterSpacing: 1 }}
                      >
                        Today
                      </Text>
                      <Text
                        className="font-headline-md text-headline-md"
                        style={{ color: "#fff" }}
                      >
                        {item.date}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleDateSelect(item.id)}
                  className="w-12 h-16 rounded-full bg-surface-container-lowest border border-hairline items-center justify-center active:opacity-90"
                >
                  <Text className="font-label-sm text-label-sm text-on-surface">
                    {item.day.charAt(0) + item.day.slice(1).toLowerCase()}
                  </Text>
                  <Text className="font-body-lg text-body-lg text-on-surface">
                    {item.date}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Sadhana Activities */}
          <View className="gap-4">
            {isLoading ? (
              <View className="items-center justify-center pt-10 gap-3">
                <ActivityIndicator size="large" color={COLORS.primaryContainer} />
                <Text className="font-body-md text-body-md text-outline">
                  Loading activities...
                </Text>
              </View>
            ) : activities.length > 0 ? (
              activities.map((act) => {
                const visual = activityVisual(act.title);
                const isCompleted = act.status === "Completed";
                return (
                  <Pressable
                    key={act.id}
                    onPress={() => setLogActivity(act)}
                    className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 flex-row items-center gap-4 active:opacity-90"
                    style={{
                      shadowColor: "#2a1e16",
                      shadowOpacity: 0.05,
                      shadowRadius: 30,
                      shadowOffset: { width: 0, height: 10 },
                      elevation: 4,
                    }}
                  >
                    <View
                      className="w-12 h-12 rounded-full items-center justify-center"
                      style={{ backgroundColor: visual.chip }}
                    >
                      <Icon name={visual.icon} size={24} color={visual.fg} />
                    </View>
                    <View className="flex-1">
                      <Text className="font-headline-md text-body-md text-on-surface">
                        {act.title}
                      </Text>
                      {act.progress ? (
                        <Text className="font-body-md text-label-sm text-outline mt-0.5">
                          {act.progress}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      className="flex-row items-center gap-1 px-3 py-1.5 rounded-full"
                      style={{
                        backgroundColor: isCompleted ? "#E8F5E9" : COLORS.surfaceContainerLow,
                      }}
                    >
                      <Icon
                        name={isCompleted ? "check_circle" : "schedule"}
                        size={16}
                        color={isCompleted ? "#2E7D32" : COLORS.outline}
                      />
                      <Text
                        className="font-label-sm text-label-sm"
                        style={{ color: isCompleted ? "#2E7D32" : COLORS.outline }}
                      >
                        {act.status}
                      </Text>
                    </View>
                    <Pressable
                      onPress={(e) => { e.stopPropagation && e.stopPropagation(); handleEditClick(act); }}
                      hitSlop={8}
                      className="p-1 active:opacity-70"
                    >
                      <Icon name="edit" size={20} color={COLORS.outlineVariant} />
                    </Pressable>
                  </Pressable>
                );
              })
            ) : (
              <View className="items-center pt-10">
                <Text className="font-headline-md text-headline-md text-on-surface">
                  No activities found
                </Text>
                <Text className="font-body-md text-body-md text-outline">
                  Tap the + button to add one
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Floating Action Button (FAB) -> open New Activity modal */}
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
              shadowOpacity: 0.3,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 10 },
              elevation: 8,
            }}
          >
            <Icon name="add" size={32} color="#fff" />
          </LinearGradient>
        </Pressable>

        {/* Bottom Navigation */}
        <BottomNav role="counsellor" />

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
      </View>
    </Screen>
  );
}

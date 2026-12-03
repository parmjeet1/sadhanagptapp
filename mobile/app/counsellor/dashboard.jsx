import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Alert,
  PanResponder,
  Modal,
  Linking,
} from "react-native";
import { useRouter } from "expo-router";
import Icon from "../../src/components/Icon";
import { DEVELOPER_PAGE_URL } from "../../src/config";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import SmoothSlider from "../../src/components/SmoothSlider";
import { COLORS, activityVisual } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { getItem, setItem } from "../../src/lib/storage";
import DailyScoreIndicator from "../../src/components/DailyScoreIndicator";
import BirdsEyeFab from "../../src/components/BirdsEyeFab";
import StudentNotificationsPanel from "../../src/components/StudentNotificationsPanel";
import AiDateFilterModal from "../../src/components/AiDateFilterModal";
import { NewActivityModal, EditActivityModal } from "../../src/components/ActivityModals";
import { QuickCardsProvider, QuickCardFor } from "../../src/reading-lecture/components/QuickCards";

const COMPLETED_COLOR = "#20c997"; // teal — mirrors web ActivityCard "completed" bar/label

// ---------------------------------------------------------------------------
// Time helpers (ported verbatim from web ActivityCard).
// ---------------------------------------------------------------------------
const minutesToTime = (totalMinutes) => {
  let hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes.toString().padStart(2, "0")} ${ampm}`;
};

const timeToMinutesOffset = (timeStr) => {
  if (!timeStr || !timeStr.includes(":")) return 480;
  try {
    const parts = timeStr.trim().split(" ");
    const [hPart, mPart] = parts[0].split(":").map(Number);
    const period = parts[1] || (hPart >= 12 ? "PM" : "AM");
    let hours = hPart;
    if (period === "PM" && hours < 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    return hours * 60 + (mPart || 0);
  } catch (e) {
    return 480;
  }
};

const extractMax = (progStr, type) => {
  if (type === "TIME") return 1440; // 24 hours in minutes
  if (!progStr) return 1;
  const parts = progStr.split("/");
  if (parts.length === 2) return parseFloat(parts[1]) || 1;
  return 1;
};

const extractCurrent = (progStr, type) => {
  if (type === "TIME") {
    const parts = progStr.split("/");
    return timeToMinutesOffset(parts[0] || "");
  }
  if (!progStr) return 0;
  const parts = progStr.split("/");
  if (parts.length > 0) return parseFloat(parts[0]) || 0;
  return 0;
};

const extractSuffix = (progStr) => {
  if (!progStr) return "";
  const parts = progStr.split("/");
  if (parts.length === 2) {
    const suffixMatch = parts[1].trim().match(/[a-zA-Z]+$/);
    return suffixMatch ? suffixMatch[0] : "";
  }
  return "";
};

// ---------------------------------------------------------------------------
// ActivityCard — inline drag-slider card (RN port of shared/ActivityCard.jsx).
// A Pan gesture over the slider sets the count, and on release we POST
// /add-daily-report with the exact same payload the web card uses.
// ---------------------------------------------------------------------------
function ActivityCard({ activity, onProgressUpdate, onEdit, selectedDate, userId }) {
  const isBoolean = activity.type === "YES/NO" || activity.type === "boolean";
  const isTimeType = activity.type === "TIME" || activity.type === "time";
  const maxVal = extractMax(activity.progress, activity.type);
  const suffix = extractSuffix(activity.progress);
  const visual = activityVisual(activity.title);
  const barColor = activity.barColor || visual.fg || COLORS.primary;

  const startCompleted = activity.status === "Completed";
  const initialCurrent =
    startCompleted && !isTimeType ? maxVal : extractCurrent(activity.progress, activity.type);

  const [currentVal, setCurrentVal] = useState(initialCurrent);
  const [isCompleted, setIsCompleted] = useState(startCompleted);
  const [lastSavedVal, setLastSavedVal] = useState(initialCurrent);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  // Sync internal state when the parent re-supplies progress (e.g. after /report-as-per-date).
  useEffect(() => {
    const isThisTimeType = activity.type === "TIME" || activity.type === "time";
    const newMax = extractMax(activity.progress, activity.type);
    const newCurrent =
      activity.status === "Completed" && !isThisTimeType
        ? newMax
        : extractCurrent(activity.progress, activity.type);
    setCurrentVal(newCurrent);
    setIsCompleted(activity.status === "Completed");
    setLastSavedVal(newCurrent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.progress, activity.status]);

  // Refs so the (stable) PanResponder always reads the latest values.
  const currentValRef = useRef(currentVal);
  useEffect(() => { currentValRef.current = currentVal; }, [currentVal]);
  const lastSavedValRef = useRef(lastSavedVal);
  useEffect(() => { lastSavedValRef.current = lastSavedVal; }, [lastSavedVal]);
  const trackWidthRef = useRef(0);
  const maxValRef = useRef(maxVal);
  useEffect(() => { maxValRef.current = maxVal; }, [maxVal]);
  const isCompletedRef = useRef(isCompleted);
  useEffect(() => { isCompletedRef.current = isCompleted; }, [isCompleted]);
  const isTimeTypeRef = useRef(isTimeType);
  useEffect(() => { isTimeTypeRef.current = isTimeType; }, [isTimeType]);

  const submitDailyReport = useCallback(
    async (finalVal) => {
      // Deduplication check (matches web).
      if (finalVal === lastSavedValRef.current) return;

      try {
        setIsSubmitting(true);
        setToastMessage(null);

        const now = new Date();
        const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const formattedDate = selectedDate || fallbackDate;

        const payload = {
          activity_id: activity.id,
          count: finalVal,
          activity_date: formattedDate,
          user_id: userId,
        };

        const response = await new Promise((resolve) => {
          postRequest("/add-daily-report", payload, resolve);
        });

        const { message, type } = processResponse(response?.data);

        if (type === "success") {
          setLastSavedVal(finalVal);
          setToastMessage({ type: "success", text: "Saved!" });

          if (onProgressUpdate) {
            const isComplete = isTimeType ? true : finalVal >= maxVal;
            let newProgressStr = isTimeType
              ? `${minutesToTime(finalVal)} / ${activity.target || "10:00 AM"}`
              : `${finalVal}${suffix || ""} / ${maxVal}${suffix || ""}`;
            if (activity?.type === "YES/NO" || activity?.type === "boolean") {
              newProgressStr = "";
            }
            onProgressUpdate(activity.id, {
              progress: newProgressStr,
              status: isComplete ? "Completed" : "Pending",
              target: maxVal,
            });
          }
        } else {
          throw new Error((Array.isArray(message) ? message[0] : message) || "API Default Error");
        }
      } catch (err) {
        console.error("Failed to save report:", err);
        setToastMessage({ type: "error", text: "Error!" });

        // Revert UI to the last successfully saved value.
        const reverted = lastSavedValRef.current;
        setCurrentVal(reverted);
        const revertedCompleted = reverted >= maxVal;
        setIsCompleted(revertedCompleted);
        if (onProgressUpdate) {
          onProgressUpdate(activity.id, {
            progress: `${reverted}${suffix} / ${maxVal}${suffix}`,
            status: revertedCompleted ? "Completed" : "Pending",
          });
        }
      } finally {
        setIsSubmitting(false);
        setTimeout(() => setToastMessage(null), 2500);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activity.id, activity.target, activity.type, maxVal, suffix, isTimeType, selectedDate, userId]
  );

  const submitRef = useRef(submitDailyReport);
  useEffect(() => { submitRef.current = submitDailyReport; }, [submitDailyReport]);

  const handleSliderChange = (newVal) => {
    currentValRef.current = newVal;
    setCurrentVal(newVal);
    if (!isTimeTypeRef.current) setIsCompleted(newVal >= maxValRef.current);
  };


  const chip = activity.iconBgColor || visual.chip;
  const chipFg = activity.iconColor || visual.fg;
  const isPrivate = String(activity?.visibility) === "1";

  return (
    <View
      className="rounded-2xl border border-hairline bg-surface-container-lowest p-5"
      style={{
        marginBottom: 16,
        shadowColor: "#0f172a",
        shadowOpacity: 0.05,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      }}
    >
      {/* Header row */}
      <View className="flex-row items-start justify-between" style={{ marginBottom: 16 }}>
        <View className="flex-row items-center flex-1" style={{ gap: 12 }}>
          <View
            className="h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: chip }}
          >
            <Icon name={activity.iconName || visual.icon} size={22} color={chipFg} />
          </View>
          <View className="flex-1">
            <Text className="font-sans-bold text-on-surface" style={{ fontSize: 17, lineHeight: 20 }}>
              {activity.title || "Activity"}
            </Text>
            <View className="flex-row items-center mt-1" style={{ gap: 8 }}>
              <Text
                className="font-sans-bold uppercase text-outline"
                style={{ fontSize: 11, letterSpacing: 1 }}
              >
                {activity.type || "Other"}
              </Text>
              <View
                className="flex-row items-center rounded-md"
                style={{
                  gap: 3,
                  paddingHorizontal: 5,
                  paddingVertical: 2,
                  backgroundColor: isPrivate ? "#fffbeb" : "#eff6ff",
                  borderWidth: 1,
                  borderColor: isPrivate ? "rgba(245,158,11,0.2)" : "rgba(26,115,232,0.2)",
                }}
              >
                <Icon
                  name={isPrivate ? "visibility_off" : "public"}
                  size={11}
                  color={isPrivate ? "#f59e0b" : COLORS.primary}
                />
                <Text
                  className="font-sans-bold uppercase"
                  style={{ fontSize: 9, letterSpacing: 0.5, color: isPrivate ? "#f59e0b" : COLORS.primary }}
                >
                  {isPrivate ? "Private" : "Public"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Right slot: spinner / toast / edit pencil */}
        <View className="items-center justify-center" style={{ height: 26, minWidth: 26 }}>
          {isSubmitting ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : toastMessage ? (
            <View
              className="rounded-full"
              style={{
                paddingHorizontal: 8,
                paddingVertical: 4,
                backgroundColor: toastMessage.type === "success" ? "#dcfce7" : "#fee2e2",
              }}
            >
              <Text
                className="font-sans-bold"
                style={{ fontSize: 10, color: toastMessage.type === "success" ? "#166534" : "#991b1b" }}
              >
                {toastMessage.text}
              </Text>
            </View>
          ) : (
            <Pressable onPress={() => onEdit && onEdit(activity)} hitSlop={8} className="p-1 active:opacity-70">
              <Icon name="edit" size={18} color="#cbd5e1" />
            </Pressable>
          )}
        </View>
      </View>

      {/* Middle: YES/NO toggle or drag slider */}
      {isBoolean ? (
        <View
          className="flex-row items-center rounded-[20px]"
          style={{ backgroundColor: COLORS.surfaceContainerLow, padding: 4, marginBottom: 12, height: 54 }}
        >
          <Pressable
            onPress={() => {
              if (currentVal === 1) return;
              setCurrentVal(1);
              currentValRef.current = 1;
              setIsCompleted(true);
              submitRef.current(1);
            }}
            className="flex-1 h-full items-center justify-center rounded-[16px] flex-row"
            style={{ gap: 6, backgroundColor: currentVal === 1 ? "#dcfce7" : "transparent" }}
          >
            {currentVal === 1 && <Icon name="check" size={16} color="#166534" />}
            <Text
              className="font-sans-bold"
              style={{ fontSize: 13, letterSpacing: 1, color: currentVal === 1 ? "#166534" : COLORS.outline }}
            >
              YES
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (currentVal === 0) return;
              setCurrentVal(0);
              currentValRef.current = 0;
              setIsCompleted(false);
              submitRef.current(0);
            }}
            className="flex-1 h-full items-center justify-center rounded-[16px] flex-row"
            style={{ gap: 6, backgroundColor: currentVal === 0 ? "#fee2e2" : "transparent" }}
          >
            {currentVal === 0 && <Icon name="close" size={16} color="#991b1b" />}
            <Text
              className="font-sans-bold"
              style={{ fontSize: 13, letterSpacing: 1, color: currentVal === 0 ? "#991b1b" : COLORS.outline }}
            >
              NO
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          {isTimeType && (
            <View
              className="mb-3 items-center rounded-xl border bg-[#f8fafc] py-3"
              style={{ borderColor: "rgba(26,115,232,0.2)" }}
            >
              <Text className="text-[22px] text-[#1a73e8]" style={{ fontWeight: "900", letterSpacing: 2 }}>
                {minutesToTime(currentVal)}
              </Text>
            </View>
          )}
          <SmoothSlider
            value={currentVal}
            max={isTimeType ? 1440 : maxVal}
            step={isTimeType ? 5 : 1}
            color={isCompleted ? COMPLETED_COLOR : barColor}
            trackColor={COLORS.surfaceContainerLow}
            onChange={handleSliderChange}
            onCommit={(v) => submitRef.current(v)}
            onDragChange={setIsDragging}
          />
        </>
      )}

      {/* Footer: status / value + hint */}
      <View className="flex-row items-center justify-between" style={{ marginTop: 4 }}>
        {isCompleted && !isDragging ? (
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <Icon name="check_circle" size={16} color={COMPLETED_COLOR} />
            <Text className="font-sans-bold" style={{ fontSize: 14, color: COMPLETED_COLOR }}>
              {isTimeType ? `Logged: ${minutesToTime(currentVal)}` : "Completed"}
            </Text>
          </View>
        ) : (
          <Text className="font-sans-bold text-on-surface" style={{ fontSize: 14 }}>
            {isTimeType
              ? `Pending Time Log`
              : !isBoolean
              ? `${currentVal}${suffix} / ${maxVal}${suffix}`
              : activity.progress || ""}
          </Text>
        )}

        {!isCompleted && !isBoolean && (
          <View className="flex-row items-center" style={{ gap: 4 }}>
            <Text
              className="font-sans-bold uppercase"
              style={{ fontSize: 10, letterSpacing: 1, color: "#a78bfa" }}
            >
              Drag slider
            </Text>
            <Icon name="chevron_right" size={14} color="#a78bfa" />
          </View>
        )}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// CounsellorDashboard — the counsellor's OWN sadhana tracker.
// ---------------------------------------------------------------------------
export default function CounsellorDashboard() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [activities, setActivities] = useState([]);
  const [dates, setDates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNewActivityOpen, setIsNewActivityOpen] = useState(false);
  const [isEditActivityOpen, setIsEditActivityOpen] = useState(false);
  const [activityToEdit, setActivityToEdit] = useState(null);
  const [dateColors, setDateColors] = useState({});
  const [dailyScore, setDailyScore] = useState(null);
  const [isScoreLoading, setIsScoreLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [rankSplash, setRankSplash] = useState({ show: false, score: null, title: "#1 Rank!", subtitle: "" });
  const datesRef = useRef([]);
  useEffect(() => { datesRef.current = dates; }, [dates]);
  const activitiesRef = useRef([]);
  useEffect(() => { activitiesRef.current = activities; }, [activities]);

  const fmtDate = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const splashShown = useRef({});

  // The rank / "all logged" splash is shown only from the daily-report check below:
  // once per day, after the sadhana for today has been filled.

  const fetchDailyScore = (targetDate, isBackground = false) => {
    if (!userDetails?.user_id) return;
    if (!isBackground) setIsScoreLoading(true);
    const activeDateObj = targetDate || datesRef.current.find((d) => d.active)?.fullDate || new Date();
    getRequest("/daily-score", { user_id: userDetails.user_id, activity_date: fmtDate(activeDateObj) }, (response) => {
      if (response?.data?.status === 1) setDailyScore(response.data.data);
      setIsScoreLoading(false);
    });
  };

  // Fetch a single day's report and merge counts/status into the activities list.
  const fetchDailyReport = async (dateObj, currentActivities, isBackground = false) => {
    const resolveActivities = currentActivities || activitiesRef.current;
    if (!resolveActivities || resolveActivities.length === 0) {
      if (!isBackground) setIsLoading(false);
      return;
    }

    try {
      if (!isBackground) setIsLoading(true);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
      const dd = String(dateObj.getDate()).padStart(2, "0");
      const formattedDate = `${yyyy}-${mm}-${dd}`;

      const payload = { user_id: userDetails.user_id, activity_date: formattedDate };

      postRequest("/report-as-per-date", payload, (response) => {
        const res = response.data;
        if (res?.data) {
          const colorForDate = res.data.color || "#EF4444";
          setDateColors((prev) => ({ ...prev, [formattedDate]: colorForDate }));
        }
        if (res?.data?.daily_reports && Array.isArray(res.data.daily_reports)) {
          const reports = res.data.daily_reports;
          const updatedList = resolveActivities;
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
                // Numeric compare: count/target arrive as VARCHAR strings.
                const countNum = parseFloat(count);
                const targetNum = parseFloat(target);
                newStatus =
                  Number.isFinite(countNum) && Number.isFinite(targetNum) && countNum >= targetNum
                    ? "Completed"
                    : "Pending";
              }

              return { ...act, progress: newProgress, status: newStatus };
            })
          );

          // All activities logged for this date -> rank splash (once per date per session)
          if (reports.length > 0 && updatedList.length > 0) {
            const allLogged = updatedList.every((act) => {
              const rep = reports.find((r) => String(r.activity_id) === String(act.id));
              return rep && rep.count !== null && rep.count !== undefined && rep.count !== "" && rep.count !== 0 && rep.count !== "0";
            });
            const sessionKey = `splash_shown_${userDetails.user_id}_${formattedDate}`;
            const isToday = formattedDate === fmtDate(new Date());
            if (allLogged && isToday && !splashShown.current[sessionKey]) {
              splashShown.current[sessionKey] = true; // guard against concurrent re-runs while storage is read
              const totalMarks = reports.reduce((acc, r) => acc + (Number(r.marks) || 0), 0);
              getItem(sessionKey).then((alreadyShown) => {
              if (alreadyShown) return;
              getRequest("/weekly-ranking", { user_id: userDetails.user_id, page_no: 1, limit: 10, center_filter: true }, (rRes) => {
                const rData = rRes?.data?.data;
                const topUser = rData?.ranking?.find((r) => String(r.user_id) === String(userDetails.user_id));
                const userRank = topUser?.rank || (rData?.isTopRanker ? 1 : null);
                const score = topUser?.total_marks ?? (totalMarks || null);
                if (userRank === 1 || rData?.isTopRanker) {
                  setRankSplash({ show: true, score, title: "#1 Rank!", subtitle: "You've topped the leaderboard!" });
                } else if (userRank) {
                  setRankSplash({ show: true, score, title: `#${userRank} Rank!`, subtitle: "You've logged all daily sadhana activities!" });
                } else {
                  setRankSplash({ show: true, score, title: "All Logged!", subtitle: "You've completed all daily sadhana activities!" });
                }
                // Remember right away, so it never shows again today (even after restart).
                setItem(sessionKey, "true");
              });
              });
            }
          }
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
        if (!isBackground) setIsLoading(false);
      });
    } catch (e) {
      console.error(e);
      if (!isBackground) setIsLoading(false);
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
          const transformed = acctvtines_list.map((act) => {
            const typeMap = {
              numb: "COUNT",
              min: "DURATION",
              time: "TIME",
              boolean: "YES/NO",
              yes_no: "YES/NO",
            };
            const visual = activityVisual(act.name);

            return {
              id: act.activity_id,
              title: act.name,
              type: typeMap[act.activity_type] || "COUNT",
              progress:
                act.activity_type === "time"
                  ? `0 / ${act.target || "05:00"}`
                  : `0 / ${act.target || 10}`,
              status: "Pending",
              iconName: visual.icon,
              iconBgColor: visual.chip,
              iconColor: visual.fg,
              barColor: visual.fg,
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
          setActivities([]);
          setIsLoading(false);
        }
      });
    } catch (error) {
      console.error("Fetch Activities Error:", error);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (userDetails?.user_id) {
      fetchActivities();
      fetchDailyScore();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  // 2. Generate the last 60 days (chronological, Today last & active).
  useEffect(() => {
    const generatedDates = [];
    const today = new Date();
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    // today-60 .. today+60; today is active by default.
    for (let i = 60; i >= -60; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      generatedDates.push({
        id: `date-${i}`,
        day: days[d.getDay()],
        date: d.getDate().toString(),
        month: months[d.getMonth()],
        fullDate: d,
        active: i === 0,
        isFuture: i < 0,
      });
    }
    setDates(generatedDates);
  }, []);

  // Status colors for the whole date range in one request
  useEffect(() => {
    if (userDetails?.user_id && dates.length > 0) {
      const payload = {
        user_id: userDetails.user_id,
        start_date: fmtDate(dates[0].fullDate),
        end_date: fmtDate(dates[dates.length - 1].fullDate),
      };
      postRequest("/report-colors-range", payload, (response) => {
        if (response.data?.status === 1 && response.data?.data?.colors) {
          setDateColors((prev) => ({ ...prev, ...response.data.data.colors }));
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id, dates.length]);

  const handleProgressUpdate = (id, newProps) => {
    setActivities((prev) => prev.map((act) => (act.id === id ? { ...act, ...newProps } : act)));
    const activeDateObj = datesRef.current.find((d) => d.active)?.fullDate || new Date();
    fetchDailyReport(activeDateObj, null, true);
    fetchDailyScore(activeDateObj, true);
  };

  const handleDateSelect = (id) => {
    setDates((prev) => {
      const newDates = prev.map((d) => ({ ...d, active: d.id === id }));
      const selected = newDates.find((d) => d.active);
      if (selected) {
        fetchDailyReport(selected.fullDate);
        fetchDailyScore(selected.fullDate);
      }
      return newDates;
    });
  };

  // ---- Activity write handlers (payloads copied EXACTLY from web StudentDashboard) ---- //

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

  const dismissSplash = () => {
    setRankSplash((p) => ({ ...p, show: false }));
    const ad = datesRef.current.find((d) => d.active)?.fullDate || new Date();
    const k = `splash_shown_${userDetails?.user_id}_${fmtDate(ad)}`;
    splashShown.current[k] = true;
    setItem(k, "true");
  };

  // Formatted YYYY-MM-DD of the active date, passed to each ActivityCard.
  const activeDateObj = dates.find((d) => d.active)?.fullDate || new Date();
  const selectedDate = `${activeDateObj.getFullYear()}-${String(activeDateObj.getMonth() + 1).padStart(2, "0")}-${String(activeDateObj.getDate()).padStart(2, "0")}`;

  // Centre "Today" in the date strip on open (needs layout width and data).
  const DATE_ITEM_W = 72;
  const DATE_GAP = 16;
  const DATE_PAD = 24;
  const TODAY_INDEX = 60;
  const dateListRef = useRef(null);
  const hasScrolledRef = useRef(false);
  const stripWidthRef = useRef(0);
  const tryCenterToday = () => {
    if (hasScrolledRef.current) return;
    const w = stripWidthRef.current;
    if (!w || dates.length === 0 || !dateListRef.current) return;
    hasScrolledRef.current = true;
    const x = Math.max(0, DATE_PAD + TODAY_INDEX * (DATE_ITEM_W + DATE_GAP) + DATE_ITEM_W / 2 - w / 2);
    requestAnimationFrame(() => {
      try {
        dateListRef.current?.scrollToOffset({ offset: x, animated: false });
      } catch (e) {}
    });
  };
  const onDateStripLayout = (e) => {
    stripWidthRef.current = e.nativeEvent.layout.width;
    tryCenterToday();
  };
  useEffect(() => {
    tryCenterToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dates.length]);

  const renderDate = ({ item }) => {
    const active = item.active;
    const color = dateColors[fmtDate(item.fullDate)];
    let bg = COLORS.surfaceContainerLowest;
    let border = COLORS.hairline;
    let numColor = COLORS.onSurface;
    let monColor = COLORS.outline;
    let fillH = 0;
    let fillBg = "transparent";
    let dashed = false;
    if (color === "#10B981") { bg = "#f4fdf8"; border = "#a7f3d0"; numColor = "#065f46"; monColor = "#047857"; fillH = 90; fillBg = "#d1fae5"; }
    else if (color === "#F59E0B") { bg = "#fffdf5"; border = "#fde68a"; numColor = "#1e293b"; monColor = "#b45309"; fillH = 45; fillBg = "#fef3c7"; }
    else if (color === "#EF4444") { border = "#fda4af"; numColor = "#475569"; monColor = "#f43f5e"; dashed = true; }
    return (
      <Pressable
        onPress={() => handleDateSelect(item.id)}
        className="items-center justify-center active:opacity-90"
        style={{
          width: 72,
          height: 90,
          borderRadius: 20,
          overflow: "hidden",
          opacity: item.isFuture && !active ? 0.7 : 1,
          backgroundColor: active ? COLORS.primary : bg,
          borderWidth: active ? 0 : 1,
          borderStyle: dashed ? "dashed" : "solid",
          borderColor: border,
          shadowColor: active ? COLORS.primary : "#0f172a",
          shadowOpacity: active ? 0.3 : 0.05,
          shadowRadius: active ? 12 : 6,
          shadowOffset: { width: 0, height: active ? 6 : 2 },
          elevation: active ? 6 : 2,
        }}
      >
        {!active && fillH > 0 && (
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: fillH, backgroundColor: fillBg }} />
        )}
        <Text
          className="font-sans-extrabold"
          style={{ fontSize: 24, lineHeight: 26, marginBottom: 4, color: active ? "#fff" : numColor }}
        >
          {item.date}
        </Text>
        <Text
          className="font-sans-bold uppercase"
          style={{ fontSize: 12, letterSpacing: 1, color: active ? "rgba(255,255,255,0.9)" : monColor }}
        >
          {item.month}
        </Text>
      </Pressable>
    );
  };

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-background">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View className="flex-row items-center justify-between px-6" style={{ paddingTop: 16, paddingBottom: 20 }}>
            <Text className="font-sans-extrabold text-on-surface" style={{ fontSize: 28, letterSpacing: -0.5 }}>
              Activities
            </Text>
            <View className="flex-row items-center" style={{ gap: 12 }}>
              <Pressable
                onPress={() => setIsAiModalOpen(true)}
                accessibilityLabel="AI Analysis"
                className="items-center justify-center rounded-full active:opacity-80"
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: "#4f46e5",
                  shadowColor: "#4f46e5",
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 3,
                }}
              >
                <Icon name="auto_awesome" size={22} color="#fff" />
              </Pressable>
              <Pressable
                onPress={() => Linking.openURL(DEVELOPER_PAGE_URL).catch(() => Alert.alert("Could not open the link", DEVELOPER_PAGE_URL))}
                accessibilityRole="link"
                accessibilityLabel="Developer page"
                className="items-center justify-center rounded-full active:opacity-80"
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: COLORS.surfaceContainerLowest,
                  borderWidth: 1,
                  borderColor: "#f8fafc",
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.06,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 2,
                }}
              >
                <Icon name="code" size={24} color={COLORS.primary} />
              </Pressable>
              <Pressable
                onPress={() => router.push("/counsellor/personal-analytics")}
                className="items-center justify-center rounded-full active:opacity-80"
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: COLORS.surfaceContainerLowest,
                  borderWidth: 1,
                  borderColor: "#f8fafc",
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.06,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 2,
                }}
              >
                <Icon name="bar_chart" size={22} color={COLORS.primary} />
              </Pressable>
              <Pressable
                onPress={() => setShowNotifications(true)}
                className="items-center justify-center rounded-full active:opacity-80"
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: COLORS.surfaceContainerLowest,
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.06,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 2,
                }}
              >
                <Icon name="notifications" size={24} color={COLORS.onSurface} />
              </Pressable>
            </View>
          </View>

          {/* Date Strip (today-60 .. today+60) */}
          <View style={{ marginBottom: 8 }} onLayout={onDateStripLayout}>
            <FlatList
              ref={dateListRef}
              data={dates}
              keyExtractor={(item) => item.id}
              renderItem={renderDate}
              horizontal
              showsHorizontalScrollIndicator={false}
              getItemLayout={(_, index) => ({ length: DATE_ITEM_W + DATE_GAP, offset: DATE_PAD + index * (DATE_ITEM_W + DATE_GAP), index })}
              initialNumToRender={15}
              windowSize={7}
              contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 8, gap: 16, alignItems: "center" }}
            />
          </View>

          {/* Activities List */}
          <View className="px-6" style={{ marginTop: 16 }}>
            {isLoading ? (
              <View className="items-center justify-center pt-10" style={{ gap: 12 }}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text className="font-sans-medium text-outline" style={{ fontSize: 15 }}>
                  Loading activities...
                </Text>
              </View>
            ) : activities.length > 0 ? (
              <QuickCardsProvider>
                {activities.map((act) => (
                  <React.Fragment key={act.id}>
                    <ActivityCard
                      activity={act}
                      onProgressUpdate={handleProgressUpdate}
                      onEdit={handleEditClick}
                      selectedDate={selectedDate}
                      userId={userDetails?.user_id}
                    />
                    <QuickCardFor activity={act} selectedDate={selectedDate} />
                  </React.Fragment>
                ))}
              </QuickCardsProvider>
            ) : (
              <View className="items-center pt-10">
                <Text className="font-sans-bold text-outline" style={{ fontSize: 18 }}>
                  No activities found
                </Text>
                <Text className="font-sans-medium text-outline mt-1" style={{ fontSize: 14 }}>
                  Tap the + button to add one
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Floating Action Button (FAB) -> open New Activity modal */}
        <Pressable
          onPress={() => setIsNewActivityOpen(true)}
          className="absolute left-6 items-center justify-center rounded-full active:opacity-90"
          style={{
            bottom: 96,
            width: 64,
            height: 64,
            backgroundColor: COLORS.primary,
            shadowColor: COLORS.primary,
            shadowOpacity: 0.35,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 10 },
            elevation: 10,
          }}
        >
          <Icon name="add" size={32} color="#fff" />
        </Pressable>

        {/* Daily score indicator (tap -> marks window, incl. My Scheme) */}
        <DailyScoreIndicator
          scoreData={dailyScore}
          isLoading={isScoreLoading}
          activityDate={selectedDate}
          onSchemeChanged={() => {
            // today's marks are recalculated by the server in the background: ask again shortly
            setTimeout(() => fetchDailyScore(datesRef.current.find((x) => x.active)?.fullDate || new Date(), true), 1500);
          }}
        />

        <AiDateFilterModal
          isOpen={isAiModalOpen}
          onClose={() => setIsAiModalOpen(false)}
          title="Personal Sadhana Analysis"
          subtitle="Analyze your personal Sadhana performance with ChatGPT"
          strategy="PERSONAL_SADHANA"
          entityParams={{ userId: userDetails?.user_id, counsellorName: userDetails?.name || "Counsellor" }}
        />

        {/* Bird's Eye View — floating, draggable button (mentor HOME screen only). */}
        <BirdsEyeFab onClick={() => router.push("/counsellor/birds-eye")} />

        {/* Rank splash */}
        <Modal visible={rankSplash.show} transparent animationType="fade" onRequestClose={dismissSplash}>
          <View className="flex-1 items-center justify-center px-6" style={{ backgroundColor: "rgba(15,23,42,0.6)" }}>
            <View className="w-full rounded-3xl items-center p-8" style={{ backgroundColor: "#f5f3ff", maxWidth: 360 }}>
              <Icon name="emoji_events" size={56} color="#f59e0b" />
              <Text className="font-sans-extrabold text-on-surface mt-3" style={{ fontSize: 30 }}>{rankSplash.title}</Text>
              <Text className="text-outline text-center mt-1" style={{ fontSize: 14 }}>{rankSplash.subtitle}</Text>
              {userDetails?.name ? (
                <Text className="font-sans-bold text-on-surface mt-3" style={{ fontSize: 16 }}>{userDetails.name}</Text>
              ) : null}
              {rankSplash.score != null && (
                <Text className="font-sans-bold mt-1" style={{ fontSize: 14, color: "#7c3aed" }}>Score: {rankSplash.score}</Text>
              )}
              <Pressable onPress={dismissSplash} className="mt-6 rounded-full px-8 py-3" style={{ backgroundColor: COLORS.primary }}>
                <Text className="font-sans-bold" style={{ color: "#fff" }}>Continue</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <StudentNotificationsPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} userDetails={userDetails} />

        {/* Bottom Navigation */}
        <BottomNav role="counsellor" />

        {/* Write feature modals */}
        <NewActivityModal
          isOpen={isNewActivityOpen}
          onClose={() => setIsNewActivityOpen(false)}
          onActivityAdded={() => fetchActivities()}
          onSave={handleAddActivity}
        />
        <EditActivityModal
          isOpen={isEditActivityOpen}
          onClose={() => setIsEditActivityOpen(false)}
          activityToEdit={activityToEdit}
          onSave={handleSaveActivity}
          onDelete={handleDeleteActivity}
        />
      </View>
    </Screen>
  );
}

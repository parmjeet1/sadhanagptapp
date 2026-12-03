import React, { useState, useEffect, useRef } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator, Alert, Linking } from "react-native";
import { useRouter } from "expo-router";
import SmoothSlider from "../../src/components/SmoothSlider";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { DEVELOPER_PAGE_URL } from "../../src/config";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, activityVisual } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { NewActivityModal, EditActivityModal } from "../../src/components/ActivityModals";
import { randomSloka } from "../../src/lib/slokas";
import { getItem, setItem } from "../../src/lib/storage";
import { registerForPush } from "../../src/lib/push";
import { onSadhnaActivityUpdated } from "../../src/lib/sadhnaEvents";
import DailyScoreIndicator from "../../src/components/DailyScoreIndicator";
import FirstRankSplash from "../../src/components/FirstRankSplash";
import SadhnaAssistantLauncher from "../../src/components/SadhnaAssistantLauncher";
import StudentNotificationsPanel from "../../src/components/StudentNotificationsPanel";
import { QuickCardsProvider, QuickCardFor } from "../../src/reading-lecture/components/QuickCards";
import { ToastHost } from "../../src/reading-lecture/components/ui";

// Splash already shown this app session, keyed `${user_id}_${date}` (web used sessionStorage).
const splashShownThisSession = new Set();
const toLocalDateString = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ------------------------------------------------------------------ *
 * Value parsing helpers — ported verbatim from the blue web ActivityCard
 * ------------------------------------------------------------------ */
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
  const parts = String(progStr).split("/");
  if (parts.length === 2) return parseFloat(parts[1]) || 1;
  return 1;
};

const extractCurrent = (progStr, type) => {
  if (type === "TIME") {
    const parts = String(progStr).split("/");
    return timeToMinutesOffset(parts[0] || "");
  }
  if (!progStr) return 0;
  const parts = String(progStr).split("/");
  if (parts.length > 0) return parseFloat(parts[0]) || 0;
  return 0;
};

const extractSuffix = (progStr) => {
  if (!progStr) return "";
  const parts = String(progStr).split("/");
  if (parts.length === 2) {
    const suffixMatch = parts[1].trim().match(/[a-zA-Z]+$/);
    return suffixMatch ? suffixMatch[0] : "";
  }
  return "";
};

/* ------------------------------------------------------------------ *
 * ActivityCard — inline drag slider (react-native-gesture-handler),
 * ported from the blue web components/shared/ActivityCard.jsx.
 * A horizontal Pan over the card's slider sets the count 0..target;
 * on release it posts /add-daily-report (same payload as the web card).
 * TIME  -> slider over minutes + blue time readout.
 * YES/NO -> segmented YES/NO toggle.
 * ------------------------------------------------------------------ */
function ActivityCard({ activity, userDetails, selectedDate, onProgressUpdate, onEdit }) {
  const isBoolean = activity.type === "YES/NO" || activity.type === "boolean";
  const isTimeType = activity.type === "TIME" || activity.type === "time";

  const maxVal = extractMax(activity.progress, activity.type);
  const suffix = extractSuffix(activity.progress);

  const [isCompleted, setIsCompleted] = useState(activity.status === "Completed");
  const initialCurrent = isCompleted && !isTimeType ? maxVal : extractCurrent(activity.progress, activity.type);
  const [currentVal, setCurrentVal] = useState(initialCurrent);
  const [lastSavedVal, setLastSavedVal] = useState(initialCurrent);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const currentValRef = useRef(currentVal);
  useEffect(() => { currentValRef.current = currentVal; }, [currentVal]);

  // Re-sync when the parent updates progress/status (e.g. from /report-as-per-date).
  useEffect(() => {
    const isThisTimeType = activity.type === "TIME" || activity.type === "time";
    const newMax = extractMax(activity.progress, activity.type);
    const newCurrent =
      activity.status === "Completed" && !isThisTimeType ? newMax : extractCurrent(activity.progress, activity.type);
    setCurrentVal(newCurrent);
    setIsCompleted(activity.status === "Completed");
    setLastSavedVal(newCurrent);
  }, [activity.progress, activity.status]);

  // POST /add-daily-report — payload identical to web ActivityCard / mobile handler.
  const submitDailyReport = async (finalVal) => {
    if (finalVal === lastSavedVal) return; // dedupe

    try {
      setIsSubmitting(true);
      setToastMessage(null);

      const formattedDate = selectedDate || new Date().toISOString().split("T")[0];
      const payload = {
        activity_id: activity.id,
        count: finalVal,
        activity_date: formattedDate,
        user_id: userDetails?.user_id,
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
          if (isBoolean) newProgressStr = "";
          onProgressUpdate(activity.id, {
            progress: newProgressStr,
            status: isComplete ? "Completed" : "Pending",
            target: maxVal,
          });
        }
      } else {
        throw new Error(Array.isArray(message) ? message[0] : message || "API Default Error");
      }
    } catch (err) {
      console.error("Failed to save report:", err);
      setToastMessage({ type: "error", text: "Error!" });
      // Revert to last successfully saved value
      setCurrentVal(lastSavedVal);
      const revertedCompleted = lastSavedVal >= maxVal;
      setIsCompleted(revertedCompleted);
      if (onProgressUpdate) {
        onProgressUpdate(activity.id, {
          progress: `${lastSavedVal}${suffix} / ${maxVal}${suffix}`,
          status: revertedCompleted ? "Completed" : "Pending",
        });
      }
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  const handleSliderChange = (newVal) => {
    currentValRef.current = newVal;
    setCurrentVal(newVal);
    if (!isTimeType) setIsCompleted(newVal >= maxVal);
  };


  const barColor = isCompleted ? "#20c997" : activity.iconSymbolColor || "#1a73e8";

  return (
    <View
      className="rounded-2xl border border-[#f1f5f9] bg-white p-5"
      style={{
        marginBottom: 16,
        shadowColor: "#0f172a",
        shadowOpacity: 0.05,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      }}
    >
      {/* Header row: icon chip + title/type + edit / status pill */}
      <View className="flex-row items-start justify-between mb-4">
        <View className="flex-row items-center" style={{ flex: 1, gap: 12 }}>
          <View
            className="h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: activity.iconChipColor || "#f1f5f9" }}
          >
            <Icon name={activity.iconName} size={22} color={activity.iconSymbolColor || "#64748b"} />
          </View>
          <View style={{ flex: 1 }}>
            <Text className="text-[17px] font-sans-bold text-[#0f172a]" style={{ fontWeight: "800" }}>
              {activity.title || "Activity"}
            </Text>
            <View className="flex-row items-center mt-0.5" style={{ gap: 6 }}>
              <Text className="text-[11px] uppercase text-[#94a3b8]" style={{ fontWeight: "800", letterSpacing: 1 }}>
                {activity.type || "Other"}
              </Text>
              {String(activity.visibility) === "1" ? (
                <View
                  className="flex-row items-center rounded-md border px-1.5 py-0.5"
                  style={{ backgroundColor: "#fffbeb", borderColor: "rgba(245,158,11,0.2)", gap: 3 }}
                >
                  <Icon name="visibility_off" size={11} color="#f59e0b" />
                  <Text className="text-[9px] uppercase" style={{ color: "#f59e0b", fontWeight: "800", letterSpacing: 0.5 }}>
                    Hidden
                  </Text>
                </View>
              ) : (
                <View
                  className="flex-row items-center rounded-md border px-1.5 py-0.5"
                  style={{ backgroundColor: "#eff6ff", borderColor: "rgba(26,115,232,0.2)", gap: 3 }}
                >
                  <Icon name="public" size={11} color="#1a73e8" />
                  <Text className="text-[9px] uppercase" style={{ color: "#1a73e8", fontWeight: "800", letterSpacing: 0.5 }}>
                    Shared
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Right: saving spinner / toast pill / edit pencil */}
        <View className="items-center justify-center" style={{ height: 26, minWidth: 26 }}>
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#1a73e8" />
          ) : toastMessage ? (
            <View
              className="rounded-full px-2 py-1"
              style={{ backgroundColor: toastMessage.type === "success" ? "#dcfce7" : "#fee2e2" }}
            >
              <Text
                className="text-[10px]"
                style={{ color: toastMessage.type === "success" ? "#166534" : "#991b1b", fontWeight: "800" }}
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

      {/* Control zone */}
      {isTimeType ? (
        <>
          <View
            className="mb-3 items-center rounded-xl border bg-[#f8fafc] py-3"
            style={{ borderColor: "rgba(26,115,232,0.2)" }}
          >
            <Text className="text-[22px] text-[#1a73e8]" style={{ fontWeight: "900", letterSpacing: 2 }}>
              {minutesToTime(currentVal)}
            </Text>
          </View>
          <SmoothSlider
          value={currentVal}
          max={1440}
          step={5}
          color={barColor}
          onChange={handleSliderChange}
          onCommit={(v) => submitDailyReport(v)}
          onDragChange={setIsDragging}
        />
        </>
      ) : isBoolean ? (
        <View
          className="flex-row items-center mb-2 rounded-[20px] p-1"
          style={{ backgroundColor: "#f1f5f9", height: 54 }}
        >
          <Pressable
            onPress={() => {
              if (currentVal === 1) return;
              setCurrentVal(1);
              currentValRef.current = 1;
              setIsCompleted(true);
              submitDailyReport(1);
            }}
            className="flex-1 flex-row items-center justify-center rounded-2xl"
            style={{ height: "100%", backgroundColor: currentVal === 1 ? "#dcfce7" : "transparent", gap: 6 }}
          >
            {currentVal === 1 && <Icon name="check" size={16} color="#166534" />}
            <Text className="text-[13px]" style={{ color: currentVal === 1 ? "#166534" : "#94a3b8", fontWeight: "900", letterSpacing: 2 }}>
              YES
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (currentVal === 0) return;
              setCurrentVal(0);
              currentValRef.current = 0;
              setIsCompleted(false);
              submitDailyReport(0);
            }}
            className="flex-1 flex-row items-center justify-center rounded-2xl"
            style={{ height: "100%", backgroundColor: currentVal === 0 ? "#fee2e2" : "transparent", gap: 6 }}
          >
            {currentVal === 0 && <Icon name="close" size={16} color="#991b1b" />}
            <Text className="text-[13px]" style={{ color: currentVal === 0 ? "#991b1b" : "#94a3b8", fontWeight: "900", letterSpacing: 2 }}>
              NO
            </Text>
          </Pressable>
        </View>
      ) : (
        <SmoothSlider
          value={currentVal}
          max={maxVal}
          step={1}
          color={barColor}
          onChange={handleSliderChange}
          onCommit={(v) => submitDailyReport(v)}
          onDragChange={setIsDragging}
        />
      )}

      {/* Bottom row: value indicator + drag hint */}
      <View className="flex-row items-center justify-between mt-1">
        {isCompleted && !isDragging ? (
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <Icon name="check_circle" size={16} color="#20c997" />
            <Text className="text-[14px]" style={{ color: "#20c997", fontWeight: "800" }}>
              {isTimeType ? `Logged: ${minutesToTime(currentVal)}` : "Completed"}
            </Text>
          </View>
        ) : (
          <Text className="text-[14px] text-[#0f172a]" style={{ fontWeight: "800" }}>
            {isTimeType
              ? "Pending Time Log"
              : !isBoolean
              ? `${currentVal}${suffix} / ${maxVal}${suffix}`
              : activity.progress || ""}
          </Text>
        )}

        {!isCompleted && !isBoolean && (
          <View className="flex-row items-center" style={{ gap: 3 }}>
            <Text className="text-[10px] uppercase text-[#a78bfa]" style={{ fontWeight: "800", letterSpacing: 1 }}>
              Drag slider to update
            </Text>
            <Icon name="chevron_right" size={13} color="#a78bfa" />
          </View>
        )}
      </View>
    </View>
  );
}

/* ================================================================== *
 * StudentDashboard
 * ================================================================== */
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
  const [dailyScore, setDailyScore] = useState(null); // { percentage, earnedMarks, maxMarks } | null
  const [isScoreLoading, setIsScoreLoading] = useState(true);
  const [dateColors, setDateColors] = useState({});
  const [showNotifications, setShowNotifications] = useState(false);
  const [isPushEnabled, setIsPushEnabled] = useState(true); // default true to avoid flash
  const [pushStatusReady, setPushStatusReady] = useState(false);

  // First Rank Splash / All Activities Completed Splash
  const [showRankSplash, setShowRankSplash] = useState(false);
  const [rankSplashScore, setRankSplashScore] = useState(null);
  const [rankSplashTitle, setRankSplashTitle] = useState("#1 Rank!");
  const [rankSplashSubtitle, setRankSplashSubtitle] = useState("You've topped the leaderboard");

  // Daily Score: GET /daily-score for the given date.
  const fetchDailyScore = (targetDate, isBackground = false) => {
    if (!userDetails?.user_id) return;
    if (!isBackground) setIsScoreLoading(true);
    const dateObj = targetDate || dates?.find((d) => d.active)?.fullDate || new Date();
    const formattedDate = formatDate(dateObj);

    getRequest("/daily-score", { user_id: userDetails.user_id, activity_date: formattedDate }, (response) => {
      if (response?.data?.status === 1) {
        setDailyScore(response.data.data);
      }
      setIsScoreLoading(false);
    });
  };

  // Exact Match to Mentor Logic: fetchDailyReport inside fetchActivities chain
  const fetchDailyReport = async (dateObj, currentActivities, isBackground = false) => {
    const resolveActivities = currentActivities || activities;
    if (!resolveActivities || !Array.isArray(resolveActivities) || resolveActivities.length === 0) {
      if (!isBackground) setIsLoading(false);
      return;
    }

    if (!userDetails?.user_id) return;

    try {
      if (!isBackground) setIsLoading(true);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
      const dd = String(dateObj.getDate()).padStart(2, "0");
      const formattedDate = `${yyyy}-${mm}-${dd}`;

      const payload = { user_id: userDetails.user_id, activity_date: formattedDate };

      postRequest("/report-as-per-date", payload, (response) => {
        if (!response?.data) {
          if (!isBackground) setIsLoading(false);
          return;
        }
        const res = response.data;
        if (res?.data) {
          const colorForDate = res.data.color || "#EF4444";
          setDateColors((prev) => ({ ...prev, [formattedDate]: colorForDate }));
        }
        if (res?.data?.daily_reports && Array.isArray(res.data.daily_reports)) {
          const reports = res.data.daily_reports;
          setActivities((prev) => {
            const list = (prev || []).map((act) => {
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
                newProgress = `${count || "00:00 AM"} / ${target}`;
                newStatus = count ? "Completed" : "Pending";
              } else {
                newProgress = `${count} / ${target}`;
                // count/target come back as STRINGS; compare numerically (a string compare
                // would flag "60" >= "120" as completed).
                const countNum = parseFloat(count);
                const targetNum = parseFloat(target);
                newStatus =
                  Number.isFinite(countNum) && Number.isFinite(targetNum) && countNum >= targetNum ? "Completed" : "Pending";
              }

              return { ...act, progress: newProgress, status: newStatus };
            });
            return list;
          });

          // ALL activities logged for TODAY -> celebration splash, once per day (remembered on the device).
          if (reports.length > 0 && resolveActivities.length > 0) {
            const allLogged = resolveActivities.every((act) => {
              const rep = reports.find((r) => String(r.activity_id) === String(act.id));
              return rep && rep.count !== null && rep.count !== undefined && rep.count !== "" && rep.count !== 0 && rep.count !== "0";
            });
            if (allLogged) {
              const sessionKey = `${userDetails.user_id}_${formattedDate}`;
              const isToday = formattedDate === toLocalDateString(new Date());
              if (isToday && !splashShownThisSession.has(sessionKey)) {
                // Mark right away so a second report refresh cannot trigger it again while storage is read.
                splashShownThisSession.add(sessionKey);
                getItem(`splash_shown_${sessionKey}`).then((stored) => {
                  if (stored) return;
                const totalMarks = reports.reduce((acc, r) => acc + (Number(r.marks) || 0), 0);
                getRequest("/weekly-ranking", { user_id: userDetails.user_id, page_no: 1, limit: 10, center_filter: true }, (rRes) => {
                  const rData = rRes?.data?.data;
                  const topUser = rData?.ranking?.find((r) => String(r.user_id) === String(userDetails.user_id));
                  const userRank = topUser?.rank || (rData?.isTopRanker ? 1 : null);

                  setRankSplashScore(topUser?.total_marks ?? (totalMarks || null));
                  if (userRank === 1 || rData?.isTopRanker) {
                    setRankSplashTitle("#1 Rank!");
                    setRankSplashSubtitle("You've topped the leaderboard!");
                  } else if (userRank) {
                    setRankSplashTitle(`#${userRank} Rank!`);
                    setRankSplashSubtitle("You've logged all daily sadhana activities!");
                  } else {
                    setRankSplashTitle("All Logged!");
                    setRankSplashSubtitle("You've completed all daily sadhana activities!");
                  }
                  // Remember right away, so it never shows again today (even after an app restart).
                  setItem(`splash_shown_${sessionKey}`, "true");
                  setShowRankSplash(true);
                });
                });
              }
            }
          }
        } else {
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
        if (!isBackground) setIsLoading(false);
      });
    } catch (e) {
      console.error(e);
      if (!isBackground) setIsLoading(false);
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
          const transformed = acctvtines_list.map((act) => {
            const vis = activityVisual(act.name);
            const typeMap = { numb: "COUNT", min: "DURATION", time: "TIME", boolean: "YES/NO", yes_no: "YES/NO" };

            return {
              id: act.activity_id,
              title: act.name,
              type: typeMap[act.activity_type] || "COUNT",
              progress: act.activity_type === "time" ? `0 / ${act.target || "05:00"}` : `0 / ${act.target || 10}`,
              status: "Pending",
              iconChipColor: vis.chip,
              iconSymbolColor: vis.fg,
              iconName: vis.icon,
              unit: act.unit,
              description: act.description,
              target: act.target,
              visibility: act.status,
            };
          });

          setActivities(transformed);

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
      fetchDailyScore(new Date());

      hasFetchedNotif.current = true;
      getRequest("/student-notification-list", { user_id: userDetails.user_id, page_no: 1 }, (res) => {
        if (res.data?.status === 1) {
          const list = Array.isArray(res.data.data) ? res.data.data : res.data.data?.data || [];
          const unread = list.filter((n) => String(n.status) === "0").length;
          setUnreadCount(unread);
        }
      });
    }
  }, [userDetails?.user_id]);

  // The rank / "all logged" splash is shown only from the daily-report check above:
  // once per day, after the sadhana for today has been filled.

  // Reminder status: cached locally, confirmed by /check-push-status.
  useEffect(() => {
    if (!userDetails?.user_id) return;
    let cancelled = false;
    (async () => {
      const cacheKey = `push_enabled_${userDetails.user_id}`;
      const cachedStatus = await getItem(cacheKey);
      if (cancelled) return;
      if (cachedStatus === "false") {
        setIsPushEnabled(false);
        setPushStatusReady(true);
      } else if (cachedStatus === "true") {
        setIsPushEnabled(true);
      }
      getRequest("/check-push-status", { user_id: userDetails.user_id }, (response) => {
        if (cancelled) return;
        const backendHasSub = response?.data?.isSubscribed;
        if (cachedStatus === "false") {
          setIsPushEnabled(false);
        } else if (backendHasSub !== undefined) {
          setIsPushEnabled(Boolean(backendHasSub));
          setItem(cacheKey, Boolean(backendHasSub) ? "true" : "false");
        }
        setPushStatusReady(true);
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [userDetails?.user_id]);

  const handleEnableReminders = () => {
    setIsPushEnabled(true);
    if (userDetails?.user_id) {
      registerForPush(userDetails).catch(() => {});
    }
    Alert.alert("Reminders", "Reminders enabled!");
  };

  // Live-refresh when the Sadhna Assistant chat saves a change.
  useEffect(() => {
    return onSadhnaActivityUpdated(() => {
      if (!userDetails?.user_id) return;
      fetchActivities();
      fetchDailyScore(dates?.find((d) => d.active)?.fullDate || new Date(), true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id, dates]);

  // Status colours for the whole date strip in one request.
  useEffect(() => {
    if (userDetails?.user_id && dates.length > 0) {
      postRequest(
        "/report-colors-range",
        { user_id: userDetails.user_id, start_date: formatDate(dates[0].fullDate), end_date: formatDate(dates[dates.length - 1].fullDate) },
        (response) => {
          if (response?.data?.status === 1 && response.data?.data?.colors) {
            setDateColors((prev) => ({ ...prev, ...response.data.data.colors }));
          }
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id, dates.length]);

  // Generate today-60 .. today+60
  useEffect(() => {
    const generatedDates = [];
    const today = new Date();
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    // today-60 .. today+60 (about 2 months each side); today is active by default.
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

  // Local list update after a slider save (matches web onProgressUpdate — no full refetch).
  const handleProgressUpdate = (id, newProps) => {
    setActivities((prev) => (prev || []).map((act) => (act.id === id ? { ...act, ...newProps } : act)));
    // Background refresh so the date colour, daily score and "all logged" splash stay in sync.
    fetchDailyReport(activeDateObj(), null, true);
    fetchDailyScore(activeDateObj(), true);
  };

  // ---- Activity write handlers (payloads copied EXACTLY from web) ---- //
  const activeDateObj = () => dates?.find((d) => d.active)?.fullDate || new Date();

  const formatDate = (dateObj) => {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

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

  // Centre "Today" in the date strip on open (needs both layout width and content size).
  const DATE_ITEM_W = 68;
  const DATE_GAP = 12;
  const DATE_PAD = 24;
  const TODAY_INDEX = 60;
  const dateScrollRef = useRef(null);
  const hasScrolledRef = useRef(false);
  const stripWidthRef = useRef(0);
  const stripContentWRef = useRef(0);
  const tryCenterToday = () => {
    if (hasScrolledRef.current) return;
    const w = stripWidthRef.current;
    const cw = stripContentWRef.current;
    if (!w || !cw || dates.length === 0) return;
    hasScrolledRef.current = true;
    const x = Math.max(0, DATE_PAD + TODAY_INDEX * (DATE_ITEM_W + DATE_GAP) + DATE_ITEM_W / 2 - w / 2);
    requestAnimationFrame(() => {
      try {
        dateScrollRef.current?.scrollTo({ x, y: 0, animated: false });
      } catch (e) {}
    });
  };
  const onDateStripContentSize = (cw) => {
    stripContentWRef.current = cw;
    tryCenterToday();
  };
  const onDateStripLayout = (e) => {
    stripWidthRef.current = e.nativeEvent.layout.width;
    tryCenterToday();
  };

  const activeFormattedDate = formatDate(activeDateObj());

  return (
    <Screen>
      <ScrollView
        className="flex-1 bg-[#f8fafc]"
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pt-6 pb-5">
          <Text className="text-[28px] text-[#0f172a]" style={{ fontWeight: "800", letterSpacing: -0.5 }}>
            Activities
          </Text>
          <View className="flex-row items-center" style={{ gap: 8 }}>
            <Pressable
              onPress={() => Linking.openURL(DEVELOPER_PAGE_URL).catch(() => Alert.alert("Could not open the link", DEVELOPER_PAGE_URL))}
              accessibilityRole="link"
              accessibilityLabel="Developer page"
              className="h-12 w-12 items-center justify-center rounded-full bg-white active:opacity-80"
              style={{ shadowColor: "#0f172a", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
            >
              <Icon name="code" size={24} color="#1a73e8" />
            </Pressable>
            <Pressable
              onPress={() => router.push("/student/analytics")}
              accessibilityLabel="Analytics"
              className="h-12 w-12 items-center justify-center rounded-full bg-white active:opacity-80"
              style={{ shadowColor: "#0f172a", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
            >
              <Icon name="bar_chart" size={22} color="#1a73e8" />
            </Pressable>
            <Pressable
              onPress={() => {
                setShowNotifications(true);
                setUnreadCount(0);
              }}
              className="relative h-12 w-12 items-center justify-center rounded-full bg-white active:opacity-80"
              style={{ shadowColor: "#0f172a", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
            >
              <Icon name="notifications" size={24} color="#0f172a" />
              {unreadCount > 0 && (
                <View
                  className="absolute -top-1 -right-1 h-5 w-5 items-center justify-center rounded-full"
                  style={{ backgroundColor: "#ea580c", borderWidth: 2, borderColor: "#fff" }}
                >
                  <Text style={{ color: "#fff", fontSize: 10, fontWeight: "900" }}>
                    {unreadCount > 9 ? "9+" : String(unreadCount)}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* Date strip (today-60 .. today+60, today centred) — fill level reflects the day's status colour (green full / amber half / red dashed) */}
        <ScrollView
          ref={dateScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={onDateStripLayout}
          onContentSizeChange={onDateStripContentSize}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 8, gap: 12 }}
        >
          {dates.map((item) => {
            const color = dateColors[formatDate(item.fullDate)];
            let fillPct = 0;
            let bg = "#ffffff";
            let border = "#e2e8f0";
            let borderStyle = "solid";
            let fillColor = "transparent";
            let textColor = "#0f172a";
            let monthColor = "#94a3b8";
            if (color === "#10B981") {
              fillPct = 100; fillColor = "#d1fae5"; bg = "#f4fdf8"; border = "#a7f3d0"; textColor = "#065f46"; monthColor = "#047857";
            } else if (color === "#F59E0B") {
              fillPct = 50; fillColor = "#fef3c7"; bg = "#fffdf5"; border = "#fde68a"; textColor = "#1e293b"; monthColor = "#b45309";
            } else if (color === "#EF4444") {
              border = "#fda4af"; borderStyle = "dashed"; textColor = "#475569"; monthColor = "#f43f5e";
            }
            return (
              <Pressable
                key={item.id}
                onPress={() => handleDateSelect(item.id)}
                className="items-center justify-center active:opacity-90"
                style={{
                  width: 68,
                  height: 88,
                  borderRadius: 20,
                  overflow: "hidden",
                  opacity: item.isFuture && !item.active ? 0.7 : 1,
                  backgroundColor: item.active ? "#1a73e8" : bg,
                  borderWidth: item.active ? 0 : 1.5,
                  borderColor: item.active ? "transparent" : border,
                  borderStyle: item.active ? "solid" : borderStyle,
                  shadowColor: item.active ? "#1a73e8" : "#0f172a",
                  shadowOpacity: item.active ? 0.3 : 0.04,
                  shadowRadius: item.active ? 12 : 6,
                  shadowOffset: { width: 0, height: item.active ? 6 : 2 },
                  elevation: item.active ? 5 : 1,
                }}
              >
                {!item.active && fillPct > 0 && (
                  <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${fillPct}%`, backgroundColor: fillColor }} />
                )}
                <Text className="text-[24px]" style={{ color: item.active ? "#fff" : textColor, fontWeight: "800", marginBottom: 2 }}>
                  {item.date}
                </Text>
                <Text
                  className="text-[12px] uppercase"
                  style={{ color: item.active ? "rgba(255,255,255,0.9)" : monthColor, fontWeight: "800", letterSpacing: 1 }}
                >
                  {item.month}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Enable Reminders banner (blue) */}
        {pushStatusReady && !isPushEnabled && (
          <View className="px-6 mt-3">
            <View
              className="flex-row items-center justify-between rounded-2xl border bg-white p-4"
              style={{ borderColor: "rgba(26,115,232,0.2)" }}
            >
              <View className="flex-row items-center" style={{ gap: 12, flex: 1 }}>
                <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: "#eff6ff" }}>
                  <Icon name="notifications" size={20} color="#1a73e8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text className="text-[14px] text-[#0f172a]" style={{ fontWeight: "800" }}>
                    Enable Reminders
                  </Text>
                  <Text className="text-[11px] text-[#6b7280] mt-0.5">Stay updated with weekly sadhana reminders</Text>
                </View>
              </View>
              <Pressable
                onPress={handleEnableReminders}
                className="rounded-full px-4 py-2 active:opacity-90"
                style={{ backgroundColor: "#1a73e8" }}
              >
                <Text className="text-[12px] text-white" style={{ fontWeight: "800" }}>
                  Enable
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Activities list */}
        <View className="px-6 mt-4">
          {isLoading ? (
            <View className="items-center justify-center pt-10" style={{ gap: 12 }}>
              <ActivityIndicator size="large" color="#1a73e8" />
              <Text className="text-[15px] text-[#94a3b8]" style={{ fontWeight: "600" }}>
                Loading activities...
              </Text>
            </View>
          ) : activities?.length > 0 ? (
            <QuickCardsProvider>
              {activities.map((act) =>
                act ? (
                  <React.Fragment key={act.id}>
                    <ActivityCard
                      activity={act}
                      userDetails={userDetails}
                      selectedDate={activeFormattedDate}
                      onProgressUpdate={handleProgressUpdate}
                      onEdit={handleEditClick}
                    />
                    {/* Optional Reading / Hearing card under those activities (web QuickCardFor) */}
                    <QuickCardFor activity={act} selectedDate={activeFormattedDate} />
                  </React.Fragment>
                ) : null
              )}
            </QuickCardsProvider>
          ) : (
            <View className="items-center pt-10">
              <Text className="text-[18px] text-[#64748b]" style={{ fontWeight: "700" }}>
                No activities found
              </Text>
              <Text className="text-[14px] text-[#94a3b8] mt-1">Tap Add Activity to add one</Text>
            </View>
          )}
        </View>

        {/* Add Activity */}
        {!isLoading && (
          <View className="px-6">
            <Pressable
              onPress={() => setIsNewActivityOpen(true)}
              className="flex-row items-center justify-center active:opacity-80"
              style={{
                marginTop: 8,
                paddingVertical: 16,
                borderRadius: 24,
                borderWidth: 2,
                borderStyle: "dashed",
                borderColor: "#93c5fd",
                backgroundColor: "rgba(239,246,255,0.5)",
                gap: 8,
              }}
            >
              <Icon name="add" size={20} color="#2563eb" />
              <Text style={{ color: "#2563eb", fontWeight: "800", fontSize: 15 }}>Add Activity</Text>
            </Pressable>
          </View>
        )}

        {/* Gita quote card (blue) */}
        {!isLoading && (
          <View className="px-6 mt-6 mb-2">
            <View
              className="rounded-2xl bg-white p-6"
              style={{
                borderLeftWidth: 4,
                borderLeftColor: "#1a73e8",
                shadowColor: "#0f172a",
                shadowOpacity: 0.05,
                shadowRadius: 15,
                shadowOffset: { width: 0, height: 2 },
                elevation: 3,
              }}
            >
              <Text className="text-[17px] text-[#0f172a]" style={{ fontWeight: "600", fontStyle: "italic", lineHeight: 26 }}>
                "{sloka.text}"
              </Text>
              <Text
                className="text-[11px] uppercase mt-4"
                style={{ color: "#1a73e8", fontWeight: "800", letterSpacing: 2 }}
              >
                {sloka.ref}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Floating marks bubble + Sadhna Assistant launcher (sits above the bubble) */}
      <DailyScoreIndicator
        scoreData={dailyScore}
        isLoading={isScoreLoading}
        activityDate={toLocalDateString(dates?.find((x) => x.active)?.fullDate || new Date())}
        onSchemeChanged={() => {
          // today's marks are recalculated by the server in the background: ask again shortly
          setTimeout(() => fetchDailyScore(dates?.find((x) => x.active)?.fullDate || new Date(), true), 1500);
        }}
      />
      <SadhnaAssistantLauncher />

      <BottomNav role="student" />
      <ToastHost />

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
      <StudentNotificationsPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} userDetails={userDetails} />

      <FirstRankSplash
        isVisible={showRankSplash}
        studentName={userDetails?.name}
        score={rankSplashScore}
        rankText={rankSplashTitle}
        subtitle={rankSplashSubtitle}
        onContinue={() => {
          setShowRankSplash(false);
          splashShownThisSession.add(`${userDetails?.user_id}_${activeFormattedDate}`);
          setItem(`splash_shown_${userDetails?.user_id}_${activeFormattedDate}`, "true");
        }}
      />
    </Screen>
  );
}

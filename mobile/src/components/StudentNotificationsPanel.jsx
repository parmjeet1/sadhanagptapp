import React, { useState, useEffect } from "react";
import { View, Text, Pressable, Modal, ScrollView, ActivityIndicator, Image } from "react-native";
import Icon from "./Icon";
import { getRequest } from "../services/api";
import { IMAGE_URL } from "../config";

// Mobile port of web NotificationsPanel: "Updates" (notification list) + "Rankings" (leaderboard).
export default function StudentNotificationsPanel({ isOpen, onClose, userDetails }) {
  const [tab, setTab] = useState("rankings"); // opens on Rankings by default

  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const [rankingType, setRankingType] = useState("center");
  const [timeFilter, setTimeFilter] = useState("yesterday"); // opens on Previous Day by default
  const [rankings, setRankings] = useState([]);
  const [currentUserRank, setCurrentUserRank] = useState(null);
  const [rankingPage, setRankingPage] = useState(1);
  const [hasMoreRankings, setHasMoreRankings] = useState(true);
  const [isLoadingRankings, setIsLoadingRankings] = useState(false);
  const [isFetchingMoreRankings, setIsFetchingMoreRankings] = useState(false);

  const fetchNotifications = (pageNum = 1, append = false) => {
    if (!userDetails?.user_id) return;
    if (append) setIsFetchingMore(true);
    else setIsLoading(true);

    getRequest("/student-notification-list", { user_id: userDetails.user_id, page_no: pageNum }, (res) => {
      const resData = res?.data;
      if (resData && resData.status === 1) {
        const newData = Array.isArray(resData.data) ? resData.data : resData.data?.data || [];
        setNotifications((prev) => (append ? [...prev, ...newData] : newData));
        setHasMore(newData.length >= 5);
      }
      setIsLoading(false);
      setIsFetchingMore(false);
    });
  };

  const fetchRankings = (pageNum = 1, append = false, type = rankingType, filter = timeFilter) => {
    if (!userDetails?.user_id) return;
    if (append) setIsFetchingMoreRankings(true);
    else setIsLoadingRankings(true);

    getRequest(
      "/weekly-ranking",
      { user_id: userDetails.user_id, page_no: pageNum, limit: 10, center_filter: type === "center", time_filter: filter },
      (res) => {
        const resData = res?.data;
        if (resData && resData.status === 1) {
          const newData = resData.data?.ranking || [];
          if (append) setRankings((prev) => [...prev, ...newData]);
          else {
            setRankings(newData);
            setCurrentUserRank(resData.data?.currentUserRank ?? null);
          }
          setHasMoreRankings(newData.length >= 10);
        }
        setIsLoadingRankings(false);
        setIsFetchingMoreRankings(false);
      }
    );
  };

  useEffect(() => {
    if (isOpen) {
      if (tab === "notifications") {
        setPage(1);
        fetchNotifications(1, false);
      } else {
        setRankingPage(1);
        fetchRankings(1, false, rankingType, timeFilter);
      }
    } else {
      // Reset defaults for next time: Rankings tab -> Group Rank -> Previous Day.
      setTab("rankings");
      setTimeFilter("yesterday");
      setRankingType("center");
    }
  }, [isOpen, tab, rankingType, timeFilter]);

  const loadMoreNotifications = () => {
    if (isFetchingMore || !hasMore) return;
    const next = page + 1;
    setPage(next);
    fetchNotifications(next, true);
  };
  const loadMoreRankings = () => {
    if (isFetchingMoreRankings || !hasMoreRankings) return;
    const next = rankingPage + 1;
    setRankingPage(next);
    fetchRankings(next, true, rankingType, timeFilter);
  };

  const Seg = ({ active, onPress, label, activeColor = "#0d9488", filled = false }) => (
    <Pressable
      onPress={onPress}
      className="flex-1 items-center justify-center rounded-xl py-2"
      style={{
        backgroundColor: active ? (filled ? activeColor : "#fff") : "transparent",
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: "800", color: active ? (filled ? "#fff" : activeColor) : "#6b7280" }}>{label}</Text>
    </Pressable>
  );

  const rankLabel = (kind) => `${kind} ${rankingType === "center" ? "Group" : "Global"} Rank`;
  const rankSub =
    timeFilter === "today"
      ? rankingType === "center" ? "today in your group" : "today globally"
      : timeFilter === "yesterday"
      ? rankingType === "center" ? "yesterday in your group" : "yesterday globally"
      : rankingType === "center" ? "this week in your group" : "this week globally";

  return (
    <Modal visible={!!isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.25)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={{ height: "85%", backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" }}>
          <View className="px-6 pt-6 pb-4" style={{ borderBottomWidth: 1, borderBottomColor: "#f3f4f6" }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text style={{ fontSize: 20, fontWeight: "900", color: "#0f172a" }}>Updates & Rankings</Text>
              <Pressable onPress={onClose} accessibilityLabel="Close panel" className="h-9 w-9 items-center justify-center rounded-full active:opacity-70" style={{ backgroundColor: "#f9fafb" }}>
                <Icon name="close" size={20} color="#9ca3af" />
              </Pressable>
            </View>
            <View className="flex-row rounded-2xl p-1" style={{ backgroundColor: "#f1f5f9" }}>
              <Seg active={tab === "notifications"} onPress={() => setTab("notifications")} label="Updates" activeColor="#ea580c" />
              <Seg active={tab === "rankings"} onPress={() => setTab("rankings")} label="Rankings" activeColor="#0d9488" />
            </View>
          </View>

          <ScrollView className="flex-1" style={{ backgroundColor: "#fcfcfc" }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
            {tab === "notifications" ? (
              isLoading && page === 1 ? (
                <View className="items-center pt-20" style={{ gap: 12 }}>
                  <ActivityIndicator size="large" color="#1a73e8" />
                  <Text style={{ color: "#9ca3af", fontSize: 13, fontWeight: "700" }}>Checking for updates...</Text>
                </View>
              ) : notifications.length === 0 ? (
                <View className="items-center py-20 px-8">
                  <Icon name="notifications" size={36} color="#e5e7eb" />
                  <Text style={{ marginTop: 12, fontSize: 15, fontWeight: "700", color: "#9ca3af" }}>All caught up!</Text>
                  <Text style={{ marginTop: 4, fontSize: 13, color: "#d1d5db" }}>No new notifications at the moment.</Text>
                </View>
              ) : (
                <>
                  {notifications.map((notif, idx) => {
                    const isRead = String(notif.status) === "1";
                    const timeStr = notif.created_at
                      ? new Date(notif.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
                      : "Recent";
                    return (
                      <View
                        key={notif.id || idx}
                        style={{
                          padding: 16,
                          borderRadius: 24,
                          backgroundColor: "#fff",
                          borderWidth: 1,
                          borderColor: isRead ? "transparent" : "#ffedd5",
                          overflow: "hidden",
                        }}
                      >
                        {!isRead && <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, backgroundColor: "#f97316" }} />}
                        <View className="flex-row" style={{ gap: 12 }}>
                          <View className="h-9 w-9 items-center justify-center rounded-2xl" style={{ backgroundColor: isRead ? "#f9fafb" : "#ffedd5" }}>
                            <Icon name="notifications" size={16} color={isRead ? "#d1d5db" : "#ea580c"} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                              <Text style={{ flex: 1, fontSize: 14, fontWeight: isRead ? "700" : "900", color: isRead ? "#6b7280" : "#0f172a" }}>{notif.heading}</Text>
                              {!isRead && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#f97316", marginTop: 4 }} />}
                            </View>
                            <Text style={{ fontSize: 12, color: "#9ca3af", marginTop: 4, lineHeight: 18 }}>{notif.description}</Text>
                            <Text style={{ fontSize: 10, fontWeight: "700", color: "#d1d5db", marginTop: 8, letterSpacing: 1, textTransform: "uppercase" }}>{timeStr}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                  {hasMore && notifications.length >= 5 && (
                    <Pressable onPress={loadMoreNotifications} disabled={isFetchingMore} className="self-center rounded-full px-6 py-2.5 active:opacity-80" style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#f3f4f6" }}>
                      {isFetchingMore ? <ActivityIndicator size="small" color="#1a73e8" /> : <Text style={{ fontSize: 12, fontWeight: "900", color: "#1a73e8" }}>Earlier Updates</Text>}
                    </Pressable>
                  )}
                </>
              )
            ) : (
              <View style={{ gap: 14 }}>
                <View className="flex-row rounded-2xl p-1" style={{ backgroundColor: "#e2e8f0" }}>
                  <Seg active={rankingType === "center"} onPress={() => setRankingType("center")} label="Group Rank" activeColor="#0d9488" />
                  <Seg active={rankingType === "global"} onPress={() => setRankingType("global")} label="Global Rank" activeColor="#2563eb" />
                </View>
                <View className="flex-row rounded-2xl p-1" style={{ backgroundColor: "#f1f5f9" }}>
                  <Seg active={timeFilter === "today"} onPress={() => setTimeFilter("today")} label="Today" filled />
                  <Seg active={timeFilter === "yesterday"} onPress={() => setTimeFilter("yesterday")} label="Previous Day" filled />
                  <Seg active={timeFilter === "weekly"} onPress={() => setTimeFilter("weekly")} label="Last 1 Week" filled />
                </View>

                {currentUserRank !== null && (
                  <View style={{ backgroundColor: "#0d9488", borderRadius: 20, padding: 20 }}>
                    <Text style={{ color: "#ccfbf1", fontSize: 12, fontWeight: "500", letterSpacing: 1, textTransform: "uppercase" }}>
                      {rankLabel(timeFilter === "today" ? "Your Daily" : timeFilter === "yesterday" ? "Your Previous Day" : "Your Weekly")}
                    </Text>
                    <View className="flex-row items-end" style={{ gap: 8, marginTop: 4 }}>
                      <Text style={{ color: "#fff", fontSize: 36, fontWeight: "900" }}>#{currentUserRank}</Text>
                      <Text style={{ color: "#ccfbf1", fontSize: 12, fontWeight: "500", paddingBottom: 6 }}>{rankSub}</Text>
                    </View>
                  </View>
                )}

                {isLoadingRankings && rankingPage === 1 ? (
                  <View className="items-center pt-16" style={{ gap: 12 }}>
                    <ActivityIndicator size="large" color="#14b8a6" />
                    <Text style={{ color: "#9ca3af", fontSize: 13, fontWeight: "700" }}>Loading leaderboard...</Text>
                  </View>
                ) : rankings.length === 0 ? (
                  <View className="items-center py-16 px-6">
                    <Icon name="emoji_events" size={30} color="#d1d5db" />
                    <Text style={{ marginTop: 8, fontSize: 14, fontWeight: "700", color: "#9ca3af" }}>No rankings available</Text>
                  </View>
                ) : (
                  <View style={{ backgroundColor: "#fff", borderRadius: 24, padding: 16, borderWidth: 1, borderColor: "#f3f4f6", gap: 12 }}>
                    {rankings.map((user, idx) => {
                      const rank = user.rank ?? idx + 1; // rank from the server (same percentage = same rank)
                      const hasMarks = Number(user.total_marks) > 0;
                      let rc = { bg: "#f3f4f6", fg: "#6b7280", bd: "transparent" };
                      if (hasMarks && rank === 1) rc = { bg: "#fef9c3", fg: "#ca8a04", bd: "#fde047" };
                      if (hasMarks && rank === 2) rc = { bg: "#f1f5f9", fg: "#475569", bd: "#cbd5e1" };
                      if (hasMarks && rank === 3) rc = { bg: "#fef3c7", fg: "#b45309", bd: "#fcd34d" };
                      const avatarUrl = user.profile ? (String(user.profile).startsWith("http") ? user.profile : `${IMAGE_URL}${user.profile}`) : null;
                      return (
                        <View key={user.user_id || idx} className="flex-row items-center" style={{ gap: 12, padding: 8 }}>
                          <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: rc.bg, borderWidth: 1, borderColor: rc.bd }}>
                            <Text style={{ color: rc.fg, fontWeight: "900", fontSize: 11 }}>#{rank}</Text>
                          </View>
                          {avatarUrl ? (
                            <Image source={{ uri: avatarUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} />
                          ) : (
                            <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: "#818cf8" }}>
                              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>{(user.name || "?").charAt(0).toUpperCase()}</Text>
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontWeight: "700", color: "#1e293b", fontSize: 14 }}>{user.name}</Text>
                            <Text style={{ fontSize: 11, fontWeight: "500", color: "#9ca3af" }}>{user.percentage ?? 0}% · {user.total_marks || 0} Marks</Text>
                          </View>
                        </View>
                      );
                    })}
                    {hasMoreRankings && rankings.length >= 10 && (
                      <Pressable onPress={loadMoreRankings} disabled={isFetchingMoreRankings} className="self-center rounded-full px-6 py-2 active:opacity-80" style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#f3f4f6" }}>
                        {isFetchingMoreRankings ? <ActivityIndicator size="small" color="#0d9488" /> : <Text style={{ fontSize: 12, fontWeight: "900", color: "#0d9488" }}>Load More Ranks</Text>}
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

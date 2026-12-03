import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import StudentNotificationsPanel from "../../src/components/StudentNotificationsPanel";
import { COLORS } from "../../src/theme";
import { postRequest, getRequest, deleteRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import ReportSettingsModal from "../../src/components/ReportSettingsModal";
import AiDateFilterModal from "../../src/components/AiDateFilterModal";
import { buildInviteLink, copyInviteLink, shareInviteLink } from "../../src/lib/inviteLink";

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

function AiButton({ label, onPress, small }) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center rounded-full active:opacity-80"
      style={{
        backgroundColor: "#2563eb",
        gap: small ? 4 : 6,
        paddingHorizontal: small ? 8 : 12,
        paddingVertical: small ? 4 : 6,
      }}
    >
      <Icon name="psychology" size={small ? 12 : 14} color="#fff" />
      <Text className="font-sans-extrabold" style={{ color: "#fff", fontSize: small ? 10 : 11, letterSpacing: 0.5 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function RankList({ title, items, loading, onSelect, onViewAll, danger, width }) {
  return (
    <View
      className="rounded-3xl p-5"
      style={{
        width,
        backgroundColor: danger ? "#fef2f2" : "#fff",
        borderWidth: 1,
        borderColor: danger ? "#fee2e2" : "#e5e7eb",
        ...CARD_SHADOW,
      }}
    >
      <View className="mb-4 flex-row items-center" style={{ gap: 10 }}>
        <View
          className="h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: danger ? "#fff" : "#eff6ff" }}
        >
          <Icon name={danger ? "warning" : "emoji_events"} size={16} color={danger ? "#ef4444" : "#3b82f6"} />
        </View>
        <Text className="flex-1 font-sans-bold" style={{ fontSize: 14, color: danger ? "#991b1b" : "#0f172a" }}>
          {title}
        </Text>
      </View>
      <View className="flex-1" style={{ borderTopWidth: danger ? 0 : 1, borderTopColor: "#f1f5f9", paddingTop: 10 }}>
        {loading ? (
          <ActivityIndicator size="small" color={danger ? "#ef4444" : "#3b82f6"} />
        ) : items.length > 0 ? (
          items.map((s, idx) => (
            <Pressable
              key={s.student_id}
              onPress={() => onSelect(s)}
              className="flex-row items-center active:opacity-70"
              style={{ gap: 8, marginBottom: 10 }}
            >
              <Text className="font-sans-bold" style={{ width: 14, textAlign: "center", color: danger ? "#b91c1c" : "#6b7280", fontSize: 13 }}>
                {idx + 1}
              </Text>
              <Text style={{ color: danger ? "#fca5a5" : "#9ca3af" }}>-</Text>
              <Text numberOfLines={1} className="flex-1 font-sans-semibold" style={{ fontSize: 13, color: danger ? "#b91c1c" : "#6b7280" }}>
                {s.student_name}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={{ fontSize: 13, color: danger ? "#f87171" : "#9ca3af" }}>No data</Text>
        )}
      </View>
      <Pressable
        onPress={onViewAll}
        className="mt-3 flex-row items-center justify-center rounded-2xl py-3 active:opacity-80"
        style={{ backgroundColor: danger ? "rgba(255,255,255,0.7)" : "#eff6ff", gap: 2 }}
      >
        <Text className="font-sans-bold" style={{ fontSize: 13, color: danger ? "#dc2626" : "#2563eb" }}>View All</Text>
        <Icon name="chevron_right" size={16} color={danger ? "#dc2626" : "#2563eb"} />
      </Pressable>
    </View>
  );
}

function QuickAction({ icon, label, bg, border, color, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      className="items-center justify-center rounded-2xl active:opacity-80"
      style={{ width: "18.4%", aspectRatio: 0.75, backgroundColor: bg, borderWidth: 1, borderColor: border, padding: 4 }}
    >
      <Icon name={icon} size={22} color={color} />
      <Text className="font-sans-bold text-center" style={{ fontSize: 10, marginTop: 4, color: "#0f172a" }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function CounsellorAnalytics() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  // phone: each rank card is 75% wide (swipe sideways); wide screens: two equal cards
  const rankCardWidth = windowWidth >= 640 ? (windowWidth - 48 - 16) / 2 : windowWidth * 0.75;
  const { userDetails } = useUser();
  const [showNotifications, setShowNotifications] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddGroupOpen, setIsAddGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupCity, setNewGroupCity] = useState("");
  const [addGroupError, setAddGroupError] = useState("");

  const [groups, setGroups] = useState([]);
  const [ungroupedCount, setUngroupedCount] = useState(0);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [totalMentees, setTotalMentees] = useState(0);

  const [topRanks, setTopRanks] = useState([]);
  const [bottomRanks, setBottomRanks] = useState([]);
  const [isLoadingRanks, setIsLoadingRanks] = useState(true);

  const [editGroup, setEditGroup] = useState(null);
  const [deleteGroup, setDeleteGroup] = useState(null);
  const [selectedGroupForOptions, setSelectedGroupForOptions] = useState(null);

  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [selectedGroupForAi, setSelectedGroupForAi] = useState(null);

  const [toastState, setToastState] = useState({ show: false, message: "", type: "success" });
  const showToast = (message, type = "success") => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToastState({ show: true, message: msg, type });
    setTimeout(() => setToastState((prev) => ({ ...prev, show: false })), 4000);
  };

  const handleAllGroupsAiAnalysis = () => {
    setSelectedGroupForAi(null);
    setIsAiModalOpen(true);
  };
  const handleGroupAiAnalysis = (group) => {
    setSelectedGroupForAi(group);
    setIsAiModalOpen(true);
  };

  const fetchGroups = async () => {
    try {
      setIsLoadingGroups(true);
      const payload = { user_id: userDetails.user_id, page_no: 1 };

      getRequest("/group-list", payload, (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          const fetchedGroups = res.data.map((g) => ({
            id: g.center_id,
            name: g.name,
            members: g.total_student || 0,
            status: g.city || "Active",
          }));
          setGroups(fetchedGroups);
          const sumMentees = fetchedGroups.reduce((acc, g) => acc + (Number(g.members) || 0), 0);
          setTotalMentees(sumMentees);
        }
        setIsLoadingGroups(false);
      });

      // Mentees not in any group -> "Ungrouped" card (shown only when > 0)
      getRequest(
        "/student-list",
        { user_id: userDetails.user_id, page_no: 1, rowSelected: 1, categroy: "un-categorized" },
        (response) => {
          const r = response.data;
          if (r && r.code === 200) setUngroupedCount(Number(r.total ?? r.total_records ?? 0) || 0);
        }
      );

      // Accurate total count of all mentees
      getRequest("/student-list", { user_id: userDetails.user_id, page_no: 1, rowSelected: 1 }, (response) => {
        const res = response.data;
        if (res && res.code === 200) {
          const exactTotal = res.total_records ?? res.total ?? res.total_students ?? res.total_student;
          if (exactTotal !== undefined && exactTotal !== null && !isNaN(exactTotal)) {
            setTotalMentees(Number(exactTotal));
          }
        }
      });
    } catch (error) {
      console.error("Error fetching groups:", error);
      setIsLoadingGroups(false);
    }
  };

  const fetchRanks = async () => {
    try {
      setIsLoadingRanks(true);
      getRequest(`/student-rank?limit=3&sort=desc&user_id=${userDetails.user_id}`, {}, (response) => {
        if (response.data && response.data.code === 200) {
          setTopRanks(response.data.data.ranks || []);
        }
      });
      getRequest(`/student-rank?limit=3&sort=asc&user_id=${userDetails.user_id}`, {}, (response) => {
        if (response.data && response.data.code === 200) {
          setBottomRanks(response.data.data.ranks || []);
        }
        setIsLoadingRanks(false);
      });
    } catch (error) {
      console.error("Error fetching ranks:", error);
      setIsLoadingRanks(false);
    }
  };

  useEffect(() => {
    if (userDetails?.user_id) {
      fetchGroups();
      fetchRanks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  const handleAddGroup = async (newGroupData) => {
    try {
      const payload = {
        user_id: userDetails.user_id,
        name: newGroupData.name,
        city: newGroupData.city,
      };
      postRequest("/add-new-group", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          fetchGroups();
          setIsAddGroupOpen(false);
          showToast(message, "success");
        } else {
          showToast(message, "error");
        }
      });
    } catch (error) {
      console.error("Error adding group:", error);
      showToast("Failed to add group", "error");
    }
  };

  const submitAddGroup = () => {
    if (!newGroupName.trim()) {
      setAddGroupError("Please enter a group name");
      return;
    }
    setAddGroupError("");
    handleAddGroup({ name: newGroupName, city: newGroupCity });
    setNewGroupName("");
    setNewGroupCity("");
    setIsAddGroupOpen(false);
  };

  const submitEditGroup = async () => {
    if (!editGroup.name.trim()) {
      showToast("Group name cannot be empty", "error");
      return;
    }
    try {
      const payload = {
        user_id: userDetails.user_id,
        center_id: editGroup.id,
        name: editGroup.name,
        city: editGroup.city || editGroup.status,
      };
      postRequest("/edit-center", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          showToast(message || "Group updated successfully", "success");
          setEditGroup(null);
          fetchGroups();
        } else {
          showToast(message || "Failed to update group", "error");
        }
      });
    } catch (error) {
      showToast("Failed to update group", "error");
    }
  };

  const submitDeleteGroup = async () => {
    try {
      const payload = { user_id: userDetails.user_id, center_id: deleteGroup.id };
      // backend '/delete-center' is DELETE-only
      deleteRequest("/delete-center", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          showToast(message || "Group deleted successfully", "success");
          setDeleteGroup(null);
          fetchGroups();
        } else {
          showToast(message || "Failed to delete group", "error");
        }
      });
    } catch (error) {
      showToast("Failed to delete group", "error");
    }
  };

  // Same helper + message as the Profile screen: opens the phone Share sheet; if that fails, copy the link instead.
  const handleInvite = async () => {
    const link = buildInviteLink(userDetails.user_id);
    const result = await shareInviteLink(link);
    if (result === "failed") {
      const ok = await copyInviteLink(link);
      showToast(
        ok ? "Link copied. Please share it with mentees to join the group." : "Could not open sharing. Please try again.",
        ok ? "success" : "error"
      );
    }
  };

  const openMentee = (s) =>
    router.push({
      pathname: `/counsellor/mentee/${s.student_id}`,
      params: { name: s.student_name },
    });

  return (
    <Screen edges={["top"]}>
      <ScrollView className="flex-1 bg-white" contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pt-6 pb-6">
          <Text className="font-sans-bold text-[#0f172a]" style={{ fontSize: 28 }}>
            Dashboard
          </Text>
          <Pressable
            onPress={() => setShowNotifications(true)}
            className="h-12 w-12 items-center justify-center rounded-full border border-[#e5e7eb] bg-white active:opacity-90"
            style={CARD_SHADOW}
          >
            <Icon name="notifications" size={22} color="#6b7280" />
            <View className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ef4444]" />
          </Pressable>
        </View>

        {/* Mentees n Group Management */}
        <View className="mb-6 px-6">
          <Pressable
            onPress={() => router.push("/counsellor/mentees")}
            className="flex-row items-center justify-center rounded-[20px] bg-[#2563eb] py-4 active:opacity-90"
            style={{ gap: 8, shadowColor: "#3b82f6", shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}
          >
            <Icon name="groups" size={20} color="#fff" />
            <Text className="font-sans-bold text-white" style={{ fontSize: 16 }}>
              Mentees n Group Management{!isLoadingGroups ? ` (Total - ${totalMentees})` : ""}
            </Text>
          </Pressable>
        </View>

        {/* Ranks: the two cards sit side by side and swipe sideways on a phone (snap), like the web */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={rankCardWidth + 16}
          decelerationRate="fast"
          snapToAlignment="start"
          className="mb-6"
          contentContainerStyle={{ paddingHorizontal: 24, gap: 16 }}
        >
          <RankList
            width={rankCardWidth}
            title={"Students\nRank"}
            items={topRanks}
            loading={isLoadingRanks}
            onSelect={openMentee}
            onViewAll={() => router.push("/counsellor/ranks/top")}
          />
          <RankList
            width={rankCardWidth}
            danger
            title={"Students Need Follow-up"}
            items={bottomRanks}
            loading={isLoadingRanks}
            onSelect={openMentee}
            onViewAll={() => router.push("/counsellor/ranks/bottom")}
          />
        </ScrollView>

        {/* Groups */}
        <View className="mb-6 px-6">
          <View className="rounded-[28px] border border-[#e5e7eb] bg-white p-5" style={CARD_SHADOW}>
            <View className="mb-4 flex-row items-center justify-between">
              <View className="flex-row items-center" style={{ gap: 10 }}>
                <Icon name="groups" size={20} color="#2563eb" />
                <Text className="font-sans-bold text-[#0f172a]" style={{ fontSize: 18 }}>Groups</Text>
              </View>
              <AiButton label="AI All Groups" onPress={handleAllGroupsAiAnalysis} />
            </View>

            {isLoadingGroups ? (
              <Text style={{ fontSize: 14, color: "#6b7280", paddingVertical: 16 }}>Loading groups...</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
                {groups.map((group) => (
                  <Pressable
                    key={group.id}
                    onPress={() =>
                      router.push({
                        pathname: "/counsellor/group-mentees",
                        params: { groupName: group.name, centerId: String(group.id) },
                      })
                    }
                    className="rounded-2xl border border-[#f1f5f9] bg-white p-3.5 active:opacity-90"
                    style={{ width: 195, ...CARD_SHADOW }}
                  >
                    <View className="mb-2 flex-row items-center justify-between">
                      <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#eff6ff]">
                        <Icon name="groups" size={20} color="#2563eb" />
                      </View>
                      <View className="flex-row items-center" style={{ gap: 6 }}>
                        <AiButton small label="AI" onPress={() => handleGroupAiAnalysis(group)} />
                        <Pressable onPress={() => setSelectedGroupForOptions(group)} hitSlop={8} className="p-1 active:opacity-70">
                          <Icon name="more_vert" size={18} color="#94a3b8" />
                        </Pressable>
                      </View>
                    </View>
                    <Text numberOfLines={1} className="font-sans-extrabold text-[#0f172a]" style={{ fontSize: 14 }}>
                      {group.name}
                    </Text>
                    <View className="mt-1 flex-row items-center justify-between">
                      <Text style={{ fontSize: 11, color: "#64748b" }}>{group.members} members</Text>
                      <View className="rounded-md bg-[#eff6ff] px-2 py-0.5">
                        <Text className="font-sans-bold" style={{ fontSize: 10, color: "#2563eb" }}>Group</Text>
                      </View>
                    </View>
                  </Pressable>
                ))}

                {ungroupedCount > 0 && (
                  <Pressable
                    onPress={() => router.push("/counsellor/ungrouped")}
                    className="rounded-2xl border border-[#f1f5f9] bg-white p-3.5 active:opacity-90"
                    style={{ width: 195, ...CARD_SHADOW }}
                  >
                    <View className="mb-2 h-10 w-10 items-center justify-center rounded-xl bg-[#fffbeb]">
                      <Icon name="person" size={20} color="#d97706" />
                    </View>
                    <Text numberOfLines={1} className="font-sans-extrabold text-[#0f172a]" style={{ fontSize: 14 }}>
                      Ungrouped
                    </Text>
                    <View className="mt-1 flex-row items-center justify-between">
                      <Text style={{ fontSize: 11, color: "#64748b" }}>{ungroupedCount} members</Text>
                      <View className="rounded-md bg-[#fffbeb] px-2 py-0.5">
                        <Text className="font-sans-bold" style={{ fontSize: 10, color: "#d97706" }}>No group</Text>
                      </View>
                    </View>
                  </Pressable>
                )}

                <Pressable
                  onPress={() => setIsAddGroupOpen(true)}
                  className="items-center justify-center rounded-2xl p-3.5 active:opacity-80"
                  style={{ width: 195, minHeight: 105, borderWidth: 2, borderStyle: "dashed", borderColor: "#bfdbfe", backgroundColor: "rgba(239,246,255,0.5)", gap: 8 }}
                >
                  <View className="h-8 w-8 items-center justify-center rounded-full bg-white">
                    <Icon name="add" size={20} color="#2563eb" />
                  </View>
                  <Text className="font-sans-bold" style={{ fontSize: 13, color: "#2563eb" }}>Add New Group</Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>

        {/* Quick Actions */}
        <View className="mb-6 px-6">
          <View className="rounded-[28px] border border-[#e5e7eb] bg-white p-5" style={CARD_SHADOW}>
            <View className="mb-4 flex-row items-center" style={{ gap: 10 }}>
              <Icon name="bolt" size={20} color="#2563eb" />
              <Text className="font-sans-bold text-[#0f172a]" style={{ fontSize: 18 }}>Quick Actions</Text>
            </View>
            <View className="flex-row justify-between">
              <QuickAction icon="person_add" label="Invite" bg="#eff6ff" border="#bfdbfe" color="#3b82f6" onPress={handleInvite} />
              <QuickAction icon="sync" label={"Marking\nScheme"} bg="#ecfdf5" border="#a7f3d0" color="#10b981" onPress={() => router.push("/counsellor/marking-scheme")} />
              <QuickAction icon="assignment_turned_in" label={"Custom\nActivities"} bg="#faf5ff" border="#e9d5ff" color="#a855f7" onPress={() => router.push("/counsellor/custom-activities")} />
              <QuickAction icon="card_giftcard" label="Rewards" bg="#fefce8" border="#fef08a" color="#eab308" onPress={() => router.push("/counsellor/rewards")} />
              <QuickAction icon="settings" label={"Report\nSettings"} bg="#fdf2f8" border="#fbcfe8" color="#ec4899" onPress={() => setIsSettingsOpen(true)} />
            </View>
          </View>
        </View>
      </ScrollView>

      <ReportSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        userDetails={userDetails}
        showToast={showToast}
      />

      {/* Add Group */}
      <Modal visible={isAddGroupOpen} transparent animationType="slide" onRequestClose={() => setIsAddGroupOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
          <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(15,23,42,0.4)" }} onPress={() => setIsAddGroupOpen(false)}>
            <Pressable onPress={() => {}} className="rounded-t-[32px] bg-white px-6 pb-8 pt-6">
              <Text className="mb-6 font-sans-extrabold text-[#0f172a]" style={{ fontSize: 22 }}>Add New Group</Text>
              <Text className="mb-2 font-sans-bold uppercase" style={{ fontSize: 12, color: "#6b7280", letterSpacing: 1 }}>Group Name</Text>
              <TextInput
                value={newGroupName}
                onChangeText={setNewGroupName}
                placeholder="Enter group name"
                placeholderTextColor="#9ca3af"
                className="mb-4 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] px-5 py-4 font-sans-semibold text-[#0f172a]"
              />
              <Text className="mb-2 font-sans-bold uppercase" style={{ fontSize: 12, color: "#6b7280", letterSpacing: 1 }}>City</Text>
              <TextInput
                value={newGroupCity}
                onChangeText={setNewGroupCity}
                placeholder="Enter city"
                placeholderTextColor="#9ca3af"
                className="mb-2 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] px-5 py-4 font-sans-semibold text-[#0f172a]"
              />
              {!!addGroupError && <Text style={{ color: "#dc2626", fontSize: 13, marginBottom: 8 }}>{addGroupError}</Text>}
              <View className="mt-4 flex-row" style={{ gap: 12 }}>
                <Pressable onPress={() => { setAddGroupError(""); setIsAddGroupOpen(false); }} className="flex-1 items-center rounded-2xl bg-[#f3f4f6] py-4 active:opacity-80">
                  <Text className="font-sans-bold" style={{ color: "#4b5563" }}>Cancel</Text>
                </Pressable>
                <Pressable onPress={submitAddGroup} className="flex-1 items-center rounded-2xl bg-[#2563eb] py-4 active:opacity-90">
                  <Text className="font-sans-bold text-white">Create Group</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Group Options */}
      <Modal visible={!!selectedGroupForOptions} transparent animationType="slide" onRequestClose={() => setSelectedGroupForOptions(null)}>
        <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(15,23,42,0.4)" }} onPress={() => setSelectedGroupForOptions(null)}>
          <Pressable onPress={() => {}} className="rounded-t-[32px] bg-white px-6 pb-8 pt-6">
            <Text className="mb-6 text-center font-sans-extrabold text-[#0f172a]" style={{ fontSize: 20 }}>
              Manage "{selectedGroupForOptions?.name}"
            </Text>
            <Pressable
              onPress={() => { setEditGroup(selectedGroupForOptions); setSelectedGroupForOptions(null); }}
              className="mb-3 flex-row items-center justify-center rounded-2xl bg-[#eff6ff] py-4 active:opacity-80"
              style={{ gap: 8 }}
            >
              <Icon name="edit" size={20} color="#2563eb" />
              <Text className="font-sans-bold" style={{ color: "#2563eb" }}>Edit Group Name</Text>
            </Pressable>
            <Pressable
              onPress={() => { setDeleteGroup(selectedGroupForOptions); setSelectedGroupForOptions(null); }}
              className="flex-row items-center justify-center rounded-2xl bg-[#fef2f2] py-4 active:opacity-80"
              style={{ gap: 8 }}
            >
              <Icon name="delete" size={20} color="#dc2626" />
              <Text className="font-sans-bold" style={{ color: "#dc2626" }}>Delete Group</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit Group */}
      <Modal visible={!!editGroup} transparent animationType="slide" onRequestClose={() => setEditGroup(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
          <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(15,23,42,0.4)" }} onPress={() => setEditGroup(null)}>
            <Pressable onPress={() => {}} className="rounded-t-[32px] bg-white px-6 pb-8 pt-6">
              <Text className="mb-6 font-sans-extrabold text-[#0f172a]" style={{ fontSize: 22 }}>Edit Group</Text>
              <Text className="mb-2 font-sans-bold uppercase" style={{ fontSize: 12, color: "#6b7280", letterSpacing: 1 }}>Group Name</Text>
              <TextInput
                value={editGroup?.name || ""}
                onChangeText={(t) => setEditGroup({ ...editGroup, name: t })}
                placeholder="Enter group name"
                placeholderTextColor="#9ca3af"
                className="mb-6 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] px-5 py-4 font-sans-semibold text-[#0f172a]"
              />
              <View className="flex-row" style={{ gap: 12 }}>
                <Pressable onPress={() => setEditGroup(null)} className="flex-1 items-center rounded-2xl bg-[#f3f4f6] py-4 active:opacity-80">
                  <Text className="font-sans-bold" style={{ color: "#4b5563" }}>Cancel</Text>
                </Pressable>
                <Pressable onPress={submitEditGroup} className="flex-1 items-center rounded-2xl bg-[#2563eb] py-4 active:opacity-90">
                  <Text className="font-sans-bold text-white">Save Changes</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Group */}
      <Modal visible={!!deleteGroup} transparent animationType="fade" onRequestClose={() => setDeleteGroup(null)}>
        <Pressable className="flex-1 items-center justify-center px-4" style={{ backgroundColor: "rgba(15,23,42,0.6)" }} onPress={() => setDeleteGroup(null)}>
          <Pressable onPress={() => {}} className="w-full rounded-3xl bg-white p-6" style={{ maxWidth: 380 }}>
            <View className="mb-4 h-16 w-16 items-center justify-center self-center rounded-full bg-[#fef2f2]">
              <Icon name="warning" size={32} color="#ef4444" />
            </View>
            <Text className="mb-2 text-center font-sans-extrabold text-[#0f172a]" style={{ fontSize: 20 }}>Delete Group?</Text>
            <Text className="mb-6 text-center" style={{ fontSize: 14, color: "#6b7280", lineHeight: 21 }}>
              Are you sure you want to delete "{deleteGroup?.name}"? This will unassign all students and delete all its sub-groups. Students' accounts will not be deleted. This action cannot be undone.
            </Text>
            <Pressable onPress={submitDeleteGroup} className="mb-3 items-center rounded-2xl bg-[#ef4444] py-3.5 active:opacity-90">
              <Text className="font-sans-bold text-white">Yes, Delete Group</Text>
            </Pressable>
            <Pressable onPress={() => setDeleteGroup(null)} className="items-center rounded-2xl bg-[#f3f4f6] py-3.5 active:opacity-80">
              <Text className="font-sans-bold" style={{ color: "#374151" }}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Toast */}
      {toastState.show && (
        <View className="absolute bottom-24 left-0 right-0 items-center px-6" pointerEvents="none">
          <View
            className={`flex-row items-center gap-3 rounded-2xl border px-6 py-3 ${
              toastState.type === "error" ? "border-[#fecaca] bg-[#fef2f2]" : "border-[#bbf7d0] bg-[#f0fdf4]"
            }`}
            style={CARD_SHADOW}
          >
            <Icon
              name={toastState.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toastState.type === "error" ? "#dc2626" : "#16a34a"}
            />
            <Text numberOfLines={1} className={`text-[14px] font-bold ${toastState.type === "error" ? "text-[#b91c1c]" : "text-[#15803d]"}`}>
              {toastState.message}
            </Text>
          </View>
        </View>
      )}

      <AiDateFilterModal
        isOpen={isAiModalOpen}
        onClose={() => {
          setIsAiModalOpen(false);
          setSelectedGroupForAi(null);
        }}
        title={selectedGroupForAi ? `AI Analysis: ${selectedGroupForAi.name}` : "Overall Analytics AI Report"}
        subtitle={
          selectedGroupForAi
            ? `Select date window for group "${selectedGroupForAi.name}"`
            : "Select date window for overall counselor performance analysis"
        }
        strategy="COUNSELLOR_ANALYTICS"
        entityParams={{
          userId: userDetails?.user_id,
          counsellorName: userDetails?.name || "Counsellor",
          group: selectedGroupForAi,
          contextName: selectedGroupForAi ? `Group "${selectedGroupForAi.name}" Analysis` : "All Groups Analysis",
        }}
      />

      <StudentNotificationsPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} userDetails={userDetails} />
      <BottomNav role="counsellor" />
    </Screen>
  );
}

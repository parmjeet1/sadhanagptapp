import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  Share,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { postRequest, getRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";

// RN has no global btoa(); minimal base64 encoder to mirror the web referral link.
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64Encode(input) {
  const str = String(input);
  let output = "";
  for (let block = 0, charCode, i = 0, map = B64; str.charAt(i | 0) || ((map = "="), i % 1); output += map.charAt(63 & (block >> (8 - (i % 1) * 8)))) {
    charCode = str.charCodeAt((i += 3 / 4));
    if (charCode > 0xff) charCode = charCode & 0xff;
    block = (block << 8) | charCode;
  }
  return output;
}

const CARD_SHADOW = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export default function CounsellorAnalytics() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [isLabelsModalOpen, setIsLabelsModalOpen] = useState(false);
  const [groups, setGroups] = useState([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [isLoadingLabels, setIsLoadingLabels] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, total_page: 1, total: 0 });
  const [irregularCount, setIrregularCount] = useState(0);

  const [toastState, setToastState] = useState({ show: false, message: "", type: "success" });
  const showToast = (message, type = "success") => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToastState({ show: true, message: msg, type });
    setTimeout(() => setToastState((prev) => ({ ...prev, show: false })), 4000);
  };

  const toast = {
    success: (msg) => showToast(msg, "success"),
    error: (msg) => showToast(msg, "error"),
  };

  const [selectedGroupForLabels, setSelectedGroupForLabels] = useState("");
  const [groupLabels, setGroupLabels] = useState({});
  const [newLabelName, setNewLabelName] = useState("");
  const [isGroupPickerOpen, setIsGroupPickerOpen] = useState(false);

  const fetchLabels = useCallback(
    (centerId) => {
      if (!centerId) return;
      setIsLoadingLabels(true);
      getRequest("/lable-list", { user_id: userDetails.user_id, center_id: centerId }, (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          setGroupLabels((prev) => ({
            ...prev,
            [centerId]: res.data.map((l) => ({ id: l.label_id, name: l.label_name })),
          }));
        }
        setIsLoadingLabels(false);
      });
    },
    [userDetails.user_id]
  );

  useEffect(() => {
    if (isLabelsModalOpen && selectedGroupForLabels) {
      fetchLabels(selectedGroupForLabels);
    }
  }, [selectedGroupForLabels, isLabelsModalOpen, fetchLabels]);

  const fetchGroups = async (page = 1) => {
    try {
      setIsLoadingGroups(true);
      const payload = {
        user_id: userDetails.user_id,
        page_no: page,
      };

      getRequest("/group-list", payload, (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          const fetchedGroups = res.data.map((g) => ({
            id: g.center_id,
            name: g.name,
            members: g.total_student || 0,
            status: g.city || "Active",
            image: "/group.jpg",
            statusIcon: "⚡",
            iconColor: "bg-blue-500",
          }));

          setGroups(fetchedGroups);
          setPagination({
            page: page,
            total_page: res.total_page || 1,
            total: res.total || 0,
          });

          if (fetchedGroups.length > 0 && !selectedGroupForLabels) {
            setSelectedGroupForLabels(fetchedGroups[0].id);
          }
        }
        setIsLoadingGroups(false);
      });
    } catch (error) {
      console.error("Error fetching groups:", error);
      setIsLoadingGroups(false);
    }
  };

  useEffect(() => {
    if (userDetails?.user_id) {
      fetchGroups(1);

      // Fetch irregular mentees count
      getRequest("/irregular-mentees", { user_id: userDetails.user_id }, (response) => {
        if (response.data?.status === 1 || response.data?.code === 200) {
          const total =
            response.data.total || (Array.isArray(response.data.data) ? response.data.data.length : 0);
          setIrregularCount(total);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  const referralLink = () => {
    const encoded = base64Encode(userDetails.user_id);
    return `https://sadhanagpt.com?ref=${encoded}`;
  };

  // No expo-clipboard installed -> use RN Share as a stand-in for "copy".
  const handleCopyLink = async () => {
    const link = referralLink();
    try {
      await Share.share({ message: link });
      toast.success("Referral link ready to share!");
    } catch (e) {
      toast.error("Failed to copy link");
    }
  };

  const handleShareLink = async () => {
    const link = referralLink();
    try {
      await Share.share({
        title: "Join SadhanaGPT",
        message: `Track your spiritual progress with SadhanaGPT! Join using my referral link: ${link}`,
        url: link,
      });
    } catch (e) {
      // user dismissed / not supported — stay silent, keep it from crashing
    }
  };

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  const firstName = userDetails?.name ? userDetails.name.split(" ")[0] : "";
  const selectedGroupName =
    groups.find((g) => g.id === selectedGroupForLabels)?.name || "Select a group";

  const handleAddLabel = () => {
    if (newLabelName.trim() && selectedGroupForLabels) {
      const payload = {
        user_id: userDetails.user_id,
        lable_name: newLabelName.trim(),
        center_id: selectedGroupForLabels,
      };

      postRequest("/add-lable", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          fetchLabels(selectedGroupForLabels);
          setNewLabelName("");
          setIsLabelsModalOpen(false);
          toast.success(message);
        } else {
          toast.error(message);
        }
      });
    } else if (!selectedGroupForLabels) {
      toast.error("Please select a group first");
    }
  };

  const handleDeleteLabel = (label) => {
    if (!label.id) return;
    Alert.alert("Delete Label", `Are you sure you want to delete the label "${label.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          postRequest("/delete-lable", { user_id: userDetails.user_id, label_id: label.id }, (response) => {
            const { message, type } = processResponse(response.data);
            if (type === "success") {
              fetchLabels(selectedGroupForLabels);
              toast.success(message);
            } else {
              toast.error(message);
            }
          });
        },
      },
    ]);
  };

  return (
    <Screen edges={["top"]}>
      {/* Top App Bar */}
      <View className="flex-row items-center justify-between border-b border-hairline bg-surface px-6 py-4">
        <View className="flex-col">
          <Text className="font-headline-md text-headline-md-mobile text-tertiary">
            Hare Krishna, {firstName}
          </Text>
          <Text className="font-label-sm text-label-sm text-on-surface-variant">{todayLabel}</Text>
        </View>
        <View className="flex-row gap-3">
          <Pressable
            onPress={() => router.push("/counsellor/notifications")}
            className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
          >
            <Icon name="notifications" size={22} color={COLORS.onSurfaceVariant} />
            <View
              className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface"
              style={{ backgroundColor: COLORS.error }}
            />
          </Pressable>
          <Pressable
            onPress={() => router.push("/counsellor/report-settings")}
            className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
          >
            <Icon name="settings" size={22} color={COLORS.onSurfaceVariant} />
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 112 }}>
        <View className="mt-6 gap-8 px-6">
          {/* Hero CTA Card - View Mentees */}
          <Pressable onPress={() => router.push("/counsellor/mentees")} className="active:opacity-90">
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 16, padding: 24, ...CARD_SHADOW }}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-5">
                  <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: "rgba(255,255,255,0.2)" }}>
                    <Icon name="group" size={30} color="#fff" />
                  </View>
                  <View>
                    <Text className="font-headline-md text-headline-md-mobile" style={{ color: "#fff" }}>
                      View Mentees
                    </Text>
                    <Text className="font-label-sm text-label-sm" style={{ color: "rgba(255,255,255,0.9)" }}>
                      Monitor spiritual progress & reports
                    </Text>
                  </View>
                </View>
                <Icon name="chevron_right" size={28} color="#fff" />
              </View>
            </LinearGradient>
          </Pressable>

          {/* Quick Actions Grid - Rewards & Manage Labels */}
          <View className="flex-row gap-4">
            <Pressable
              onPress={() => router.push("/counsellor/rewards")}
              className="flex-1 items-center justify-center gap-3 rounded-2xl border border-hairline bg-surface-container-lowest p-5 active:opacity-90"
              style={CARD_SHADOW}
            >
              <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-fixed">
                <Icon name="emoji_events" size={28} color={COLORS.primary} />
              </View>
              <Text className="font-label-md text-label-md text-on-surface">Rewards</Text>
            </Pressable>

            <Pressable
              onPress={() => setIsLabelsModalOpen(true)}
              className="flex-1 items-center justify-center gap-3 rounded-2xl border border-hairline bg-surface-container-lowest p-5 active:opacity-90"
              style={CARD_SHADOW}
            >
              <View className="h-12 w-12 items-center justify-center rounded-full bg-secondary-fixed">
                <Icon name="label" size={28} color={COLORS.primary} />
              </View>
              <Text className="font-label-md text-label-md text-on-surface">Manage Labels</Text>
            </Pressable>
          </View>

          {/* Alert Card - Irregular Mentees - ONLY SHOW IF COUNT > 0 */}
          {irregularCount > 0 && (
            <Pressable
              onPress={() => router.push("/counsellor/irregular-mentees")}
              className="flex-row items-start gap-4 rounded-2xl border border-hairline bg-error-container p-4 active:opacity-90"
              style={{ ...CARD_SHADOW, borderLeftWidth: 4, borderLeftColor: COLORS.error }}
            >
              <View className="mt-0.5">
                <Icon name="error" size={24} color={COLORS.error} />
              </View>
              <View className="flex-1">
                <Text className="text-label-md font-sans-bold uppercase text-on-error-container">
                  Mentee Alerts
                </Text>
                <Text className="font-body-md text-body-md mt-1 text-on-error-container">
                  <Text className="font-sans-bold" style={{ color: COLORS.error }}>
                    {irregularCount} mentees
                  </Text>{" "}
                  need attention today.
                </Text>
              </View>
              <View className="flex-row items-center gap-2 self-center">
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.error }} />
                <View className="rounded-full px-4 py-1" style={{ backgroundColor: COLORS.error }}>
                  <Text className="text-label-sm font-sans-bold" style={{ color: "#fff" }}>
                    Review
                  </Text>
                </View>
              </View>
            </Pressable>
          )}

          {/* Sub Counsellors Card */}
          <Pressable
            onPress={() => router.push("/counsellor/sub-counsellors")}
            className="flex-row items-center justify-between rounded-2xl border border-hairline bg-surface-container-lowest p-5 active:opacity-90"
            style={CARD_SHADOW}
          >
            <View className="flex-row items-center gap-4">
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-surface-container-high">
                <Icon name="groups_2" size={24} color={COLORS.secondary} />
              </View>
              <View>
                <Text className="font-label-md text-label-md text-on-surface">Sub Counsellors</Text>
                <Text className="font-label-sm text-label-sm text-on-surface-variant">
                  Manage team & assignments
                </Text>
              </View>
            </View>
            <Icon name="chevron_right" size={24} color={COLORS.outlineVariant} />
          </Pressable>

          {/* Referral Card - Invite Students */}
          <View className="rounded-2xl bg-tertiary p-5" style={CARD_SHADOW}>
            <View className="mb-4 flex-row items-center gap-4">
              <View className="h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: "rgba(255,255,255,0.2)" }}>
                <Icon name="share" size={24} color="#fff" />
              </View>
              <View>
                <Text className="font-headline-md text-headline-md-mobile" style={{ color: "#fff" }}>
                  Invite Students
                </Text>
                <Text className="font-label-sm text-label-sm" style={{ color: "rgba(255,255,255,0.9)" }}>
                  Share your referral link
                </Text>
              </View>
            </View>
            <View className="flex-row gap-3">
              <Pressable
                onPress={handleCopyLink}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-xl py-3 active:opacity-90"
                style={{ backgroundColor: "rgba(255,255,255,0.2)" }}
              >
                <Icon name="link" size={18} color="#fff" />
                <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>
                  Copy Link
                </Text>
              </Pressable>
              <Pressable
                onPress={handleShareLink}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-white py-3 active:opacity-90"
              >
                <Icon name="ios_share" size={18} color={COLORS.tertiary} />
                <Text className="font-label-md text-label-md text-tertiary">Share</Text>
              </Pressable>
            </View>
          </View>

          {/* My Groups Section */}
          <View className="gap-4">
            <View className="flex-row items-end justify-between">
              <Text className="font-headline-md text-headline-md-mobile text-on-surface">My Groups</Text>
              <Pressable
                onPress={() => router.push("/counsellor/add-group")}
                className="flex-row items-center gap-1 active:opacity-80"
              >
                <Icon name="add_circle" size={18} color={COLORS.primary} />
                <Text className="font-label-md text-label-md text-primary">Create New</Text>
              </Pressable>
            </View>

            <View className="gap-3">
              {isLoadingGroups ? (
                <View className="items-center justify-center gap-3 pt-10">
                  <ActivityIndicator size="small" color={COLORS.primary} />
                  <Text className="font-label-md text-on-surface-variant">Loading groups...</Text>
                </View>
              ) : groups.length > 0 ? (
                groups.map((group) => (
                  <Pressable
                    key={group.id}
                    onPress={() =>
                      router.push({
                        pathname: "/counsellor/group-mentees",
                        params: { groupName: group.name, centerId: String(group.id) },
                      })
                    }
                    className="flex-row items-center justify-between rounded-2xl border border-hairline bg-surface-container-lowest p-4 active:opacity-90"
                    style={CARD_SHADOW}
                  >
                    <View className="min-w-0 flex-1 flex-row items-center gap-4">
                      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-surface-container-high">
                        <Icon name="groups" size={24} color={COLORS.secondary} />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={1} className="font-label-md text-label-md text-on-surface">
                          {group.name}
                        </Text>
                        <Text className="font-label-sm text-label-sm mt-0.5 text-on-surface-variant">
                          {group.members} Members • {group.status}
                        </Text>
                      </View>
                    </View>
                    <Icon name="chevron_right" size={24} color={COLORS.outlineVariant} />
                  </Pressable>
                ))
              ) : (
                <View className="items-center pt-6">
                  <Text className="font-label-md text-lg text-on-surface">No groups found</Text>
                  <Text className="font-label-sm text-sm text-on-surface-variant">
                    Create your first group to get started
                  </Text>
                </View>
              )}

              {/* Add a spiritual cohort */}
              {!isLoadingGroups && (
                <Pressable
                  onPress={() => router.push("/counsellor/add-group")}
                  className="w-full items-center justify-center rounded-2xl border-2 border-dashed border-hairline p-6 active:opacity-80"
                >
                  <Icon name="add" size={28} color={COLORS.outlineVariant} />
                  <Text className="font-label-md text-label-md mt-1 text-outline-variant">
                    Add a spiritual cohort
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Mentee Labels Modal */}
      <Modal visible={isLabelsModalOpen} transparent animationType="slide" onRequestClose={() => setIsLabelsModalOpen(false)}>
        <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setIsLabelsModalOpen(false)}>
          <Pressable onPress={(e) => e.stopPropagation?.()} className="rounded-t-[40px] bg-surface-container-lowest p-8">
            <View className="mb-8 flex-row items-center justify-between">
              <Text className="font-headline-md text-headline-md-mobile text-on-surface">Mentee Labels</Text>
              <Pressable
                onPress={() => setIsLabelsModalOpen(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
              >
                <Icon name="close" size={22} color={COLORS.onSurfaceVariant} />
              </Pressable>
            </View>

            <View className="gap-6">
              {/* Select Group (native has no <select> -> Pressable + picker modal) */}
              <View>
                <Text className="mb-3 text-label-sm font-sans-bold uppercase text-on-surface-variant">
                  Select Group
                </Text>
                <Pressable
                  onPress={() => setIsGroupPickerOpen(true)}
                  className="flex-row items-center justify-between rounded-2xl bg-surface-container-low px-5 py-4 active:opacity-90"
                >
                  <Text className="text-base font-sans-bold text-on-surface">{selectedGroupName}</Text>
                  <Icon name="expand_more" size={22} color={COLORS.onSurfaceVariant} />
                </Pressable>
              </View>

              <View>
                <Text className="mb-3 text-label-sm font-sans-bold uppercase text-on-surface-variant">
                  Available Labels
                </Text>
                {isLoadingLabels ? (
                  <View className="flex-row items-center gap-2 py-4">
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text className="text-sm text-on-surface-variant">Updating labels...</Text>
                  </View>
                ) : (
                  <View className="mb-6 flex-row flex-wrap gap-2">
                    {(groupLabels[selectedGroupForLabels] || []).map((label, idx) => (
                      <View
                        key={label.id || idx}
                        className="flex-row items-center gap-2 rounded-full bg-primary-fixed px-4 py-2"
                      >
                        <Text className="text-sm font-sans-bold text-on-primary-container">{label.name}</Text>
                        <Pressable onPress={() => handleDeleteLabel(label)} className="active:opacity-70">
                          <Icon name="close" size={16} color={COLORS.onPrimaryContainer} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                <View className="flex-row gap-2">
                  <TextInput
                    placeholder="Add custom label..."
                    placeholderTextColor={COLORS.outline}
                    value={newLabelName}
                    onChangeText={setNewLabelName}
                    className="flex-1 rounded-2xl bg-surface-container-low px-5 py-4 text-base font-sans-bold text-on-surface"
                  />
                  <Pressable
                    onPress={handleAddLabel}
                    className="h-14 w-14 items-center justify-center rounded-2xl bg-primary active:opacity-90"
                  >
                    <Icon name="add" size={24} color="#fff" />
                  </Pressable>
                </View>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Group Picker (backs the "Select Group" field) */}
      <Modal visible={isGroupPickerOpen} transparent animationType="fade" onRequestClose={() => setIsGroupPickerOpen(false)}>
        <Pressable className="flex-1 justify-center px-8" style={{ backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setIsGroupPickerOpen(false)}>
          <View className="rounded-2xl bg-surface-container-lowest p-4">
            <Text className="mb-2 px-2 font-label-md text-label-md text-on-surface">Select Group</Text>
            {groups.map((g) => (
              <Pressable
                key={g.id}
                onPress={() => {
                  setSelectedGroupForLabels(g.id);
                  setIsGroupPickerOpen(false);
                }}
                className="rounded-xl px-4 py-3 active:opacity-80"
              >
                <Text
                  className="text-base font-sans-bold"
                  style={{ color: g.id === selectedGroupForLabels ? COLORS.primary : COLORS.onSurface }}
                >
                  {g.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Toast Notification */}
      {toastState.show && (
        <View className="absolute bottom-24 left-0 right-0 items-center px-6">
          <View
            className={`flex-row items-center gap-3 rounded-2xl border border-hairline px-6 py-3 ${
              toastState.type === "error" ? "bg-error-container" : "bg-surface-container-lowest"
            }`}
            style={CARD_SHADOW}
          >
            <Icon
              name={toastState.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toastState.type === "error" ? COLORS.error : COLORS.primary}
            />
            <Text
              numberOfLines={1}
              className={`text-sm font-sans-bold ${
                toastState.type === "error" ? "text-on-error-container" : "text-on-surface"
              }`}
            >
              {toastState.message}
            </Text>
          </View>
        </View>
      )}

      <BottomNav role="counsellor" />
    </Screen>
  );
}

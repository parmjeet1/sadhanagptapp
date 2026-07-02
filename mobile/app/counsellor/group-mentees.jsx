import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Image,
  FlatList,
  Modal,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const SELECTION_LIMIT = 50;

const CARD_SHADOW = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export default function GroupMenteesList() {
  const router = useRouter();
  const { userDetails } = useUser();

  // Group info arrives via router params (hub passes groupName/centerId).
  const params = useLocalSearchParams();
  const centerId = params.centerId || "";
  const groupName = params.groupName || "Group";

  const [students, setStudents] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("All");
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);

  const [editingStudent, setEditingStudent] = useState(null);
  const [editLabel, setEditLabel] = useState("");

  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkLabel, setBulkLabel] = useState("");

  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isAiAnalysisModalOpen, setIsAiAnalysisModalOpen] = useState(false);
  const [aiDateFrom, setAiDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split("T")[0];
  });
  const [aiDateTo, setAiDateTo] = useState(new Date().toISOString().split("T")[0]);

  // Guards multi-fire of onEndReached before state settles.
  const isFetchingMore = useRef(false);

  const fetchLabels = useCallback(() => {
    if (!centerId) return;
    getRequest(
      "/lable-list",
      { user_id: userDetails.user_id, center_id: centerId },
      (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          setLabels(res.data.map((l) => ({ id: l.label_id, name: l.label_name })));
        }
      }
    );
  }, [userDetails.user_id, centerId]);

  const fetchStudents = useCallback(
    (pageNum = 1, shouldAppend = false) => {
      if (!centerId) return;
      setIsLoading(true);
      const payload = {
        user_id: userDetails.user_id,
        page_no: pageNum,
        center_id: centerId,
        label_id:
          selectedLabel === "All" || selectedLabel === "un-categorized"
            ? ""
            : selectedLabel,
        search_text: searchQuery,
        ...(selectedLabel === "un-categorized" && { categroy: "un-categorized" }),
      };

      getRequest("/student-list", payload, (response) => {
        const res = response.data;
        if (res && res.code === 200) {
          const rawData = Array.isArray(res.data)
            ? res.data
            : res.data && Array.isArray(res.data.data)
            ? res.data.data
            : [];
          const mappedStudents = rawData.map((s) => ({
            id: s.user_id,
            name: s.name,
            group: s.center_name || "N/A",
            label: s.label_name || "N/A",
            center_id: s.center_id,
            label_id: s.label_id,
            notificationStatus: s.notification_status,
            avatar:
              s.image ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                s.name
              )}&background=random`,
            activities: s.activities || [],
          }));
          setStudents((prev) =>
            shouldAppend ? [...prev, ...mappedStudents] : mappedStudents
          );
          setTotalPages(res.total_page || 1);
        }
        setIsLoading(false);
        isFetchingMore.current = false;
      });
    },
    [userDetails.user_id, centerId, selectedLabel, searchQuery]
  );

  useEffect(() => {
    fetchLabels();
  }, [fetchLabels]);

  useEffect(() => {
    fetchStudents(1, false);
    setPage(1);
  }, [fetchStudents]);

  // Infinite scroll: FlatList onEndReached replaces the web IntersectionObserver.
  const handleEndReached = () => {
    if (isFetchingMore.current || isLoading) return;
    if (page < totalPages) {
      const nextPage = page + 1;
      isFetchingMore.current = true;
      setPage(nextPage);
      fetchStudents(nextPage, true);
    }
  };

  const showError = (msg) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(""), 3000);
  };
  const showSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3000);
  };

  const toggleStudent = (id) => {
    setSelectedStudents((prev) => {
      if (prev.includes(id)) return prev.filter((sid) => sid !== id);
      if (prev.length >= SELECTION_LIMIT) {
        showError(`Max ${SELECTION_LIMIT} students.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleAiAnalysis = () => {
    if (selectedStudents.length === 0) return;
    const payload = {
      user_id: userDetails.user_id,
      student_ids: JSON.stringify(selectedStudents),
      date_from: aiDateFrom,
      date_to: aiDateTo,
    };
    postRequest("/bulk-ai-report", payload, (response) => {
      if (response.data?.status === 1) {
        setIsAiAnalysisModalOpen(false);
        router.push({
          pathname: "/counsellor/ai-chat",
          params: {
            reports: JSON.stringify(response.data.data),
            fromReport: "true",
          },
        });
      } else {
        showError("AI Analysis failed");
      }
    });
  };

  const handleBulkAssign = () => {
    if (!bulkLabel) return showError("Select a label");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: selectedStudents,
      center_id: centerId,
      label_id: bulkLabel,
    };
    postRequest("/assign-student-center-label", payload, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess(data.message || "Students assigned successfully");
        setIsBulkAssignOpen(false);
        setSelectedStudents([]);
        fetchStudents(1, false);
      } else {
        showError(data?.message || "Failed to assign students");
      }
    });
  };

  const handleToggleNotifications = (enable) => {
    const payload = {
      user_id: userDetails.user_id,
      student_ids: selectedStudents,
      status: enable ? 1 : 0,
    };

    postRequest("/toggle-mentee-notification", payload, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess(
          data.message || `Notifications ${enable ? "enabled" : "disabled"} successfully`
        );

        // Update local state for instant feedback
        setStudents((prev) =>
          prev.map((student) =>
            selectedStudents.includes(student.id)
              ? { ...student, notificationStatus: enable ? 1 : 0 }
              : student
          )
        );

        setIsNotificationModalOpen(false);
        setSelectedStudents([]);
      } else {
        showError(data?.message || "Failed to update notification settings");
      }
    });
  };

  const handleSingleAssign = () => {
    if (!editLabel) return showError("Select a label");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: [editingStudent.id],
      center_id: centerId,
      label_id: editLabel,
    };
    postRequest("/assign-student-center-label", payload, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess(data.message || "Student updated successfully");
        setEditingStudent(null);
        fetchStudents(1, false);
      } else {
        showError(data?.message || "Failed to update student");
      }
    });
  };

  const selectedForAnalysis = students.filter((s) =>
    selectedStudents.includes(s.id)
  );

  const renderStudent = ({ item: student }) => {
    const isSelected = selectedStudents.includes(student.id);
    return (
      <Pressable
        onPress={() => toggleStudent(student.id)}
        className={`mx-6 flex-row items-center justify-between rounded-2xl border bg-surface-container-lowest p-4 active:opacity-90 ${
          isSelected ? "border-primary-container bg-primary-fixed/20" : "border-hairline"
        }`}
        style={CARD_SHADOW}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-4">
          <View
            className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2"
            style={{ borderColor: COLORS.secondaryFixed }}
          >
            <Image source={{ uri: student.avatar }} className="h-full w-full" />
          </View>
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Text numberOfLines={1} className="flex-shrink font-sans-bold text-[16px] text-on-surface">
                {student.name}
              </Text>
              {student.notificationStatus === 1 && (
                <Icon name="notifications_active" size={18} color={COLORS.primary} />
              )}
            </View>
            <Text numberOfLines={1} className="text-[12px] font-medium text-outline">
              {student.label}
            </Text>
          </View>
        </View>
        <View className="shrink-0 flex-row items-center gap-3">
          <Pressable
            hitSlop={8}
            onPress={() =>
              router.push({
                pathname: `/counsellor/mentee/${student.id}`,
                params: { student: JSON.stringify(student) },
              })
            }
            className="active:opacity-70"
          >
            <Icon name="visibility" size={22} color={COLORS.outline} />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => {
              setEditingStudent(student);
              setEditLabel(student.label_id);
            }}
            className="active:opacity-70"
          >
            <Icon name="edit" size={22} color={COLORS.outline} />
          </Pressable>
          <View
            className={`h-6 w-6 items-center justify-center rounded-md border-2 ${
              isSelected ? "bg-primary border-primary" : "border-outline-variant"
            }`}
          >
            {isSelected && <Icon name="check" size={16} color="#fff" />}
          </View>
        </View>
      </Pressable>
    );
  };

  const labelPickerModal = (visible, onClose, value, onSelect, title, subtitle, confirmLabel, onConfirm) => (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        className="flex-1 justify-end"
        style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
        onPress={onClose}
      >
        <Pressable
          onPress={(e) => e.stopPropagation?.()}
          className="rounded-t-[32px] border-t border-hairline bg-surface-container-lowest p-8"
        >
          <Text className="mb-2 font-serif-header text-2xl font-medium text-tertiary">
            {title}
          </Text>
          <Text className="mb-8 font-sans-bold text-outline">{subtitle}</Text>
          <View className="gap-6">
            <ScrollView style={{ maxHeight: 260 }} className="rounded-2xl bg-surface-container-low">
              <Pressable
                onPress={() => onSelect("")}
                className="border-b border-hairline px-5 py-4 active:opacity-80"
              >
                <Text
                  className="text-base font-sans-bold"
                  style={{ color: value === "" ? COLORS.primary : COLORS.outline }}
                >
                  {value === "" ? "Select Label" : "Select Label"}
                </Text>
              </Pressable>
              {labels.map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => onSelect(l.id)}
                  className="border-b border-hairline px-5 py-4 active:opacity-80"
                >
                  <Text
                    className="text-base font-sans-bold"
                    style={{ color: value === l.id ? COLORS.primary : COLORS.onSurface }}
                  >
                    {l.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={onConfirm} className="active:opacity-90">
              <LinearGradient
                colors={SAFFRON_GRADIENT}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 16, paddingVertical: 18, alignItems: "center" }}
              >
                <Text className="font-sans-bold text-[16px]" style={{ color: "#fff" }}>
                  {confirmLabel}
                </Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={onClose} className="py-4 active:opacity-70">
              <Text className="text-center font-sans-bold text-outline">Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  return (
    <Screen edges={["top"]}>
      {/* Header */}
      <View className="z-20 flex-row items-center justify-between gap-4 border-b border-hairline bg-surface px-6 pb-3 pt-3">
        <Pressable
          onPress={() => router.back()}
          className="min-w-0 flex-1 flex-row items-center gap-2 active:opacity-80"
          hitSlop={8}
        >
          <Icon name="arrow_back" size={24} color={COLORS.primary} />
          <Text numberOfLines={1} className="flex-1 font-serif-header text-[22px] font-medium text-tertiary">
            {groupName} Mentees
          </Text>
        </Pressable>
        {selectedStudents.length > 0 && (
          <Pressable onPress={() => setSelectedStudents([])} className="shrink-0 active:opacity-80">
            <Text className="font-sans-bold text-[14px] tracking-wide text-primary">Clear</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={students}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderStudent}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: selectedStudents.length > 0 ? 320 : 112 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListHeaderComponent={
          <View>
            {/* Info banner */}
            <View className="mx-6 mt-4 rounded-2xl bg-secondary-container p-4">
              <Text className="text-center text-[14px] font-medium text-on-secondary-container">
                To add a new member, please go to the{" "}
                <Text className="font-sans-bold">View Mentees</Text> option in the Analytics bar.
              </Text>
            </View>

            {/* Search pill */}
            <View className="px-6 pt-6">
              <View className="flex-row items-center rounded-full border border-hairline bg-surface-container-low py-3.5 pl-4 pr-6">
                <Icon name="search" size={20} color={COLORS.outline} />
                <TextInput
                  placeholder="Search mentees..."
                  placeholderTextColor={COLORS.outlineVariant}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  className="ml-3 flex-1 text-[15px] text-on-surface"
                />
              </View>
            </View>

            {/* Label filter pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="pt-4 pb-4"
              contentContainerStyle={{ paddingHorizontal: 24, gap: 8 }}
            >
              <Pressable
                onPress={() => setSelectedLabel("All")}
                className={`rounded-full px-4 py-2 ${
                  selectedLabel === "All"
                    ? "bg-primary-container"
                    : "border border-hairline bg-surface-container-lowest"
                }`}
              >
                <Text
                  className="font-sans-bold text-[13px] tracking-wide"
                  style={{ color: selectedLabel === "All" ? "#fff" : COLORS.onSurfaceVariant }}
                >
                  All Labels
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSelectedLabel("un-categorized")}
                className={`rounded-full px-4 py-2 ${
                  selectedLabel === "un-categorized"
                    ? "bg-secondary-container"
                    : "border border-hairline bg-surface-container-lowest"
                }`}
              >
                <Text
                  className="font-sans-bold text-[13px] tracking-wide"
                  style={{
                    color:
                      selectedLabel === "un-categorized"
                        ? COLORS.onTertiaryContainer
                        : COLORS.onSurfaceVariant,
                  }}
                >
                  Uncategorised
                </Text>
              </Pressable>

              {labels.map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => setSelectedLabel(l.id)}
                  className={`rounded-full px-4 py-2 ${
                    selectedLabel === l.id
                      ? "bg-primary-container"
                      : "border border-hairline bg-surface-container-lowest"
                  }`}
                >
                  <Text
                    className="font-sans-bold text-[13px] tracking-wide"
                    style={{ color: selectedLabel === l.id ? "#fff" : COLORS.onSurfaceVariant }}
                  >
                    {l.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        }
        ListFooterComponent={
          isLoading ? (
            <View className="items-center py-6">
              <ActivityIndicator size="small" color={COLORS.primary} />
            </View>
          ) : null
        }
        ListEmptyComponent={
          !isLoading ? (
            <View className="items-center py-12">
              <Text className="font-label-md text-on-surface-variant">No mentees found</Text>
            </View>
          ) : null
        }
      />

      {/* Bottom Action Bar (saffron) */}
      {selectedStudents.length > 0 && (
        <View className="absolute bottom-[84px] left-0 right-0 z-40 px-4">
          <LinearGradient
            colors={SAFFRON_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 32, ...CARD_SHADOW, shadowOpacity: 0.3 }}
          >
            <View className="px-5 pb-5 pt-5">
              <View className="mb-4 flex-row items-center justify-between px-2">
                <Text className="font-sans-bold text-[15px]" style={{ color: "#fff" }}>
                  Selected: {selectedStudents.length} Students
                </Text>
                <Pressable
                  onPress={() => setSelectedStudents([])}
                  className="h-8 w-8 items-center justify-center rounded-full active:opacity-80"
                  style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
                >
                  <Icon name="close" size={20} color="#fff" />
                </Pressable>
              </View>
              <View className="mb-3 flex-row gap-3">
                <Pressable
                  onPress={() => setIsAiAnalysisModalOpen(true)}
                  className="flex-[2] flex-row items-center justify-center gap-2 rounded-2xl bg-white py-3.5 active:opacity-90"
                  style={CARD_SHADOW}
                >
                  <Icon name="psychology" size={20} color={COLORS.primary} />
                  <Text className="font-sans-bold text-[15px] text-primary">AI Analysis</Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsNotificationModalOpen(true)}
                  className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5 active:opacity-90"
                  style={{ backgroundColor: "rgba(255,255,255,0.2)" }}
                >
                  <Icon name="notifications" size={20} color="#fff" />
                  <Text className="font-sans-bold text-[14px]" style={{ color: "#fff" }}>
                    Alerts
                  </Text>
                </Pressable>
              </View>
              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => setIsBulkAssignOpen(true)}
                  className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5 active:opacity-90"
                  style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
                >
                  <Icon name="assignment_ind" size={20} color="#fff" />
                  <Text className="font-sans-bold text-[14px]" style={{ color: "#fff" }}>
                    Change Label
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsDownloadModalOpen(true)}
                  className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5 active:opacity-90"
                  style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
                >
                  <Icon name="ios_share" size={20} color="#fff" />
                  <Text className="font-sans-bold text-[14px]" style={{ color: "#fff" }}>
                    Export
                  </Text>
                </Pressable>
              </View>
            </View>
          </LinearGradient>
        </View>
      )}

      {/* Notification Settings Modal */}
      <Modal
        visible={isNotificationModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsNotificationModalOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onPress={() => setIsNotificationModalOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation?.()}
            className="rounded-t-[32px] border-t border-hairline bg-surface-container-lowest p-8"
          >
            <View className="mb-6 h-16 w-16 items-center justify-center rounded-3xl bg-secondary-container">
              <Icon name="notifications" size={32} color={COLORS.primary} />
            </View>
            <Text className="mb-2 font-serif-header text-2xl font-medium text-tertiary">
              Performance Alerts
            </Text>
            <Text className="mb-8 text-[15px] font-sans-bold leading-relaxed text-outline">
              Receive push notifications when these {selectedStudents.length} students miss their
              sadhana or fall below their target average.
            </Text>
            <View className="gap-4">
              <Pressable onPress={() => handleToggleNotifications(true)} className="active:opacity-90">
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    borderRadius: 16,
                    paddingVertical: 20,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                  }}
                >
                  <Icon name="check" size={22} color="#fff" />
                  <Text className="font-sans-bold text-[16px]" style={{ color: "#fff" }}>
                    Enable Notifications
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                onPress={() => handleToggleNotifications(false)}
                className="items-center rounded-2xl bg-surface-container py-5 active:opacity-90"
              >
                <Text className="font-sans-bold text-[16px] text-on-surface">
                  Disable Notifications
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setIsNotificationModalOpen(false)}
                className="items-center py-4 active:opacity-70"
              >
                <Text className="font-sans-bold text-outline">Maybe Later</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* AI Analysis Date-Range Modal */}
      <Modal
        visible={isAiAnalysisModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAiAnalysisModalOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onPress={() => setIsAiAnalysisModalOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation?.()}
            className="rounded-t-[32px] border-t border-hairline bg-surface-container-lowest p-8"
          >
            <Text className="mb-2 font-serif-header text-2xl font-medium text-tertiary">
              AI Analysis Setup
            </Text>
            <Text className="mb-6 font-sans-bold text-outline">
              Analyzing {selectedStudents.length} students
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-6 pb-2"
              contentContainerStyle={{ gap: 8 }}
            >
              {selectedForAnalysis.map((s) => (
                <View key={s.id} className="min-w-[60px] items-center">
                  <Image
                    source={{ uri: s.avatar }}
                    className="h-10 w-10 rounded-full border-2"
                    style={{ borderColor: COLORS.secondaryFixed }}
                  />
                  <Text
                    numberOfLines={1}
                    className="mt-1 w-full text-center text-[10px] font-sans-bold text-outline"
                  >
                    {s.name.split(" ")[0]}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View className="gap-6">
              <View>
                <Text className="mb-2 text-[10px] font-sans-bold uppercase tracking-widest text-outline">
                  Date From
                </Text>
                <TextInput
                  value={aiDateFrom}
                  onChangeText={setAiDateFrom}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  className="rounded-2xl border border-hairline bg-surface-container-low p-4 font-sans-bold text-on-surface"
                />
              </View>
              <View>
                <Text className="mb-2 text-[10px] font-sans-bold uppercase tracking-widest text-outline">
                  Date To
                </Text>
                <TextInput
                  value={aiDateTo}
                  onChangeText={setAiDateTo}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  className="rounded-2xl border border-hairline bg-surface-container-low p-4 font-sans-bold text-on-surface"
                />
              </View>
              <Pressable onPress={handleAiAnalysis} className="active:opacity-90">
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 16, paddingVertical: 20, alignItems: "center" }}
                >
                  <Text className="font-sans-bold text-[16px]" style={{ color: "#fff" }}>
                    Generate AI Insights
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                onPress={() => setIsAiAnalysisModalOpen(false)}
                className="items-center py-4 active:opacity-70"
              >
                <Text className="font-sans-bold text-outline">Close</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Bulk Assign (Change Label) Modal */}
      {labelPickerModal(
        isBulkAssignOpen,
        () => setIsBulkAssignOpen(false),
        bulkLabel,
        setBulkLabel,
        "Move Students",
        `Update labels for ${selectedStudents.length} students`,
        "Confirm Move",
        handleBulkAssign
      )}

      {/* Single Student Label Reassignment Modal */}
      {labelPickerModal(
        !!editingStudent,
        () => setEditingStudent(null),
        editLabel,
        setEditLabel,
        editingStudent?.name || "",
        "Change Label within Group",
        "Update Label",
        handleSingleAssign
      )}

      {/* Export Modal */}
      <Modal
        visible={isDownloadModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsDownloadModalOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.4)" }}
          onPress={() => setIsDownloadModalOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation?.()}
            className="rounded-t-[32px] border-t border-hairline bg-surface-container-lowest p-8"
          >
            <Text className="mb-8 font-serif-header text-2xl font-medium text-tertiary">
              Export Students
            </Text>
            <View className="gap-3">
              {["Excel (.xls)", "CSV (.csv)", "Print PDF"].map((f) => (
                <Pressable
                  key={f}
                  className="flex-row items-center justify-between rounded-2xl border border-hairline bg-surface-container-low p-5 active:opacity-90"
                >
                  <Text className="font-sans-bold text-on-surface">{f}</Text>
                  <Icon name="description" size={22} color={COLORS.outline} />
                </Pressable>
              ))}
              <Pressable
                onPress={() => setIsDownloadModalOpen(false)}
                className="items-center py-6 active:opacity-70"
              >
                <Text className="font-sans-bold text-outline">Close</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Error / Success banners */}
      {!!errorMessage && (
        <View className="absolute left-0 right-0 top-4 z-[100] items-center px-6">
          <View className="rounded-2xl border border-hairline bg-error-container px-6 py-3" style={CARD_SHADOW}>
            <Text className="font-sans-bold text-sm text-on-error-container">{errorMessage}</Text>
          </View>
        </View>
      )}
      {!!successMessage && (
        <View className="absolute left-0 right-0 top-4 z-[100] items-center px-6">
          <View className="rounded-2xl border border-hairline bg-secondary-container px-6 py-3" style={CARD_SHADOW}>
            <Text className="font-sans-bold text-sm text-on-secondary-container">{successMessage}</Text>
          </View>
        </View>
      )}

      <BottomNav role="counsellor" />
    </Screen>
  );
}

import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Image,
  FlatList,
  Modal,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const SELECTION_LIMIT = 50;

// yyyy-mm-dd for a Date (mirrors web toISOString().split('T')[0]).
const toISODate = (d) => d.toISOString().split("T")[0];

export default function MenteesList() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [students, setStudents] = useState([]);
  const [centers, setCenters] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("Uncategorized");
  const [selectedLabel, setSelectedLabel] = useState("All");
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);

  const [editingStudent, setEditingStudent] = useState(null);
  const [editGroup, setEditGroup] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [editLabelsList, setEditLabelsList] = useState([]);

  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkGroup, setBulkGroup] = useState("");
  const [bulkLabel, setBulkLabel] = useState("");
  const [bulkLabelsList, setBulkLabelsList] = useState([]);

  const [isAiAnalysisModalOpen, setIsAiAnalysisModalOpen] = useState(false);
  const [aiDateFrom, setAiDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return toISODate(d);
  });
  const [aiDateTo, setAiDateTo] = useState(toISODate(new Date()));

  // In-modal picker for group/label selection (RN has no native <select>).
  const [picker, setPicker] = useState(null); // { title, options, onSelect }

  const fetchCenters = useCallback(() => {
    getRequest(
      "/group-list",
      { user_id: userDetails.user_id, page_no: 1 },
      (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          setCenters(res.data);
        }
      }
    );
  }, [userDetails.user_id]);

  const fetchLabels = useCallback(
    (centerId, setList, currentVal, setter) => {
      if (!centerId || centerId === "All") {
        if (setList) setList([]);
        return;
      }
      getRequest(
        "/lable-list",
        { user_id: userDetails.user_id, center_id: centerId },
        (response) => {
          const res = response.data;
          if (res && res.code === 200 && Array.isArray(res.data)) {
            const list = res.data.map((l) => ({
              id: l.label_id,
              name: l.label_name,
            }));
            if (setList) setList(list);
            if (setter && list.length > 0 && !list.find((l) => l.id === currentVal)) {
              // setter(list[0].id);
            }
          }
        }
      );
    },
    [userDetails.user_id]
  );

  const fetchStudents = useCallback(
    (pageNum = 1, shouldAppend = false) => {
      setIsLoading(true);
      const payload = {
        user_id: userDetails.user_id,
        categroy:
          selectedGroup === "Uncategorized"
            ? "un-categorized"
            : selectedGroup === "All"
            ? "all"
            : "",
        page_no: pageNum,
        center_id:
          selectedGroup === "All" || selectedGroup === "Uncategorized"
            ? ""
            : selectedGroup,
        label_id: selectedLabel === "All" ? "" : selectedLabel,
        search_text: searchQuery,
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
      });
    },
    [userDetails.user_id, selectedGroup, selectedLabel, searchQuery]
  );

  useEffect(() => {
    fetchCenters();
  }, [fetchCenters]);

  useEffect(() => {
    fetchLabels(selectedGroup, setLabels);
    setSelectedLabel("All");
  }, [selectedGroup, fetchLabels]);

  useEffect(() => {
    fetchStudents(1, false);
    setPage(1);
  }, [fetchStudents]);

  useEffect(() => {
    if (editGroup) fetchLabels(editGroup, setEditLabelsList);
  }, [editGroup, fetchLabels]);

  useEffect(() => {
    if (bulkGroup) fetchLabels(bulkGroup, setBulkLabelsList);
  }, [bulkGroup, fetchLabels]);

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

  // Infinite scroll: FlatList onEndReached replaces the web IntersectionObserver.
  const loadMore = () => {
    if (!isLoading && page < totalPages) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchStudents(nextPage, true);
    }
  };

  const handleBulkAssign = () => {
    if (!bulkGroup) return showError("Select  group for assignment");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: selectedStudents,
      center_id: bulkGroup,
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

  const handleSingleAssign = () => {
    if (!editGroup || !editLabel) return showError("Select both group and label");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: [editingStudent.id],
      center_id: editGroup,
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

  const handleAiAnalysis = () => {
    if (selectedStudents.length === 0)
      return showError("Select at least one student");
    if (!aiDateFrom || !aiDateTo) return showError("Select date range");

    const payload = {
      user_id: userDetails.user_id,
      student_ids: JSON.stringify(selectedStudents),
      date_from: aiDateFrom,
      date_to: aiDateTo,
    };

    setIsAiAnalysisModalOpen(false);
    postRequest("/bulk-ai-report", payload, (response) => {
      if (response.data?.status === 1) {
        // Web passed router state { reports, fromReport }. expo-router carries
        // navigation state through params, so serialize the report payload.
        router.push({
          pathname: "/counsellor/ai-chat",
          params: {
            reports: JSON.stringify(response.data.data),
            fromReport: "true",
          },
        });
      } else {
        showError(response.data?.message || "Failed to generate AI report");
      }
    });
  };

  const selectAllOrClear = () => {
    if (selectedStudents.length > 0) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.slice(0, SELECTION_LIMIT).map((s) => s.id));
    }
  };

  // ---- Group / Label pill option lists (data-driven) ----
  const groupOptions = [
    { value: "Uncategorized", label: "Uncategorized" },
    { value: "All", label: "All Groups" },
    ...centers.map((c) => ({ value: c.center_id, label: c.name })),
  ];
  const currentGroupLabel =
    groupOptions.find((o) => o.value === selectedGroup)?.label || "Uncategorized";
  const groupIsCustom = selectedGroup !== "All" && selectedGroup !== "Uncategorized";

  const openGroupPicker = () =>
    setPicker({
      title: "Select Group",
      options: groupOptions,
      onSelect: (val) => {
        setSelectedGroup(val);
        setSelectedLabel("All");
        setLabels([]);
        setPicker(null);
      },
    });

  const openEditGroupPicker = () =>
    setPicker({
      title: "Select Group",
      options: [
        { value: "", label: "Select Group" },
        ...centers.map((c) => ({ value: c.center_id, label: c.name })),
      ],
      onSelect: (val) => {
        setEditGroup(val);
        setPicker(null);
      },
    });

  const openEditLabelPicker = () =>
    setPicker({
      title: "Select Label",
      options: [
        { value: "", label: "Select Label" },
        ...editLabelsList.map((l) => ({ value: l.id, label: l.name })),
      ],
      onSelect: (val) => {
        setEditLabel(val);
        setPicker(null);
      },
    });

  const openBulkGroupPicker = () =>
    setPicker({
      title: "Select Group",
      options: [
        { value: "", label: "Select Group" },
        ...centers.map((c) => ({ value: c.center_id, label: c.name })),
      ],
      onSelect: (val) => {
        setBulkGroup(val);
        setPicker(null);
      },
    });

  const openBulkLabelPicker = () =>
    setPicker({
      title: "Select Label",
      options: [
        { value: "", label: "Select Label" },
        ...bulkLabelsList.map((l) => ({ value: l.id, label: l.name })),
      ],
      onSelect: (val) => {
        setBulkLabel(val);
        setPicker(null);
      },
    });

  const labelName = (list, val, placeholder) =>
    list.find((l) => l.id === val)?.name || placeholder;

  // ---- Renderers ----
  const renderStudent = ({ item: student }) => {
    const isSelected = selectedStudents.includes(student.id);
    return (
      <Pressable
        onPress={() => toggleStudent(student.id)}
        className={`flex-row items-center justify-between p-4 mb-3 bg-surface-container-lowest border rounded-xl active:opacity-90 ${
          isSelected ? "border-primary-container" : "border-hairline"
        }`}
        style={{
          backgroundColor: isSelected ? "#ffdcc633" : COLORS.surfaceContainerLowest,
          shadowColor: "#2a1e16",
          shadowOpacity: 0.05,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 10 },
          elevation: 3,
        }}
      >
        <View className="flex-row items-center gap-4 flex-1 min-w-0">
          <View
            className="rounded-full overflow-hidden"
            style={{
              width: 48,
              height: 48,
              borderWidth: 2,
              borderColor: COLORS.secondaryFixed,
            }}
          >
            <Image
              source={{ uri: student.avatar }}
              style={{ width: "100%", height: "100%" }}
            />
          </View>
          <View className="flex-1 min-w-0">
            <Text
              numberOfLines={1}
              className="font-label-md text-on-surface"
              style={{ fontSize: 16 }}
            >
              {student.name}
            </Text>
            <Text
              numberOfLines={1}
              className="font-label-sm text-outline"
              style={{ fontSize: 12 }}
            >
              {student.group} •{" "}
              <Text className="text-secondary" style={{ fontWeight: "600" }}>
                {student.label}
              </Text>
            </Text>
          </View>
        </View>
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              router.push(`/counsellor/mentee/${student.id}`);
            }}
            hitSlop={8}
            className="active:opacity-70"
          >
            <Icon name="visibility" size={22} color={COLORS.outline} />
          </Pressable>
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              setEditingStudent(student);
              setEditGroup(student.center_id);
              setEditLabel(student.label_id);
            }}
            hitSlop={8}
            className="active:opacity-70"
          >
            <Icon name="edit" size={22} color={COLORS.outline} />
          </Pressable>
          <View
            className="items-center justify-center"
            style={{
              width: 20,
              height: 20,
              borderRadius: 5,
              borderWidth: 2,
              borderColor: isSelected ? COLORS.primary : COLORS.outlineVariant,
              backgroundColor: isSelected ? COLORS.primary : "transparent",
            }}
          >
            {isSelected && <Icon name="check" size={14} color="#fff" />}
          </View>
        </View>
      </Pressable>
    );
  };

  const ListHeader = (
    <View>
      {/* Search pill */}
      <View className="px-4 pt-6 pb-2">
        <View className="relative justify-center">
          <View style={{ position: "absolute", left: 16, zIndex: 1 }}>
            <Icon name="search" size={22} color={COLORS.outline} />
          </View>
          <TextInput
            placeholder="Search by name or group..."
            placeholderTextColor={COLORS.outlineVariant}
            value={searchQuery}
            onChangeText={setSearchQuery}
            className="bg-surface-container-low border border-hairline rounded-full text-on-surface"
            style={{ paddingVertical: 14, paddingLeft: 48, paddingRight: 16, fontSize: 15 }}
          />
        </View>
      </View>

      {/* Filter pills row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 8 }}
        className="pb-2"
      >
        {/* Group picker pill */}
        <Pressable
          onPress={openGroupPicker}
          className={`rounded-full flex-row items-center active:opacity-90 ${
            groupIsCustom
              ? "bg-primary-container border border-primary-container"
              : "bg-surface-container-lowest border border-hairline"
          }`}
          style={{ paddingHorizontal: 20, paddingVertical: 10 }}
        >
          <Text
            className="font-label-md"
            style={{
              fontSize: 13,
              color: groupIsCustom ? "#fff" : COLORS.outline,
            }}
          >
            {currentGroupLabel}
          </Text>
          <View style={{ marginLeft: 4 }}>
            <Icon
              name="arrow_drop_down"
              size={18}
              color={groupIsCustom ? "#fff" : COLORS.outline}
            />
          </View>
        </Pressable>

        {/* All Labels pill */}
        <Pressable
          onPress={() => setSelectedLabel("All")}
          className={`rounded-full active:opacity-90 ${
            selectedLabel === "All"
              ? "bg-primary-container border border-primary-container"
              : "bg-surface-container-lowest border border-hairline"
          }`}
          style={{ paddingHorizontal: 20, paddingVertical: 10 }}
        >
          <Text
            className="font-label-md"
            style={{
              fontSize: 13,
              color: selectedLabel === "All" ? "#fff" : COLORS.outline,
            }}
          >
            All Labels
          </Text>
        </Pressable>

        {/* Label pills */}
        {labels.map((l) => {
          const active = selectedLabel === l.id;
          return (
            <Pressable
              key={l.id}
              onPress={() => setSelectedLabel(l.id)}
              className={`rounded-full active:opacity-90 ${
                active
                  ? "bg-primary-container border border-primary-container"
                  : "bg-surface-container-lowest border border-hairline"
              }`}
              style={{ paddingHorizontal: 20, paddingVertical: 10 }}
            >
              <Text
                className="font-label-md"
                style={{ fontSize: 13, color: active ? "#fff" : COLORS.outline }}
              >
                {l.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const ListFooter = (
    <View style={{ paddingVertical: 24, alignItems: "center" }}>
      {isLoading && (
        <ActivityIndicator size="small" color={COLORS.primaryContainer} />
      )}
    </View>
  );

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 pt-2 pb-4 bg-surface border-b border-hairline">
          <View className="flex-row items-center gap-3">
            <Pressable onPress={() => router.back()} hitSlop={8} className="active:opacity-70">
              <Icon name="arrow_back" size={26} color={COLORS.primary} />
            </Pressable>
            <Text className="font-serif-header text-tertiary" style={{ fontSize: 24 }}>
              All Mentees
            </Text>
          </View>
          <Pressable onPress={selectAllOrClear} className="active:opacity-70">
            <Text className="text-primary font-label-md" style={{ fontSize: 14 }}>
              {selectedStudents.length > 0 ? "Clear" : "Select"}
            </Text>
          </Pressable>
        </View>

        {/* Banners */}
        {errorMessage ? (
          <View className="absolute left-0 right-0 items-center z-50" style={{ top: 12 }}>
            <View className="bg-error-container border border-hairline rounded-2xl px-6 py-3">
              <Text className="text-on-error-container font-sans-bold" style={{ fontSize: 13 }}>
                {errorMessage}
              </Text>
            </View>
          </View>
        ) : null}
        {successMessage ? (
          <View className="absolute left-0 right-0 items-center z-50" style={{ top: 12 }}>
            <View className="bg-secondary-container border border-hairline rounded-2xl px-6 py-3">
              <Text className="text-on-secondary-container font-sans-bold" style={{ fontSize: 13 }}>
                {successMessage}
              </Text>
            </View>
          </View>
        ) : null}

        {/* List */}
        <FlatList
          data={students}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderStudent}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={ListFooter}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: selectedStudents.length > 0 ? 320 : 40,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            !isLoading ? (
              <View className="items-center pt-16">
                <Text className="font-headline-md text-on-surface" style={{ fontSize: 18 }}>
                  No mentees found
                </Text>
              </View>
            ) : null
          }
        />

        {/* Fixed bottom action bar (drag not needed) */}
        {selectedStudents.length > 0 && (
          <View className="absolute left-0 right-0 px-4" style={{ bottom: 24 }}>
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 24,
                padding: 20,
                shadowColor: "#964900",
                shadowOpacity: 0.4,
                shadowRadius: 20,
                shadowOffset: { width: 0, height: 10 },
                elevation: 10,
              }}
            >
              <View className="flex-row justify-between items-center mb-4 px-1">
                <Text className="font-label-md" style={{ color: "#fff", fontSize: 15 }}>
                  Selected: {selectedStudents.length} Students
                </Text>
                <Pressable
                  onPress={() => setSelectedStudents([])}
                  className="items-center justify-center active:opacity-80"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: "rgba(255,255,255,0.15)",
                  }}
                >
                  <Icon name="close" size={18} color="#fff" />
                </Pressable>
              </View>

              <Pressable
                onPress={() => setIsAiAnalysisModalOpen(true)}
                className="bg-white rounded-2xl flex-row items-center justify-center gap-2 active:opacity-90"
                style={{ paddingVertical: 14, marginBottom: 12 }}
              >
                <Icon name="psychology" size={20} color={COLORS.primary} />
                <Text className="text-primary font-label-md" style={{ fontSize: 15 }}>
                  AI Analysis
                </Text>
              </Pressable>

              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => setIsBulkAssignOpen(true)}
                  className="flex-1 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-80"
                  style={{
                    paddingVertical: 14,
                    backgroundColor: "rgba(255,255,255,0.2)",
                  }}
                >
                  <Icon name="assignment_ind" size={18} color="#fff" />
                  <Text className="font-label-md" style={{ color: "#fff", fontSize: 14 }}>
                    Assign
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsDownloadModalOpen(true)}
                  className="flex-1 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-80"
                  style={{
                    paddingVertical: 14,
                    backgroundColor: "rgba(255,255,255,0.2)",
                  }}
                >
                  <Icon name="ios_share" size={18} color="#fff" />
                  <Text className="font-label-md" style={{ color: "#fff", fontSize: 14 }}>
                    Export
                  </Text>
                </Pressable>
              </View>
            </LinearGradient>
          </View>
        )}
      </View>

      {/* Generic option picker (group / label selects) */}
      <Modal
        visible={!!picker}
        transparent
        animationType="slide"
        onRequestClose={() => setPicker(null)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.4)" }}
          onPress={() => setPicker(null)}
        >
          <Pressable
            onPress={() => {}}
            className="bg-surface-container-lowest border-t border-hairline"
            style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 }}
          >
            <Text className="font-headline-md text-tertiary mb-4" style={{ fontSize: 22 }}>
              {picker?.title}
            </Text>
            <ScrollView style={{ maxHeight: 400 }}>
              {picker?.options.map((opt) => (
                <Pressable
                  key={String(opt.value)}
                  onPress={() => picker.onSelect(opt.value)}
                  className="bg-surface-container-low rounded-2xl active:opacity-80"
                  style={{ padding: 16, marginBottom: 8 }}
                >
                  <Text className="font-label-md text-on-surface" style={{ fontSize: 15 }}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* AI Analysis Setup */}
      <Modal
        visible={isAiAnalysisModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAiAnalysisModalOpen(false)}
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
          <View
            className="bg-surface-container-lowest border-t border-hairline"
            style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 32 }}
          >
            <Text className="font-headline-md text-tertiary" style={{ fontSize: 22 }}>
              AI Analysis Setup
            </Text>
            <Text className="text-outline font-label-md mb-6" style={{ marginTop: 4 }}>
              Analyzing {selectedStudents.length} students
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
              className="mb-6"
            >
              {students
                .filter((s) => selectedStudents.includes(s.id))
                .map((s) => (
                  <View key={s.id} className="items-center" style={{ minWidth: 60 }}>
                    <Image
                      source={{ uri: s.avatar }}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: COLORS.hairline,
                      }}
                    />
                    <Text
                      numberOfLines={1}
                      className="font-label-md text-outline"
                      style={{ fontSize: 10, marginTop: 4, textAlign: "center", width: "100%" }}
                    >
                      {String(s.name).split(" ")[0]}
                    </Text>
                  </View>
                ))}
            </ScrollView>

            <View className="gap-5">
              <View>
                <Text
                  className="font-label-md text-outline mb-2"
                  style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase" }}
                >
                  Date From
                </Text>
                <TextInput
                  value={aiDateFrom}
                  onChangeText={setAiDateFrom}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  className="bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface"
                  style={{ padding: 16 }}
                />
              </View>
              <View>
                <Text
                  className="font-label-md text-outline mb-2"
                  style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase" }}
                >
                  Date To
                </Text>
                <TextInput
                  value={aiDateTo}
                  onChangeText={setAiDateTo}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  className="bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface"
                  style={{ padding: 16 }}
                />
              </View>
              <Pressable onPress={handleAiAnalysis} className="active:opacity-90">
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 16, paddingVertical: 18, alignItems: "center" }}
                >
                  <Text className="font-label-md" style={{ color: "#fff", fontSize: 15 }}>
                    Generate AI Insights
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                onPress={() => setIsAiAnalysisModalOpen(false)}
                className="items-center active:opacity-70"
                style={{ paddingVertical: 12 }}
              >
                <Text className="text-outline font-label-md">Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Bulk Assignment */}
      <Modal
        visible={isBulkAssignOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsBulkAssignOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onPress={() => setIsBulkAssignOpen(false)}
        >
          <Pressable
            onPress={() => {}}
            className="bg-surface-container-lowest border-t border-hairline"
            style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 32 }}
          >
            <Text className="font-headline-md text-tertiary mb-6" style={{ fontSize: 22 }}>
              Bulk Assignment
            </Text>
            <View className="gap-5">
              <Pressable
                onPress={openBulkGroupPicker}
                className="bg-surface-container-low border border-hairline rounded-2xl flex-row items-center justify-between active:opacity-80"
                style={{ padding: 20 }}
              >
                <Text
                  className="font-label-md"
                  style={{ color: bulkGroup ? COLORS.onSurface : COLORS.outline }}
                >
                  {centers.find((c) => c.center_id === bulkGroup)?.name || "Select Group"}
                </Text>
                <Icon name="arrow_drop_down" size={22} color={COLORS.outline} />
              </Pressable>
              <Pressable
                onPress={bulkGroup ? openBulkLabelPicker : undefined}
                disabled={!bulkGroup}
                className="bg-surface-container-low border border-hairline rounded-2xl flex-row items-center justify-between active:opacity-80"
                style={{ padding: 20, opacity: bulkGroup ? 1 : 0.5 }}
              >
                <Text
                  className="font-label-md"
                  style={{ color: bulkLabel ? COLORS.onSurface : COLORS.outline }}
                >
                  {labelName(bulkLabelsList, bulkLabel, "Select Label")}
                </Text>
                <Icon name="arrow_drop_down" size={22} color={COLORS.outline} />
              </Pressable>
              <Pressable onPress={handleBulkAssign} className="active:opacity-90">
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 16, paddingVertical: 18, alignItems: "center" }}
                >
                  <Text className="font-label-md" style={{ color: "#fff", fontSize: 15 }}>
                    Update {selectedStudents.length} Students
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                onPress={() => setIsBulkAssignOpen(false)}
                className="items-center active:opacity-70"
                style={{ paddingVertical: 12 }}
              >
                <Text className="text-outline font-label-md">Cancel</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit single student assignment */}
      <Modal
        visible={!!editingStudent}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingStudent(null)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onPress={() => setEditingStudent(null)}
        >
          <Pressable
            onPress={() => {}}
            className="bg-surface-container-lowest border-t border-hairline"
            style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 32 }}
          >
            <Text className="font-headline-md text-tertiary" style={{ fontSize: 22 }}>
              {editingStudent?.name}
            </Text>
            <Text className="text-outline font-label-md mb-6" style={{ marginTop: 4 }}>
              Edit Student Assignment
            </Text>
            <View className="gap-5">
              <Pressable
                onPress={openEditGroupPicker}
                className="bg-surface-container-low border border-hairline rounded-2xl flex-row items-center justify-between active:opacity-80"
                style={{ padding: 20 }}
              >
                <Text
                  className="font-label-md"
                  style={{ color: editGroup ? COLORS.onSurface : COLORS.outline }}
                >
                  {centers.find((c) => c.center_id === editGroup)?.name || "Select Group"}
                </Text>
                <Icon name="arrow_drop_down" size={22} color={COLORS.outline} />
              </Pressable>
              <Pressable
                onPress={editGroup ? openEditLabelPicker : undefined}
                disabled={!editGroup}
                className="bg-surface-container-low border border-hairline rounded-2xl flex-row items-center justify-between active:opacity-80"
                style={{ padding: 20, opacity: editGroup ? 1 : 0.5 }}
              >
                <Text
                  className="font-label-md"
                  style={{ color: editLabel ? COLORS.onSurface : COLORS.outline }}
                >
                  {labelName(editLabelsList, editLabel, "Select Label")}
                </Text>
                <Icon name="arrow_drop_down" size={22} color={COLORS.outline} />
              </Pressable>
              <Pressable onPress={handleSingleAssign} className="active:opacity-90">
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 16, paddingVertical: 18, alignItems: "center" }}
                >
                  <Text className="font-label-md" style={{ color: "#fff", fontSize: 15 }}>
                    Save Changes
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                onPress={() => setEditingStudent(null)}
                className="items-center active:opacity-70"
                style={{ paddingVertical: 12 }}
              >
                <Text className="text-outline font-label-md">Cancel</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Export options */}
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
            onPress={() => {}}
            className="bg-surface-container-lowest border-t border-hairline"
            style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 32 }}
          >
            <Text className="font-headline-md text-tertiary mb-6" style={{ fontSize: 22 }}>
              Export Students
            </Text>
            <View className="gap-3">
              {["Excel (.xls)", "CSV (.csv)", "Print PDF"].map((f) => (
                <Pressable
                  key={f}
                  className="bg-surface-container-low border border-hairline rounded-2xl flex-row items-center justify-between active:opacity-80"
                  style={{ padding: 20 }}
                >
                  <Text className="font-label-md text-on-surface">{f}</Text>
                  <Icon name="description" size={22} color={COLORS.outline} />
                </Pressable>
              ))}
              <Pressable
                onPress={() => setIsDownloadModalOpen(false)}
                className="items-center active:opacity-70"
                style={{ paddingVertical: 20 }}
              >
                <Text className="text-outline font-label-md">Close</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

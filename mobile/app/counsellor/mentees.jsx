import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { View, Text, Pressable, TextInput, Image, FlatList, ActivityIndicator, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import BottomSheet, { SelectField } from "../../src/components/BottomSheet";
import AiDateFilterModal from "../../src/components/AiDateFilterModal";
import AssignGroupSheet from "../../src/components/AssignGroupSheet";
import {
  Toasts,
  ConfirmDialog,
  TextPromptSheet,
  ActionSheet,
  ExportSheet,
  OptionSheet,
  shareCsv,
} from "../../src/components/MenteeUi";
import { COLORS } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const SELECTION_LIMIT = 50;

const msgOf = (data, fallback) => {
  const m = data?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};
import { exportReport, exportSuccessMessage } from "../../src/lib/exportReport";

export default function MenteesList() {
  const router = useRouter();
  const { userDetails } = useUser();
  const userId = userDetails?.user_id;

  const [students, setStudents] = useState([]);
  const [centers, setCenters] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  // Default to "All" so every mentee is visible on load.
  const [selectedGroup, setSelectedGroup] = useState("All");
  const [selectedLabel, setSelectedLabel] = useState("All");
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);

  const [groupPickerOpen, setGroupPickerOpen] = useState(false);
  const [labelPickerOpen, setLabelPickerOpen] = useState(false);

  // Per-student action menu (Edit Name / Change Group-Subgroup / Remove as Mentee)
  const [actionMenuStudent, setActionMenuStudent] = useState(null);

  const [editingStudent, setEditingStudent] = useState(null);
  const [editGroup, setEditGroup] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [editLabelsList, setEditLabelsList] = useState([]);

  const [namingStudent, setNamingStudent] = useState(null);
  const [nameDraft, setNameDraft] = useState("");

  const [removingStudent, setRemovingStudent] = useState(null);

  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [isAiAnalysisModalOpen, setIsAiAnalysisModalOpen] = useState(false);

  const loadingRef = useRef(false);

  const showError = (msg) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(""), 3500);
  };
  const showSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3500);
  };

  const fetchCenters = useCallback(() => {
    if (!userId) return;
    getRequest("/group-list", { user_id: userId, page_no: 1 }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) setCenters(res.data);
    });
  }, [userId]);

  const fetchLabels = useCallback(
    (centerId, setList) => {
      if (!centerId || centerId === "All" || centerId === "Uncategorized") {
        if (setList) setList([]);
        return;
      }
      getRequest("/lable-list", { user_id: userId, center_id: centerId }, (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          const list = res.data.map((l) => ({ id: l.label_id, name: l.label_name }));
          if (setList) setList(list);
        }
      });
    },
    [userId]
  );

  const fetchStudents = useCallback(
    (pageNum = 1, shouldAppend = false) => {
      if (!userId) return;
      setIsLoading(true);
      loadingRef.current = true;
      const payload = {
        user_id: userId,
        categroy: selectedGroup === "Uncategorized" ? "un-categorized" : selectedGroup === "All" ? "all" : "",
        page_no: pageNum,
        rowSelected: 30,
        center_id: selectedGroup === "All" || selectedGroup === "Uncategorized" ? "" : selectedGroup,
        label_id: selectedLabel === "All" ? "" : selectedLabel,
        search_text: searchQuery,
      };

      getRequest("/student-list", payload, (response) => {
        const res = response?.data;
        if (res && res.code === 200) {
          const rawData = Array.isArray(res.data) ? res.data : res.data && Array.isArray(res.data.data) ? res.data.data : [];
          const mapped = rawData.map((s) => ({
            id: s.user_id,
            name: s.name,
            group: s.center_name || "",
            label: s.label_name || "",
            center_id: s.center_id,
            label_id: s.label_id,
            avatar: s.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=random`,
            activities: s.activities || [],
          }));
          // keep each student once, even if the same page is asked for twice or the server repeats a row
          setStudents((prev) => {
            const list = shouldAppend ? [...prev, ...mapped] : mapped;
            const seen = new Set();
            return list.filter((s) => (seen.has(String(s.id)) ? false : (seen.add(String(s.id)), true)));
          });
          setTotalPages(res.total_page || 1);
        }
        setIsLoading(false);
        loadingRef.current = false;
      });
    },
    [userId, selectedGroup, selectedLabel, searchQuery]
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
    else setEditLabelsList([]);
  }, [editGroup, fetchLabels]);

  // Alphabetical A-Z, case-insensitive (client side so search/filter/pagination stay sorted)
  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })),
    [students]
  );

  const loadMore = () => {
    if (loadingRef.current || page >= totalPages) return;
    const next = page + 1;
    setPage(next);
    fetchStudents(next, true);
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

  const refreshAfterMutation = () => {
    fetchStudents(1, false);
    setPage(1);
  };

  const groupSubgroupLabel = (s) => {
    if (!s.group) return "Uncategorised";
    if (s.label) return `${s.group} • ${s.label}`;
    return s.group;
  };

  // ---- Bulk "Assign Group" (shared AssignGroupSheet: pick / create / rename / delete groups and subgroups) ----
  const handleBulkAssigned = (message) => {
    showSuccess(message || "Students assigned successfully");
    setSelectedStudents([]);
    refreshAfterMutation();
  };

  // a group / subgroup was renamed or deleted inside the sheet: reload the group list and the students
  const handleGroupsChanged = () => {
    getRequest("/group-list", { user_id: userId, page_no: 1 }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setCenters(res.data);
        if (selectedGroup !== "All" && selectedGroup !== "Uncategorized" && !res.data.some((c) => c.center_id === selectedGroup)) {
          setSelectedGroup("All");
        }
      }
    });
    refreshAfterMutation();
  };

  // ---- Single "Change Group/Subgroup" ----
  const handleSingleAssign = () => {
    if (!editGroup) return showError("Select a group");
    postRequest(
      "/assign-student-center-label",
      { user_id: userId, student_ids: [editingStudent.id], center_id: editGroup, label_id: editLabel },
      (res) => {
        const data = res.data;
        if (data?.status === 1) {
          showSuccess(msgOf(data, "Student updated successfully"));
          setEditingStudent(null);
          refreshAfterMutation();
        } else {
          showError(msgOf(data, "Failed to update student"));
        }
      }
    );
  };

  // ---- Edit Name ----
  const handleSaveName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return showError("Name cannot be empty");
    postRequest("/edit-mentee-name", { user_id: userId, student_id: namingStudent.id, name: trimmed }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Name updated successfully");
        setNamingStudent(null);
        refreshAfterMutation();
      } else {
        showError(msgOf(data, "Failed to update name"));
      }
    });
  };

  // ---- Remove as Mentee (relationship only) ----
  const confirmRemoveMentee = () => {
    if (!removingStudent) return;
    const target = removingStudent;
    postRequest("/remove-mentee", { user_id: userId, student_id: target.id }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Mentee removed successfully");
        setRemovingStudent(null);
        setSelectedStudents((prev) => prev.filter((id) => id !== target.id));
        refreshAfterMutation();
      } else {
        showError(msgOf(data, "Failed to remove mentee"));
        setRemovingStudent(null);
      }
    });
  };

  // ---- Export (selected students) via /export-bulk-student-reports ----
  const handleExport = async ({ startDate, endDate, duration, format }) => {
    if (selectedStudents.length === 0) return showError("Select at least one student");
    if (duration === "custom" && (!startDate || !endDate)) return showError("Please select both start and end dates");
    showSuccess("Preparing export file...");
    try {
      const res = await postRequest("/export-bulk-student-reports", {
        user_id: userId,
        filter: duration === "custom" ? "custom" : duration,
        start_date: startDate,
        end_date: endDate,
        student_ids: selectedStudents,
      });
      const data = res?.data;
      if (data?.status === 1 && Array.isArray(data.data)) {
        if (data.data.length === 0) return showError("No data available to export for the selected mentees.");
        setIsDownloadModalOpen(false);
        const res = await exportReport(data.data, { format, startDate, endDate });
        showSuccess(exportSuccessMessage(res));
      } else {
        showError(msgOf(data, "Export failed: unable to fetch report data."));
      }
    } catch (e) {
      showError("Export failed: unable to fetch data from server.");
    }
  };

  // ---- Renderers ----
  const renderStudent = ({ item: student }) => {
    const isSelected = selectedStudents.includes(student.id);
    return (
      <View className="flex-row items-center px-4 py-3 border-b border-[#f8fafc]">
        <Pressable
          onPress={() => toggleStudent(student.id)}
          hitSlop={8}
          className="mr-3 h-6 w-6 items-center justify-center rounded-full border-2"
          style={{ borderColor: isSelected ? COLORS.primary : "#e5e7eb", backgroundColor: isSelected ? COLORS.primary : "transparent" }}
        >
          {isSelected && <Icon name="check" size={16} color="#fff" />}
        </Pressable>
        <Pressable
          onPress={() => router.push(`/counsellor/mentee/${student.id}`)}
          className="flex-1 flex-row items-center gap-3 active:opacity-80"
        >
          <Image source={{ uri: student.avatar }} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "#f1f5f9" }} />
          <View className="flex-1">
            <Text numberOfLines={1} className="font-sans-bold text-[15px] text-[#0f172a]">
              {student.name}
            </Text>
            <Text
              numberOfLines={1}
              className="text-[12px]"
              style={{ color: student.group ? "#9ca3af" : "#d1d5db", fontStyle: student.group ? "normal" : "italic" }}
            >
              {groupSubgroupLabel(student)}
            </Text>
          </View>
        </Pressable>
        <Pressable onPress={() => setActionMenuStudent(student)} hitSlop={8} className="p-2 active:opacity-70">
          <Icon name="more_vert" size={20} color="#d1d5db" />
        </Pressable>
      </View>
    );
  };

  const groupOptions = [
    { value: "All", label: "All Groups" },
    { value: "Uncategorized", label: "Uncategorised" },
    ...centers.map((c) => ({ value: c.center_id, label: c.name })),
  ];
  const currentGroupLabel = groupOptions.find((o) => o.value === selectedGroup)?.label || "All Groups";
  const labelOptions = [{ value: "All", label: "All Subgroups" }, ...labels.map((l) => ({ value: l.id, label: l.name }))];
  const currentLabelLabel = labelOptions.find((o) => o.value === selectedLabel)?.label || "All Subgroups";
  const labelDisabled = selectedGroup === "All" || selectedGroup === "Uncategorized";

  const ListHeader = (
    <View>
      <View className="px-6 py-4">
        <TextInput
          placeholder="Search students..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
          className="rounded-full bg-[#f8fafc] text-[15px] text-[#0f172a]"
          style={{ paddingVertical: 14, paddingHorizontal: 24 }}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }} className="pb-4">
        <Pressable
          onPress={() => setGroupPickerOpen(true)}
          className="flex-row items-center rounded-full"
          style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: selectedGroup !== "All" ? "#2563eb" : "#f3f4f6" }}
        >
          <Text className="font-sans-bold text-[13px]" style={{ color: selectedGroup !== "All" ? "#fff" : "#1f2937" }}>
            {currentGroupLabel}
          </Text>
          <Icon name="arrow_drop_down" size={18} color={selectedGroup !== "All" ? "#fff" : "#1f2937"} />
        </Pressable>
        <Pressable
          disabled={labelDisabled}
          onPress={() => setLabelPickerOpen(true)}
          className="flex-row items-center rounded-full"
          style={{
            paddingHorizontal: 20,
            paddingVertical: 10,
            opacity: labelDisabled ? 0.5 : 1,
            backgroundColor: selectedLabel !== "All" ? "#2563eb" : "#f3f4f6",
          }}
        >
          <Text className="font-sans-bold text-[13px]" style={{ color: selectedLabel !== "All" ? "#fff" : "#1f2937" }}>
            {currentLabelLabel}
          </Text>
          <Icon name="arrow_drop_down" size={18} color={selectedLabel !== "All" ? "#fff" : "#1f2937"} />
        </Pressable>
      </ScrollView>
    </View>
  );

  return (
    <Screen edges={["top"]} className="bg-white">
      <View className="flex-1 bg-white">
        {/* Header */}
        <View className="flex-row items-center justify-between border-b border-[#f1f5f9] bg-white px-6 pb-4 pt-2">
          <Pressable onPress={() => router.back()} hitSlop={8} className="active:opacity-70">
            <Text className="font-sans-bold text-[14px] text-[#64748b]">Back</Text>
          </Pressable>
          <Text className="font-sans-extrabold text-[17px] text-[#0f172a] text-center">Mentees n{"\n"}Group Management</Text>
          <Pressable
            onPress={() =>
              selectedStudents.length > 0
                ? setSelectedStudents([])
                : setSelectedStudents(sortedStudents.slice(0, SELECTION_LIMIT).map((s) => s.id))
            }
            className="active:opacity-70"
          >
            <Text className="font-sans-bold text-[14px] text-[#1a73e8]">{selectedStudents.length > 0 ? "Clear" : "Select"}</Text>
          </Pressable>
        </View>

        <Toasts error={errorMessage} success={successMessage} />

        <FlatList
          data={sortedStudents}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderStudent}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={
            <View style={{ paddingVertical: 24, alignItems: "center" }}>
              {isLoading && <ActivityIndicator size="small" color={COLORS.primary} />}
            </View>
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: selectedStudents.length > 0 ? 340 : 120 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            !isLoading ? (
              <View className="items-center pt-16">
                <Text className="font-sans-bold text-[16px] text-[#9ca3af]">No mentees found for this search/filter.</Text>
              </View>
            ) : null
          }
        />

        {/* Selection action bar */}
        {selectedStudents.length > 0 && (
          <View className="absolute left-0 right-0 px-4" style={{ bottom: 96 }}>
            <View
              className="rounded-[32px] bg-[#1a73e8]"
              style={{ shadowColor: "#1a73e8", shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}
            >
              <View className="items-center pb-1 pt-3">
                <View className="rounded-full" style={{ width: 40, height: 6, backgroundColor: "rgba(255,255,255,0.4)" }} />
              </View>
              <View className="px-5 pb-5 pt-2">
                <View className="mb-4 flex-row items-center justify-between px-2">
                  <Text className="font-sans-extrabold text-[15px] text-white">{selectedStudents.length} Students Selected</Text>
                  <Pressable
                    onPress={() => setSelectedStudents([])}
                    className="h-8 w-8 items-center justify-center rounded-full"
                    style={{ backgroundColor: "rgba(255,255,255,0.1)" }}
                  >
                    <Icon name="close" size={18} color="#fff" />
                  </Pressable>
                </View>
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => setIsBulkAssignOpen(true)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl active:opacity-80"
                    style={{ paddingVertical: 14, backgroundColor: "rgba(255,255,255,0.1)" }}
                  >
                    <Icon name="person_add" size={16} color="#fff" />
                    <Text className="font-sans-bold text-[13px] text-white">Assign Group</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setIsAiAnalysisModalOpen(true)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl bg-white active:opacity-90"
                    style={{ paddingVertical: 14 }}
                  >
                    <Icon name="psychology" size={16} color={COLORS.primary} />
                    <Text className="font-sans-extrabold text-[13px] text-[#1a73e8]">AI Analysis</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setIsDownloadModalOpen(true)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl active:opacity-80"
                    style={{ paddingVertical: 14, backgroundColor: "rgba(255,255,255,0.1)" }}
                  >
                    <Icon name="ios_share" size={16} color="#fff" />
                    <Text className="font-sans-bold text-[13px] text-white">Export</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        )}

        <BottomNav role="counsellor" />
      </View>

      {/* Filters */}
      <OptionSheet
        visible={groupPickerOpen}
        title="Select Group"
        options={groupOptions}
        value={selectedGroup}
        onClose={() => setGroupPickerOpen(false)}
        onSelect={(val) => {
          setSelectedGroup(val);
          setSelectedLabel("All");
          setLabels([]);
          setGroupPickerOpen(false);
        }}
      />
      <OptionSheet
        visible={labelPickerOpen}
        title="Select Subgroup"
        options={labelOptions}
        value={selectedLabel}
        onClose={() => setLabelPickerOpen(false)}
        onSelect={(val) => {
          setSelectedLabel(val);
          setLabelPickerOpen(false);
        }}
      />

      {/* Per-student action menu */}
      <ActionSheet
        visible={!!actionMenuStudent}
        onClose={() => setActionMenuStudent(null)}
        title={actionMenuStudent?.name}
        subtitle={actionMenuStudent ? groupSubgroupLabel(actionMenuStudent) : ""}
        items={[
          {
            key: "name",
            label: "Edit Name",
            icon: "edit",
            onPress: () => {
              setNameDraft(actionMenuStudent.name);
              setNamingStudent(actionMenuStudent);
              setActionMenuStudent(null);
            },
          },
          {
            key: "assign",
            label: "Change Group/Subgroup",
            icon: "groups",
            onPress: () => {
              setEditingStudent(actionMenuStudent);
              setEditGroup(actionMenuStudent.center_id || "");
              setEditLabel(actionMenuStudent.label_id || "");
              setActionMenuStudent(null);
            },
          },
          {
            key: "remove",
            label: "Remove as Mentee",
            icon: "person_remove",
            destructive: true,
            onPress: () => {
              setRemovingStudent(actionMenuStudent);
              setActionMenuStudent(null);
            },
          },
        ]}
      />

      <TextPromptSheet
        visible={!!namingStudent}
        title="Edit Mentee Name"
        value={nameDraft}
        onChange={setNameDraft}
        placeholder="Student name"
        submitLabel="Save Name"
        onSubmit={handleSaveName}
        onClose={() => setNamingStudent(null)}
      />

      <ConfirmDialog
        isOpen={!!removingStudent}
        title={`Remove ${removingStudent?.name || "this mentee"} as your mentee?`}
        message={`This will remove the mentor–mentee relationship only.\n\n${removingStudent?.name || "The student"}'s account and Sadhna data will remain intact.\n\nThis action cannot be undone.`}
        confirmLabel="Remove Mentee"
        onConfirm={confirmRemoveMentee}
        onCancel={() => setRemovingStudent(null)}
      />

      {/* Change group/subgroup (single) */}
      <BottomSheet visible={!!editingStudent} onClose={() => setEditingStudent(null)}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.onSurface }}>{editingStudent?.name}</Text>
          <Text style={{ fontSize: 13, color: COLORS.outline, fontWeight: "700", marginTop: 4 }}>Change Group / Subgroup</Text>
        </View>
        <SelectField
          label="Group"
          value={editGroup}
          placeholder="Select Group"
          options={[{ value: "", label: "Select Group" }, ...centers.map((c) => ({ value: c.center_id, label: c.name }))]}
          onChange={(v) => {
            setEditGroup(v);
            setEditLabel("");
          }}
        />
        <SelectField
          label="Subgroup"
          value={editLabel}
          placeholder="Select Subgroup"
          disabled={!editGroup}
          options={[{ value: "", label: "Select Subgroup" }, ...editLabelsList.map((l) => ({ value: l.id, label: l.name }))]}
          onChange={setEditLabel}
        />
        <Pressable onPress={handleSingleAssign} style={{ backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Save Changes</Text>
        </Pressable>
        <Pressable onPress={() => setEditingStudent(null)} style={{ paddingVertical: 8, alignItems: "center" }}>
          <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Cancel</Text>
        </Pressable>
      </BottomSheet>

      {/* Assign Group (bulk) */}
      <AssignGroupSheet
        open={isBulkAssignOpen}
        onClose={() => setIsBulkAssignOpen(false)}
        userId={userId}
        studentIds={selectedStudents}
        onAssigned={handleBulkAssigned}
        onChanged={handleGroupsChanged}
      />

      {/* AI analysis (shared ChatGPT hand-off) */}
      <AiDateFilterModal
        isOpen={isAiAnalysisModalOpen}
        onClose={() => setIsAiAnalysisModalOpen(false)}
        title="AI Mentee Analysis"
        subtitle={`Analyzing ${selectedStudents.length} selected mentees`}
        strategy="BULK_MENTEES"
        entityParams={{
          studentIds: selectedStudents,
          fallbackStudents: students.filter((s) => selectedStudents.includes(s.id)),
          userId,
        }}
      />

      <ExportSheet
        visible={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        title="Export Students"
        subtitle={`Choose file format and date range to export ${selectedStudents.length} selected student(s).`}
        durations={["7", "30", "custom"]}
        onExport={handleExport}
      />
    </Screen>
  );
}

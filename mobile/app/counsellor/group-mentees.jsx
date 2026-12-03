import React, { useState, useEffect, useCallback, useMemo } from "react";
import { View, Text, Pressable, TextInput, Image, ScrollView, ActivityIndicator, Modal } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import BottomSheet, { SelectField } from "../../src/components/BottomSheet";
import AiDateFilterModal from "../../src/components/AiDateFilterModal";
import { Toasts, ConfirmDialog, TextPromptSheet, ActionSheet, ExportSheet, OptionSheet, shareCsv } from "../../src/components/MenteeUi";
import { COLORS } from "../../src/theme";
import { getRequest, postRequest, deleteRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const SELECTION_LIMIT = 50;
const PAGE_SIZES = [5, 10, 20, 50];
import { exportReport, exportSuccessMessage } from "../../src/lib/exportReport";

export default function GroupMenteesList() {
  const router = useRouter();
  const { userDetails } = useUser();
  const userId = userDetails?.user_id;

  // Group info arrives via router params; if missing, fall back to the counsellor's first group.
  const params = useLocalSearchParams();
  const [centerId, setCenterId] = useState(params.centerId || "");
  const [groupName, setGroupName] = useState(params.groupName || "Group");

  useEffect(() => {
    if (params.centerId) setCenterId(String(params.centerId));
    if (params.groupName) setGroupName(String(params.groupName));
  }, [params.centerId, params.groupName]);

  useEffect(() => {
    if (!centerId && userId) {
      getRequest("/group-list", { user_id: userId }, (res) => {
        const data = res?.data?.data || res?.data;
        if (Array.isArray(data) && data.length > 0) {
          const first = data[0];
          const gId = first.id || first.center_id || "";
          if (gId) {
            setCenterId(gId);
            setGroupName(first.name || first.group_name || "Group");
          }
        }
      });
    }
  }, [centerId, userId]);

  const [students, setStudents] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("All");
  const [selectedStudents, setSelectedStudents] = useState([]);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit, setLimit] = useState(10);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [labelPickerOpen, setLabelPickerOpen] = useState(false);
  const [limitPickerOpen, setLimitPickerOpen] = useState(false);
  const [actionMenuStudent, setActionMenuStudent] = useState(null);
  const [studentToRemove, setStudentToRemove] = useState(null);
  const [studentToRemoveFromSubgroup, setStudentToRemoveFromSubgroup] = useState(null);
  const [isLabelPopupOpen, setIsLabelPopupOpen] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");

  const [isGroupActionMenuOpen, setIsGroupActionMenuOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [isDeleteGroupConfirmOpen, setIsDeleteGroupConfirmOpen] = useState(false);

  const [actionMenuSubgroup, setActionMenuSubgroup] = useState(null); // {id,name}
  const [isRenameSubgroupModalOpen, setIsRenameSubgroupModalOpen] = useState(false);
  const [renameSubgroupInput, setRenameSubgroupInput] = useState("");
  const [isDeleteSubgroupConfirmOpen, setIsDeleteSubgroupConfirmOpen] = useState(false);

  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);

  const [editingStudent, setEditingStudent] = useState(null);
  const [editLabel, setEditLabel] = useState("");

  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkLabel, setBulkLabel] = useState("");
  const [isRemoveFromSubGroupConfirmOpen, setIsRemoveFromSubGroupConfirmOpen] = useState(false);
  const [isBulkRemoveActionMenuOpen, setIsBulkRemoveActionMenuOpen] = useState(false);
  const [isBulkRemoveFromGroupConfirmOpen, setIsBulkRemoveFromGroupConfirmOpen] = useState(false);

  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isAiAnalysisModalOpen, setIsAiAnalysisModalOpen] = useState(false);
  const [aiAnalysisStudents, setAiAnalysisStudents] = useState([]);
  const [selectedSubgroupForAi, setSelectedSubgroupForAi] = useState(null);

  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [uncategorizedStudents, setUncategorizedStudents] = useState([]);
  const [isFetchingUncategorized, setIsFetchingUncategorized] = useState(false);
  const [selectedUncategorized, setSelectedUncategorized] = useState([]);

  const showError = (msg) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(""), 4000);
  };
  const showSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 4000);
  };
  const msgOf = (data, fallback) => {
    const m = data?.message;
    return (Array.isArray(m) ? m[0] : m) || fallback;
  };

  const handleSubgroupAiAnalysis = (subgroupName, studentList, subgroupLabelId) => {
    setSelectedSubgroupForAi({ name: subgroupName, students: studentList || [], labelId: subgroupLabelId });
    setAiAnalysisStudents(studentList || []);
    setIsAiAnalysisModalOpen(true);
  };

  const fetchLabels = useCallback(() => {
    if (!centerId || !userId) return;
    getRequest("/lable-list", { user_id: userId, center_id: centerId }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setLabels(res.data.map((l) => ({ id: l.label_id, name: l.label_name })));
      }
    });
  }, [userId, centerId]);

  const fetchStudents = useCallback(
    (pageNum = 1) => {
      if (!centerId || !userId) return;
      setIsLoading(true);
      const payload = {
        user_id: userId,
        page_no: pageNum,
        rowSelected: limit,
        center_id: centerId,
        label_id: selectedLabel === "All" || selectedLabel === "un-categorized" ? "" : selectedLabel,
        search_text: searchQuery,
        ...(selectedLabel === "un-categorized" && { categroy: "un-categorized" }),
      };

      getRequest("/student-list", payload, (response) => {
        const res = response?.data;
        if (res && res.code === 200) {
          const rawData = Array.isArray(res.data) ? res.data : res.data && Array.isArray(res.data.data) ? res.data.data : [];
          const mapped = rawData.map((s) => ({
            id: s.user_id,
            name: s.name,
            mobile: s.mobile || s.phone || s.mobile_number || "N/A",
            group: s.center_name || "N/A",
            label: s.label_name || "Uncategorized",
            center_id: s.center_id,
            label_id: s.label_id,
            notificationStatus: s.notification_status,
            avatar: s.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=random`,
            activities: s.activities || [],
          }));
          setStudents(mapped);
          const calcTotalPages = res.total_page || 1;
          setTotalPages(calcTotalPages);
          setTotalRecords(res.total ?? res.total_records ?? mapped.length);
          if (pageNum > calcTotalPages && calcTotalPages > 0) {
            setPage(calcTotalPages);
            fetchStudents(calcTotalPages);
          }
        }
        setIsLoading(false);
      });
    },
    [userId, centerId, selectedLabel, searchQuery, limit]
  );

  useEffect(() => {
    fetchLabels();
  }, [fetchLabels]);
  useEffect(() => {
    fetchStudents(1);
    setPage(1);
  }, [fetchStudents]);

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

  const goToPage = (p) => {
    setPage(p);
    fetchStudents(p);
  };

  const handleBulkAssign = () => {
    if (!bulkLabel) return showError("Select a Sub-Group");
    postRequest(
      "/assign-student-center-label",
      { user_id: userId, student_ids: selectedStudents, center_id: centerId, label_id: bulkLabel },
      (res) => {
        const data = res.data;
        if (data?.status === 1) {
          showSuccess(msgOf(data, "Students assigned successfully"));
          setIsBulkAssignOpen(false);
          setBulkLabel("");
          setSelectedStudents([]);
          fetchStudents(1);
          setPage(1);
        } else {
          showError(msgOf(data, "Failed to assign students"));
        }
      }
    );
  };

  const handleExport = async ({ duration, startDate, endDate, format }) => {
    if (duration === "custom" && (!startDate || !endDate)) return showError("Please select both start and end dates");
    showSuccess("Preparing export file...");
    try {
      const res = await postRequest("/export-bulk-student-reports", {
        user_id: userId,
        center_id: centerId,
        label_id: selectedLabel === "All" || selectedLabel === "un-categorized" ? "" : selectedLabel,
        filter: duration === "all" ? "all" : duration === "custom" ? "custom" : duration,
        start_date: startDate,
        end_date: endDate,
        ...(selectedStudents.length > 0 && { student_ids: selectedStudents }),
      });
      const data = res?.data;
      if (data?.status === 1 && Array.isArray(data.data)) {
        if (data.data.length === 0) return showError("No data available to export for the selected filters.");
        setIsDownloadModalOpen(false);
        const res = await exportReport(data.data, { format, startDate, endDate });
        showSuccess(exportSuccessMessage(res));
      } else {
        showError(msgOf(data, "Export failed: Unable to fetch report data."));
      }
    } catch (e) {
      showError("Export failed: Unable to fetch data from server.");
    }
  };

  const handleRemoveFromSubGroup = () => {
    if (selectedStudents.length === 0) return showError("Select students first");
    postRequest(
      "/assign-student-center-label",
      { user_id: userId, center_id: centerId, student_ids: selectedStudents, label_id: "0" },
      (res) => {
        const data = res.data;
        setIsRemoveFromSubGroupConfirmOpen(false);
        if (data?.status === 1) {
          showSuccess("Students removed from sub-group");
          setSelectedStudents([]);
          fetchStudents(1);
          setPage(1);
        } else {
          showError(msgOf(data, "Failed to remove from sub-group"));
        }
      }
    );
  };

  const handleBulkRemoveFromGroup = () => {
    if (selectedStudents.length === 0) return showError("Select students first");
    postRequest("/assign-student-center-label", { user_id: userId, center_id: 0, student_ids: selectedStudents }, (res) => {
      const data = res.data;
      setIsBulkRemoveFromGroupConfirmOpen(false);
      if (data?.status === 1) {
        showSuccess("Students removed from group");
        setSelectedStudents([]);
        fetchStudents(1);
        setPage(1);
      } else {
        showError(msgOf(data, "Failed to remove from group"));
      }
    });
  };

  const openAddMemberModal = () => {
    setIsAddMemberModalOpen(true);
    setIsFetchingUncategorized(true);
    setUncategorizedStudents([]);
    setSelectedUncategorized([]);
    // Loads EVERY uncategorised student, page by page (server reads page size from `rowSelected`).
    const PAGE_SIZE = 100;
    const MAX_PAGES = 100;
    const seen = new Set();
    const all = [];
    const loadPage = (pageNo) => {
      getRequest("/student-list", { user_id: userId, page_no: pageNo, rowSelected: PAGE_SIZE, categroy: "un-categorized" }, (response) => {
        const res = response.data;
        if (res?.status === 1 || res?.code === 200) {
          const rows = Array.isArray(res.data) ? res.data : [];
          rows.forEach((row) => {
            if (!seen.has(row.user_id)) {
              seen.add(row.user_id);
              all.push(row);
            }
          });
          const totalPages = Number(res.total_page) || 1;
          if (pageNo < totalPages && pageNo < MAX_PAGES && rows.length > 0) {
            loadPage(pageNo + 1);
            return;
          }
        } else if (all.length === 0) {
          showError(res?.message || "Could not load unassigned mentees");
        }
        setUncategorizedStudents(all);
        setIsFetchingUncategorized(false);
      });
    };
    loadPage(1);
  };

  const handleAssignNewMembers = () => {
    if (selectedUncategorized.length === 0) return showError("Select students first");
    postRequest("/assign-student-center-label", { user_id: userId, center_id: centerId, student_ids: selectedUncategorized }, (res) => {
      if (res.data?.status === 1) {
        showSuccess("Students added to group successfully");
        setIsAddMemberModalOpen(false);
        setSelectedUncategorized([]);
        fetchStudents(1);
        setPage(1);
      } else {
        showError(msgOf(res.data, "Failed to add students"));
      }
    });
  };

  const handleToggleNotifications = (enable) => {
    postRequest(
      "/toggle-mentee-notification",
      { user_id: userId, student_ids: selectedStudents, status: enable ? 1 : 0 },
      (res) => {
        const data = res.data;
        if (data?.status === 1) {
          showSuccess(data.message || `Notifications ${enable ? "enabled" : "disabled"} successfully`);
          setStudents((prev) => prev.map((s) => (selectedStudents.includes(s.id) ? { ...s, notificationStatus: enable ? 1 : 0 } : s)));
          setIsNotificationModalOpen(false);
          setSelectedStudents([]);
        } else {
          showError(data?.message || "Failed to update notification settings");
        }
      }
    );
  };

  const handleSingleAssign = () => {
    if (!editLabel) return showError("Select a Sub-Group");
    postRequest(
      "/assign-student-center-label",
      { user_id: userId, student_ids: [editingStudent.id], center_id: centerId, label_id: editLabel },
      (res) => {
        const data = res.data;
        if (data?.status === 1) {
          showSuccess(msgOf(data, "Student updated successfully"));
          setEditingStudent(null);
          fetchStudents(1);
          setPage(1);
        } else {
          showError(msgOf(data, "Failed to update student"));
        }
      }
    );
  };

  const handleAddLabel = () => {
    const trimmed = newLabelName.trim();
    if (!trimmed) return showError("Sub-Group name is required");
    if (labels.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      return showError("Sub-Group name already exists in this group");
    }
    postRequest("/add-lable", { user_id: userId, center_id: centerId, lable_name: trimmed }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Sub-Group added successfully");
        fetchLabels();
        setIsLabelPopupOpen(false);
        setNewLabelName("");
      } else {
        showError("Failed to add Sub-Group");
      }
    });
  };

  const removeSingleFromSubgroup = () => {
    const id = studentToRemoveFromSubgroup.id;
    setStudentToRemoveFromSubgroup(null);
    postRequest("/assign-student-center-label", { user_id: userId, center_id: centerId, label_id: "0", student_ids: [id] }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Student removed from sub-group");
        fetchStudents(page);
      } else {
        showError(data?.message || "Failed to remove student");
      }
    });
  };

  const removeSingleFromGroup = () => {
    const id = studentToRemove.id;
    setStudentToRemove(null);
    postRequest("/assign-student-center-label", { user_id: userId, center_id: 0, student_ids: [id] }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Student removed from group");
        fetchStudents(page);
      } else {
        showError(data?.message || "Failed to remove student");
      }
    });
  };

  const submitRenameGroup = () => {
    if (!renameInput.trim()) return showError("Group name cannot be empty");
    postRequest("/edit-center", { user_id: userId, center_id: centerId, name: renameInput.trim() }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Group renamed successfully");
        setIsRenameModalOpen(false);
        setGroupName(renameInput.trim());
      } else {
        showError(data?.message || "Failed to rename group");
      }
    });
  };

  const submitDeleteGroup = () => {
    setIsDeleteGroupConfirmOpen(false);
    deleteRequest("/delete-center", { user_id: userId, center_id: centerId }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Group deleted successfully");
        setTimeout(() => router.back(), 1500);
      } else {
        showError(data?.message || "Failed to delete group");
      }
    });
  };

  const submitRenameSubgroup = () => {
    if (!renameSubgroupInput.trim()) return showError("Sub-Group name is required");
    postRequest("/edit-lable", { user_id: userId, label_id: actionMenuSubgroup.id, lable_name: renameSubgroupInput.trim() }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Sub-group renamed successfully");
        setIsRenameSubgroupModalOpen(false);
        setActionMenuSubgroup(null);
        fetchLabels();
        fetchStudents(page);
      } else {
        showError(data?.message || "Failed to rename sub-group");
      }
    });
  };

  const submitDeleteSubgroup = () => {
    const target = actionMenuSubgroup;
    setIsDeleteSubgroupConfirmOpen(false);
    setActionMenuSubgroup(null);
    postRequest("/delete-lable", { user_id: userId, label_id: target.id }, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess("Sub-group deleted successfully");
        fetchLabels();
        fetchStudents(page);
      } else {
        showError(
          (data?.message || "Failed to delete sub-group") +
            (data?.error_detail ? ` — ${data.error_detail}` : data?.error_code ? ` (${data.error_code})` : "")
        );
      }
    });
  };

  const groupedStudents = useMemo(() => {
    const groups = {};
    students.forEach((student) => {
      const name = student.label || "Uncategorized";
      const key = name.trim().toLowerCase();
      if (!groups[key]) {
        const matching = labels.find((l) => l.name === name);
        groups[key] = { labelId: matching ? matching.id : student.label_id, labelName: name, students: [] };
      }
      groups[key].students.push(student);
    });
    return Object.entries(groups).sort((a, b) => {
      if (a[0] === "uncategorized") return 1;
      if (b[0] === "uncategorized") return -1;
      return a[1].labelName.localeCompare(b[1].labelName);
    });
  }, [students, labels]);

  const labelOptions = [
    { value: "All", label: "All Sub-Groups" },
    { value: "un-categorized", label: "Uncategorized" },
    ...labels.map((l) => ({ value: l.id, label: l.name })),
  ];
  const currentLabelName = labelOptions.find((o) => String(o.value) === String(selectedLabel))?.label || "All Sub-Groups";

  const barBtn = {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  };

  // Only one RN Modal may be visible at a time on iOS -> gate dependent sheets.
  const subgroupMenuVisible = !!actionMenuSubgroup && !isRenameSubgroupModalOpen && !isDeleteSubgroupConfirmOpen;

  return (
    <Screen edges={["top"]} className="bg-white">
      <View className="flex-1 bg-white">
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pt-2 pb-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 items-center justify-center bg-white border border-gray-300 rounded-xl"
          >
            <Icon name="arrow_back" size={20} color="#2563eb" />
          </Pressable>
          <Text className="flex-1 px-3 text-center font-sans-extrabold text-[18px] text-[#0f172a]" style={{ textTransform: "uppercase" }} numberOfLines={1}>
            {groupName}
          </Text>
          <View className="flex-row items-center gap-2">
            <Pressable onPress={() => setIsDownloadModalOpen(true)} className="px-3 h-10 items-center justify-center bg-white border border-gray-300 rounded-xl">
              <Text className="font-sans-bold text-[13px] text-blue-600">Export</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setRenameInput(groupName || "");
                setIsGroupActionMenuOpen(true);
              }}
              className="px-3 h-10 items-center justify-center bg-white border border-gray-300 rounded-xl"
            >
              <Text className="font-sans-bold text-[13px] text-blue-600">Edit</Text>
            </Pressable>
          </View>
        </View>

        <Toasts error={errorMessage} success={successMessage} />

        <ScrollView
          contentContainerStyle={{ paddingBottom: selectedStudents.length > 0 ? 400 : 130 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Search + filter */}
          <View className="px-6 mb-4 flex-row gap-3">
            <TextInput
              placeholder="Search mentees..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              className="flex-1 bg-white border border-gray-300 rounded-2xl text-[15px] text-gray-900"
              style={{ paddingVertical: 12, paddingHorizontal: 18 }}
            />
            <Pressable
              onPress={() => setLabelPickerOpen(true)}
              className="flex-row items-center justify-between bg-white border border-gray-300 rounded-2xl px-3"
              style={{ width: 140 }}
            >
              <Text numberOfLines={1} className="flex-1 font-sans-bold text-[13px] text-gray-900">
                {currentLabelName}
              </Text>
              <Icon name="arrow_drop_down" size={18} color="#6b7280" />
            </Pressable>
          </View>

          {/* Add Sub-Group */}
          <View className="px-6 mb-6">
            <Pressable
              onPress={() => setIsLabelPopupOpen(true)}
              className="flex-row items-center justify-center gap-2 rounded-2xl bg-white"
              style={{ paddingVertical: 14, borderWidth: 2, borderStyle: "dashed", borderColor: "#bfdbfe" }}
            >
              <Icon name="add" size={20} color="#1d4ed8" />
              <Text className="font-sans-bold text-blue-700">Add Sub-Group</Text>
            </Pressable>
          </View>

          {isLoading && students.length === 0 && <ActivityIndicator color={COLORS.primary} style={{ paddingVertical: 24 }} />}

          {/* Sub-group sections */}
          <View className="px-6" style={{ gap: 24 }}>
            {groupedStudents.map(([key, groupData]) => (
              <View key={key} className="bg-white rounded-2xl border border-gray-300 overflow-hidden">
                <View className="flex-row items-center justify-between p-4 border-b border-gray-50 bg-gray-50/50">
                  <View className="flex-row items-center gap-2 flex-1">
                    <View style={{ width: 6, height: 24, borderRadius: 3, backgroundColor: "#3b82f6" }} />
                    <Text numberOfLines={1} className="flex-1 font-sans-extrabold text-[16px] text-blue-900" style={{ textTransform: "uppercase" }}>
                      {groupData.labelName}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    <Pressable
                      onPress={() => handleSubgroupAiAnalysis(groupData.labelName, groupData.students, groupData.labelId)}
                      className="h-8 px-3 rounded-lg border border-purple-400 flex-row items-center gap-1.5 bg-white"
                    >
                      <Icon name="bolt" size={14} color="#9333ea" />
                      <Text className="font-sans-bold text-[13px] text-purple-600">AI</Text>
                    </Pressable>
                    {groupData.labelName !== "N/A" && groupData.labelName !== "Uncategorized" && (
                      <Pressable
                        onPress={() => setActionMenuSubgroup({ id: groupData.labelId, name: groupData.labelName })}
                        className="h-8 px-4 rounded-lg border border-gray-300 items-center justify-center bg-white"
                      >
                        <Text className="text-[14px] text-blue-500">Edit</Text>
                      </Pressable>
                    )}
                  </View>
                </View>

                <View className="p-2">
                  {groupData.students.map((student, index) => {
                    const isSel = selectedStudents.includes(student.id);
                    return (
                      <View key={student.id} className="flex-row items-center p-3 rounded-xl">
                        <Text className="w-6 text-[12px] font-sans-bold text-gray-400 text-center">{index + 1}</Text>
                        <Pressable
                          onPress={() => router.push(`/counsellor/mentee/${student.id}`)}
                          className="flex-1 flex-row items-center gap-3 ml-1"
                        >
                          <Image source={{ uri: student.avatar }} style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: "#d1d5db" }} />
                          <View className="flex-1 flex-row items-center gap-2">
                            <Text numberOfLines={1} className="font-sans-bold text-[15px] text-gray-900 flex-shrink">
                              {student.name}
                            </Text>
                            {student.notificationStatus === 1 && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#3b82f6" }} />}
                          </View>
                        </Pressable>
                        <View className="flex-row items-center gap-1">
                          <Pressable onPress={() => router.push(`/counsellor/mentee/${student.id}`)} className="w-8 h-8 items-center justify-center">
                            <Icon name="visibility" size={18} color="#9ca3af" />
                          </Pressable>
                          <Pressable onPress={() => setActionMenuStudent(student)} className="w-8 h-8 items-center justify-center">
                            <Icon name="edit" size={18} color="#9ca3af" />
                          </Pressable>
                          <Pressable
                            onPress={() => toggleStudent(student.id)}
                            hitSlop={6}
                            className="ml-2 w-5 h-5 rounded-full border-2 items-center justify-center"
                            style={{ borderColor: isSel ? "#2563eb" : "#d1d5db", backgroundColor: isSel ? "#2563eb" : "transparent" }}
                          >
                            {isSel && <Icon name="check" size={12} color="#fff" />}
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>

          {/* Pagination */}
          {(totalPages > 1 || students.length > 0) && (
            <View className="mx-6 mt-4 mb-2 px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl" style={{ gap: 12 }}>
              <View className="flex-row justify-between items-center">
                <Text className="text-xs font-sans-bold text-slate-500">
                  {totalRecords > 0
                    ? `Showing ${Math.min((page - 1) * limit + 1, totalRecords)}-${Math.min(page * limit, totalRecords)} of ${totalRecords} mentees`
                    : "No mentees"}
                </Text>
                <Text className="text-xs font-sans-bold text-slate-500">
                  Page {page} of {totalPages}
                </Text>
              </View>
              <View className="flex-row justify-between items-center" style={{ gap: 8 }}>
                <Pressable
                  onPress={() => goToPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 bg-blue-600 rounded-xl"
                  style={{ opacity: page === 1 ? 0.4 : 1 }}
                >
                  <Text className="text-white font-sans-bold text-xs">← Previous</Text>
                </Pressable>
                <Pressable onPress={() => setLimitPickerOpen(true)} className="bg-white border border-slate-300 rounded-xl px-3 py-1.5">
                  <Text className="font-sans-bold text-[12px] text-slate-800">{limit} / page</Text>
                </Pressable>
                <Pressable
                  onPress={() => goToPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages || totalPages === 0}
                  className="px-4 py-2 bg-blue-600 rounded-xl"
                  style={{ opacity: page === totalPages || totalPages === 0 ? 0.4 : 1 }}
                >
                  <Text className="text-white font-sans-bold text-xs">Next →</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Add New Member */}
          <View className="px-6 mt-3 mb-8">
            <Pressable
              onPress={openAddMemberModal}
              className="flex-row items-center justify-center gap-2 rounded-2xl bg-blue-900"
              style={{ paddingVertical: 16, borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.8)" }}
            >
              <Icon name="add" size={20} color="#fff" />
              <Text className="font-sans-bold text-[14px] text-white">Add New Member</Text>
            </Pressable>
          </View>
        </ScrollView>

        {/* Selection bar */}
        {selectedStudents.length > 0 && (
          <View className="absolute left-0 right-0 px-4" style={{ bottom: 96 }}>
            <View className="rounded-[32px] overflow-hidden" style={{ backgroundColor: "#0f172a", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" }}>
              <View style={{ height: 4, backgroundColor: "#6366f1" }} />
              <View className="items-center pt-3 pb-1">
                <View style={{ width: 40, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.3)" }} />
              </View>
              <View className="px-5 pb-5 pt-2" style={{ gap: 12 }}>
                <View className="flex-row justify-between items-center px-1">
                  <View className="flex-row items-center gap-2">
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#34d399" }} />
                    <Text className="font-sans-extrabold text-[15px] text-white">
                      Selected: {selectedStudents.length} {selectedStudents.length === 1 ? "Student" : "Students"}
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedStudents([])} className="w-8 h-8 rounded-full items-center justify-center" style={{ backgroundColor: "rgba(255,255,255,0.1)" }}>
                    <Icon name="close" size={16} color="#fff" />
                  </Pressable>
                </View>
                <View className="flex-row" style={{ gap: 12 }}>
                  <Pressable
                    onPress={() => {
                      setSelectedSubgroupForAi(null);
                      setAiAnalysisStudents(students.filter((s) => selectedStudents.includes(s.id)));
                      setIsAiAnalysisModalOpen(true);
                    }}
                    style={{ ...barBtn, backgroundColor: "#7c3aed", borderColor: "rgba(167,139,250,0.4)" }}
                  >
                    <Icon name="bolt" size={16} color="#ddd6fe" />
                    <Text className="font-sans-extrabold text-[13px] text-white">AI Analysis</Text>
                  </Pressable>
                  <Pressable onPress={() => setIsNotificationModalOpen(true)} style={barBtn}>
                    <Icon name="notifications" size={16} color="#93c5fd" />
                    <Text className="font-sans-extrabold text-[13px] text-white">Alerts</Text>
                  </Pressable>
                </View>
                <View className="flex-row" style={{ gap: 12 }}>
                  <Pressable onPress={() => setIsBulkAssignOpen(true)} style={barBtn}>
                    <Icon name="person_add" size={16} color="#6ee7b7" />
                    <Text className="font-sans-extrabold text-[13px] text-white">Sub-Group</Text>
                  </Pressable>
                  <Pressable onPress={() => setIsDownloadModalOpen(true)} style={barBtn}>
                    <Icon name="ios_share" size={16} color="#7dd3fc" />
                    <Text className="font-sans-extrabold text-[13px] text-white">Export</Text>
                  </Pressable>
                </View>
                <Pressable
                  onPress={() => setIsBulkRemoveActionMenuOpen(true)}
                  className="flex-row items-center justify-center gap-2 rounded-2xl"
                  style={{ paddingVertical: 12, backgroundColor: "rgba(244,63,94,0.2)", borderWidth: 1, borderColor: "rgba(244,63,94,0.3)" }}
                >
                  <Icon name="delete" size={16} color="#fb7185" />
                  <Text className="font-sans-extrabold text-[13px]" style={{ color: "#fecdd3" }}>
                    Remove Selected
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}

        <BottomNav role="counsellor" />
      </View>

      {/* Filter + page-size pickers */}
      <OptionSheet
        visible={labelPickerOpen}
        title="Filter Sub-Group"
        options={labelOptions}
        value={selectedLabel}
        onClose={() => setLabelPickerOpen(false)}
        onSelect={(v) => {
          setSelectedLabel(v);
          setLabelPickerOpen(false);
        }}
      />
      <OptionSheet
        visible={limitPickerOpen}
        title="Mentees per page"
        options={PAGE_SIZES.map((n) => ({ value: n, label: `${n} / page` }))}
        value={limit}
        onClose={() => setLimitPickerOpen(false)}
        onSelect={(v) => {
          setLimit(Number(v));
          setPage(1);
          setLimitPickerOpen(false);
        }}
      />

      {/* Add sub-group */}
      <TextPromptSheet
        visible={isLabelPopupOpen}
        title="Add New Sub-Group"
        subtitle="Create a new sub-group for mentees"
        value={newLabelName}
        onChange={setNewLabelName}
        placeholder="Enter Sub-Group name"
        submitLabel="Create Sub-Group"
        onSubmit={handleAddLabel}
        onClose={() => setIsLabelPopupOpen(false)}
      />

      {/* Group edit menu / rename / delete */}
      <ActionSheet
        visible={isGroupActionMenuOpen}
        onClose={() => setIsGroupActionMenuOpen(false)}
        items={[
          {
            key: "rename",
            label: "Rename Group",
            sub: "Change the group name",
            icon: "edit",
            onPress: () => {
              setIsGroupActionMenuOpen(false);
              setIsRenameModalOpen(true);
            },
          },
          {
            key: "delete",
            label: "Delete Group",
            sub: "Permanently delete this group",
            icon: "delete",
            destructive: true,
            onPress: () => {
              setIsGroupActionMenuOpen(false);
              setIsDeleteGroupConfirmOpen(true);
            },
          },
        ]}
      />
      <TextPromptSheet
        visible={isRenameModalOpen}
        title="Rename Group"
        subtitle="Enter a new name for the group"
        value={renameInput}
        onChange={setRenameInput}
        placeholder="Group Name"
        submitLabel="Save"
        onSubmit={submitRenameGroup}
        onClose={() => setIsRenameModalOpen(false)}
      />
      <ConfirmDialog
        isOpen={isDeleteGroupConfirmOpen}
        title="Delete Group"
        message={`Are you sure you want to permanently delete ${String(groupName).toUpperCase()}? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={submitDeleteGroup}
        onCancel={() => setIsDeleteGroupConfirmOpen(false)}
      />

      {/* Subgroup edit menu / rename / delete */}
      <ActionSheet
        visible={subgroupMenuVisible}
        onClose={() => setActionMenuSubgroup(null)}
        title={actionMenuSubgroup?.name}
        items={[
          {
            key: "rename",
            label: "Rename Sub-Group",
            icon: "edit",
            onPress: () => {
              setRenameSubgroupInput(actionMenuSubgroup?.name || "");
              setIsRenameSubgroupModalOpen(true);
            },
          },
          {
            key: "delete",
            label: "Delete Sub-Group",
            icon: "delete",
            destructive: true,
            onPress: () => setIsDeleteSubgroupConfirmOpen(true),
          },
        ]}
      />
      <TextPromptSheet
        visible={isRenameSubgroupModalOpen && !!actionMenuSubgroup}
        title="Rename Sub-Group"
        subtitle="Enter a new name for the sub-group"
        value={renameSubgroupInput}
        onChange={setRenameSubgroupInput}
        placeholder="Sub-Group Name"
        submitLabel="Save"
        onSubmit={submitRenameSubgroup}
        onClose={() => {
          setIsRenameSubgroupModalOpen(false);
          setActionMenuSubgroup(null);
        }}
      />
      <ConfirmDialog
        isOpen={isDeleteSubgroupConfirmOpen && !!actionMenuSubgroup}
        title="Delete Sub-Group"
        message={`Are you sure you want to delete ${actionMenuSubgroup?.name || "this sub-group"}? Its members move to Uncategorized.`}
        confirmLabel="Delete"
        onConfirm={submitDeleteSubgroup}
        onCancel={() => {
          setIsDeleteSubgroupConfirmOpen(false);
          setActionMenuSubgroup(null);
        }}
      />

      {/* Notifications (bulk) */}
      <BottomSheet visible={isNotificationModalOpen} onClose={() => setIsNotificationModalOpen(false)}>
        <View style={{ width: 64, height: 64, borderRadius: 24, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center" }}>
          <Icon name="notifications" size={32} color="#2563eb" />
        </View>
        <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.onSurface }}>Performance Alerts</Text>
        <Text style={{ fontSize: 15, color: COLORS.outline, fontWeight: "600", lineHeight: 22 }}>
          Receive push notifications when these {selectedStudents.length} students miss their sadhana or fall below their target average.
        </Text>
        <Pressable
          onPress={() => handleToggleNotifications(true)}
          style={{ backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center" }}
        >
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Enable Notifications</Text>
        </Pressable>
        <Pressable onPress={() => handleToggleNotifications(false)} style={{ backgroundColor: "#f8fafc", borderRadius: 16, paddingVertical: 16, alignItems: "center" }}>
          <Text style={{ color: COLORS.onSurface, fontWeight: "800", fontSize: 15 }}>Disable Notifications</Text>
        </Pressable>
        <Pressable onPress={() => setIsNotificationModalOpen(false)} style={{ paddingVertical: 8, alignItems: "center" }}>
          <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Maybe Later</Text>
        </Pressable>
      </BottomSheet>

      {/* Move students (bulk) */}
      <BottomSheet visible={isBulkAssignOpen} onClose={() => setIsBulkAssignOpen(false)}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.onSurface }}>Move Students</Text>
          <Text style={{ fontSize: 13, color: COLORS.outline, fontWeight: "700", marginTop: 4 }}>
            Update labels for {selectedStudents.length} students
          </Text>
        </View>
        <SelectField
          label="Sub-Group"
          value={bulkLabel}
          placeholder="Select Sub-Group"
          options={[{ value: "", label: "Select Sub-Group" }, ...labels.map((l) => ({ value: l.id, label: l.name }))]}
          onChange={setBulkLabel}
        />
        <Pressable onPress={handleBulkAssign} style={{ backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Confirm Move</Text>
        </Pressable>
        <Pressable onPress={() => setIsBulkAssignOpen(false)} style={{ paddingVertical: 8, alignItems: "center" }}>
          <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Cancel</Text>
        </Pressable>
      </BottomSheet>

      {/* Per-student menu */}
      <ActionSheet
        visible={!!actionMenuStudent}
        onClose={() => setActionMenuStudent(null)}
        items={[
          {
            key: "move",
            label: "Update Sub-Group",
            sub: "Move to a different sub-group",
            icon: "sell",
            onPress: () => {
              const s = actionMenuStudent;
              setActionMenuStudent(null);
              setEditingStudent(s);
              setEditLabel(s.label_id);
            },
          },
          {
            key: "rmsub",
            label: "Remove from Sub-Group",
            sub: "Remove this member From Sub-Group",
            icon: "delete",
            destructive: true,
            onPress: () => {
              const s = actionMenuStudent;
              setActionMenuStudent(null);
              setStudentToRemoveFromSubgroup(s);
            },
          },
          {
            key: "rmgrp",
            label: "Remove from Group",
            sub: "Remove this member Entirely",
            icon: "delete",
            destructive: true,
            onPress: () => {
              const s = actionMenuStudent;
              setActionMenuStudent(null);
              setStudentToRemove(s);
            },
          },
        ]}
      />

      {/* Change sub-group (single) */}
      <BottomSheet visible={!!editingStudent} onClose={() => setEditingStudent(null)}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.onSurface }}>{editingStudent?.name}</Text>
          <Text style={{ fontSize: 13, color: COLORS.outline, fontWeight: "700", marginTop: 4 }}>Change Sub-Group within Group</Text>
        </View>
        <SelectField
          label="Sub-Group"
          value={editLabel}
          placeholder="Select Sub-Group"
          options={[{ value: "", label: "Select Sub-Group" }, ...labels.map((l) => ({ value: l.id, label: l.name }))]}
          onChange={setEditLabel}
        />
        <Pressable onPress={handleSingleAssign} style={{ backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Update Sub-Group</Text>
        </Pressable>
        <Pressable onPress={() => setEditingStudent(null)} style={{ paddingVertical: 8, alignItems: "center" }}>
          <Text style={{ color: COLORS.outline, fontWeight: "700" }}>Cancel</Text>
        </Pressable>
      </BottomSheet>

      {/* Bulk remove menu + confirms */}
      <ActionSheet
        visible={isBulkRemoveActionMenuOpen}
        onClose={() => setIsBulkRemoveActionMenuOpen(false)}
        items={[
          {
            key: "sub",
            label: "Remove from Sub-Group",
            sub: "Move to Uncategorized",
            icon: "delete",
            destructive: true,
            onPress: () => {
              setIsBulkRemoveActionMenuOpen(false);
              setIsRemoveFromSubGroupConfirmOpen(true);
            },
          },
          {
            key: "grp",
            label: "Remove from Group",
            sub: "Remove selected members entirely",
            icon: "delete",
            destructive: true,
            onPress: () => {
              setIsBulkRemoveActionMenuOpen(false);
              setIsBulkRemoveFromGroupConfirmOpen(true);
            },
          },
        ]}
      />
      <ConfirmDialog
        isOpen={isRemoveFromSubGroupConfirmOpen}
        title="Remove Students"
        message={`Are you sure you want to remove ${selectedStudents.length} selected student(s) from their sub-group(s)?`}
        confirmLabel="Remove"
        onConfirm={handleRemoveFromSubGroup}
        onCancel={() => setIsRemoveFromSubGroupConfirmOpen(false)}
      />
      <ConfirmDialog
        isOpen={isBulkRemoveFromGroupConfirmOpen}
        title="Remove Students"
        message={`Are you sure you want to remove ${selectedStudents.length} selected student(s) from this group entirely?`}
        confirmLabel="Remove"
        onConfirm={handleBulkRemoveFromGroup}
        onCancel={() => setIsBulkRemoveFromGroupConfirmOpen(false)}
      />
      <ConfirmDialog
        isOpen={!!studentToRemoveFromSubgroup}
        title="Remove Member"
        message={`Are you sure you want to remove ${studentToRemoveFromSubgroup?.name || ""} from this sub-group?`}
        confirmLabel="Remove"
        onConfirm={removeSingleFromSubgroup}
        onCancel={() => setStudentToRemoveFromSubgroup(null)}
      />
      <ConfirmDialog
        isOpen={!!studentToRemove}
        title="Remove Member"
        message={`Are you sure you want to remove ${studentToRemove?.name || ""} from this group? This action cannot be undone.`}
        confirmLabel="Remove"
        onConfirm={removeSingleFromGroup}
        onCancel={() => setStudentToRemove(null)}
      />

      {/* Add members from uncategorized */}
      <Modal visible={isAddMemberModalOpen} transparent animationType="fade" onRequestClose={() => setIsAddMemberModalOpen(false)}>
        <Pressable
          onPress={() => setIsAddMemberModalOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.6)", justifyContent: "center", padding: 16 }}
        >
          <Pressable onPress={() => {}} style={{ backgroundColor: "#fff", borderRadius: 32, padding: 24, maxHeight: "80%" }}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface, marginBottom: 4 }}>Add Members to Group</Text>
            {!isFetchingUncategorized && uncategorizedStudents.length > 0 && (
              <Text style={{ fontSize: 12, color: COLORS.outline, marginBottom: 12 }}>
                {uncategorizedStudents.length} unassigned mentees · {selectedUncategorized.length} selected
              </Text>
            )}
            <ScrollView style={{ minHeight: 200 }}>
              {isFetchingUncategorized ? (
                <ActivityIndicator color={COLORS.primary} style={{ paddingVertical: 32 }} />
              ) : uncategorizedStudents.length === 0 ? (
                <Text style={{ textAlign: "center", color: COLORS.outline, paddingVertical: 32 }}>No uncategorized students found</Text>
              ) : (
                uncategorizedStudents.map((student) => {
                  const sel = selectedUncategorized.includes(student.user_id);
                  return (
                    <Pressable
                      key={student.user_id}
                      onPress={() =>
                        setSelectedUncategorized((prev) =>
                          prev.includes(student.user_id) ? prev.filter((x) => x !== student.user_id) : [...prev, student.user_id]
                        )
                      }
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: sel ? "#bfdbfe" : "#f3f4f6", backgroundColor: sel ? "#eff6ff" : "#fff", marginBottom: 8 }}
                    >
                      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: sel ? "#2563eb" : "#d1d5db", backgroundColor: sel ? "#2563eb" : "transparent", alignItems: "center", justifyContent: "center" }}>
                        {sel && <Icon name="check" size={12} color="#fff" />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontWeight: "700", fontSize: 14, color: COLORS.onSurface }}>
                          {student.name}
                        </Text>
                        <Text style={{ fontSize: 12, color: "#6b7280" }}>{student.mobile}</Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 16, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: "#e5e7eb" }}>
              <Pressable onPress={() => setIsAddMemberModalOpen(false)} style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: "#f8fafc", alignItems: "center" }}>
                <Text style={{ fontWeight: "700", color: "#374151" }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleAssignNewMembers}
                disabled={selectedUncategorized.length === 0}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: "#2563eb", alignItems: "center", opacity: selectedUncategorized.length === 0 ? 0.5 : 1 }}
              >
                <Text style={{ fontWeight: "700", color: "#fff" }}>Add ({selectedUncategorized.length})</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* AI analysis (shared ChatGPT hand-off) */}
      <AiDateFilterModal
        isOpen={isAiAnalysisModalOpen}
        onClose={() => {
          setIsAiAnalysisModalOpen(false);
          setSelectedSubgroupForAi(null);
          setAiAnalysisStudents([]);
        }}
        title={
          selectedSubgroupForAi
            ? `AI Analysis: ${selectedSubgroupForAi.name}`
            : aiAnalysisStudents.length > 0
            ? `AI Analysis (${aiAnalysisStudents.length} Mentees)`
            : "Group Mentees AI Analysis"
        }
        subtitle={
          selectedSubgroupForAi
            ? `Select date window for subgroup "${selectedSubgroupForAi.name}"`
            : "Select date window to generate ChatGPT prompt"
        }
        strategy="BULK_MENTEES"
        entityParams={{
          // Whole subgroup: server selects ALL its students (the screen only shows the current page).
          studentIds:
            selectedSubgroupForAi && selectedSubgroupForAi.labelId && centerId
              ? []
              : aiAnalysisStudents.map((s) => s.id || s.user_id).filter(Boolean),
          centerId,
          labelId: selectedSubgroupForAi ? selectedSubgroupForAi.labelId : undefined,
          fallbackStudents: aiAnalysisStudents,
          userId,
          contextName: selectedSubgroupForAi ? `Subgroup "${selectedSubgroupForAi.name}" Analysis` : "Group Mentees Analysis",
        }}
      />

      <ExportSheet
        visible={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        title={selectedStudents.length > 0 ? `Export ${selectedStudents.length} Students` : `Export ${groupName}`}
        subtitle="Choose a duration"
        durations={["7", "30", "90", "all", "custom"]}
        onExport={handleExport}
      />
    </Screen>
  );
}

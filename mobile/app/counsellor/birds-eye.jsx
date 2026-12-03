import React, { useState, useEffect, useMemo, useCallback } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Modal, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import BulkMenteeActions from "../../src/components/BulkMenteeActions";
import { postRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";
import {
  analyzeBirdsEyeStudents,
  getPreviousCompletedWeekRange,
  countPeriodDays,
  formatDateRangeShort,
} from "../../src/utils/birdsEyeAnalytics";

const STATUS_STYLES = {
  green: { bg: "#ecfdf5", border: "#d1fae5", dot: "#10b981", text: "#047857" },
  amber: { bg: "#fffbeb", border: "#fef3c7", dot: "#f59e0b", text: "#b45309" },
  red: { bg: "#fef2f2", border: "#fee2e2", dot: "#f87171", text: "#dc2626" },
};

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "good", label: "Good" },
  { value: "struggling", label: "Struggling" },
  { value: "no_data", label: "No Data" },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Pill that opens a modal list (replaces <select>)
const PickerPill = ({ value, options, onChange, active }) => {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className="flex-row items-center rounded-full px-4 py-2 mr-2"
        style={{ backgroundColor: active ? "#2563eb" : "#f3f4f6" }}
      >
        <Text className="font-sans-bold text-[12.5px]" style={{ color: active ? "#fff" : "#1f2937" }}>
          {current?.label ?? value}
        </Text>
        <Icon name="expand_more" size={16} color={active ? "#fff" : "#1f2937"} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 justify-center px-8" style={{ backgroundColor: "rgba(15,23,42,0.45)" }} onPress={() => setOpen(false)}>
          <View className="bg-white rounded-2xl p-2" style={{ maxHeight: "70%" }}>
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={o.value}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className="px-4 py-3 rounded-xl"
                  style={{ backgroundColor: o.value === value ? "#eff6ff" : "transparent" }}
                >
                  <Text className="font-sans-bold text-[14px]" style={{ color: o.value === value ? "#2563eb" : "#0f172a" }}>
                    {o.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

// Every row has a tick box: tap the box (or long-press the row) to select / unselect the student for the bulk
// actions. Tapping the rest of the row opens the student's window.
const StudentRow = ({ student, onOpenStudent, selected, onToggle }) => {
  const s = STATUS_STYLES[student.color] || STATUS_STYLES.amber;
  return (
    <Pressable
      onPress={() => onOpenStudent(student)}
      onLongPress={() => onToggle(student.id)}
      delayLongPress={350}
      accessibilityLabel={student.name}
      className="rounded-2xl p-3.5 mb-2 flex-row items-start gap-3"
      style={{ backgroundColor: s.bg, borderWidth: selected ? 2 : 1, borderColor: selected ? "#3b82f6" : s.border }}
    >
      <Pressable
        onPress={() => onToggle(student.id)}
        hitSlop={10}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`Select ${student.name}`}
        className="w-6 h-6 rounded-full items-center justify-center mt-0.5"
        style={{ borderWidth: 2, borderColor: selected ? "#2563eb" : "#d1d5db", backgroundColor: selected ? "#2563eb" : "#fff" }}
      >
        {selected && <Icon name="check" size={16} color="#fff" />}
      </Pressable>
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: s.dot }} />
          <Text className="flex-1 font-sans-bold text-[14px] text-[#0f172a]" numberOfLines={1}>
            {student.name}
          </Text>
        </View>
        <Text className="font-sans-bold text-[12.5px] mt-1" style={{ color: s.text }} numberOfLines={1}>
          {student.statusText}
        </Text>
        <Text className="text-[12px] text-gray-500 mt-1.5" numberOfLines={1}>
          {student.action}
        </Text>
        <Text className="font-sans-bold text-[11px] text-gray-400 mt-1.5">
          Reported {student.loggedDays}/{student.periodDays} days
        </Text>
      </View>
    </Pressable>
  );
};

export default function BirdsEyeView() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [rawRows, setRawRows] = useState([]);

  const defaultWeek = useMemo(() => getPreviousCompletedWeekRange(), []);
  const [startDate, setStartDate] = useState(defaultWeek.startDate);
  const [endDate, setEndDate] = useState(defaultWeek.endDate);
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const [customStartDraft, setCustomStartDraft] = useState(defaultWeek.startDate);
  const [customEndDraft, setCustomEndDraft] = useState(defaultWeek.endDate);

  const [searchQuery, setSearchQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [subgroupFilter, setSubgroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Selected mentees (by id) for the bulk actions: AI Analysis / Notify on WhatsApp / Export
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const [collapsedSubgroups, setCollapsedSubgroups] = useState(() => new Set());

  const periodDays = useMemo(() => countPeriodDays(startDate, endDate), [startDate, endDate]);

  const fetchData = useCallback(() => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);
    setErrorMsg("");
    postRequest(
      "/export-bulk-student-reports",
      {
        user_id: userDetails.user_id,
        filter: "custom",
        start_date: startDate,
        end_date: endDate,
      },
      (response) => {
        setIsLoading(false);
        const data = response?.data;
        if (data?.status === 1 && Array.isArray(data.data)) {
          setRawRows(data.data);
        } else {
          setRawRows([]);
          setErrorMsg("Couldn't load mentee data. Please try again.");
        }
      }
    ).catch(() => {
      setIsLoading(false);
      setRawRows([]);
      setErrorMsg("Couldn't load mentee data. Please try again.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, userDetails?.user_id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const students = useMemo(() => analyzeBirdsEyeStudents(rawRows, periodDays), [rawRows, periodDays]);

  const groupOptions = useMemo(() => {
    const names = new Set(students.map((s) => s.groupName));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const subgroupOptions = useMemo(() => {
    const relevant = groupFilter === "all" ? students : students.filter((s) => s.groupName === groupFilter);
    const names = new Set(relevant.map((s) => s.subgroupName));
    return Array.from(names).sort((a, b) => {
      if (a === "No Subgroup") return 1;
      if (b === "No Subgroup") return -1;
      return a.localeCompare(b);
    });
  }, [students, groupFilter]);

  useEffect(() => {
    if (subgroupFilter !== "all" && !subgroupOptions.includes(subgroupFilter)) {
      setSubgroupFilter("all");
    }
  }, [subgroupOptions, subgroupFilter]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (groupFilter !== "all" && s.groupName !== groupFilter) return false;
      if (subgroupFilter !== "all" && s.subgroupName !== subgroupFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (q && !s.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [students, groupFilter, subgroupFilter, statusFilter, searchQuery]);

  const hierarchy = useMemo(() => {
    const groupsMap = new Map();
    filteredStudents.forEach((s) => {
      if (!groupsMap.has(s.groupName)) groupsMap.set(s.groupName, new Map());
      const subMap = groupsMap.get(s.groupName);
      if (!subMap.has(s.subgroupName)) subMap.set(s.subgroupName, []);
      subMap.get(s.subgroupName).push(s);
    });
    const groupNames = Array.from(groupsMap.keys()).sort((a, b) => {
      if (a === "Unassigned Group") return 1;
      if (b === "Unassigned Group") return -1;
      return a.localeCompare(b);
    });
    return groupNames.map((groupName) => {
      const subMap = groupsMap.get(groupName);
      const subgroupNames = Array.from(subMap.keys()).sort((a, b) => {
        if (a === "No Subgroup") return 1;
        if (b === "No Subgroup") return -1;
        return a.localeCompare(b);
      });
      return {
        groupName,
        subgroups: subgroupNames.map((subgroupName) => ({
          subgroupName,
          students: [...subMap.get(subgroupName)].sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
          ),
        })),
      };
    });
  }, [filteredStudents]);

  const clearSelection = () => setSelectedIds(new Set());
  const toggleSelected = (id) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // "Select all" = everyone currently listed (after the search and Group / Subgroup / Status filters)
  const allShownSelected = filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.has(s.id));
  const toggleSelectAll = () => setSelectedIds(allShownSelected ? new Set() : new Set(filteredStudents.map((s) => s.id)));
  const selectedList = useMemo(
    () => students.filter((s) => selectedIds.has(s.id)).map((s) => ({ id: s.id, name: s.name })),
    [students, selectedIds]
  );

  const toggleSet = (setter, key) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const applyCustomRange = () => {
    if (!DATE_RE.test(customStartDraft) || !DATE_RE.test(customEndDraft)) return;
    if (customStartDraft > customEndDraft) return;
    setStartDate(customStartDraft);
    setEndDate(customEndDraft);
    setIsCustomOpen(false);
  };

  const openStudent = (student) => router.push(`/counsellor/mentee/${student.id}`);

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-white">
        {/* child index 5 (the "Select all" row) stays pinned to the top while scrolling */}
        <ScrollView
          stickyHeaderIndices={[5]}
          contentContainerStyle={{ paddingBottom: selectedIds.size > 0 ? 260 : 112 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="flex-row items-center justify-between px-6 pt-4 pb-1">
            <Pressable onPress={() => router.push("/counsellor/dashboard")} className="w-10">
              <Text className="text-[#64748b] font-sans-bold text-sm">Back</Text>
            </Pressable>
            <View className="items-center">
              <Text className="text-[19px] font-sans-extrabold text-[#0f172a]">Bird's Eye View</Text>
              <Text className="text-[11.5px] text-gray-400">All your mentees at a glance</Text>
            </View>
            <View className="w-10" />
          </View>
          <Text className="px-6 text-center text-[11px] text-gray-400 font-sans-bold mb-4">
            {startDate === defaultWeek.startDate && endDate === defaultWeek.endDate ? "Last week: " : "Period: "}
            {formatDateRangeShort(startDate, endDate)}
          </Text>

          {/* Custom date range */}
          <View className="px-6 mb-4">
            <Pressable onPress={() => setIsCustomOpen((v) => !v)} className="flex-row items-center gap-1.5">
              <Icon name="calendar_month" size={16} color="#2563eb" />
              <Text className="text-[12px] font-sans-bold text-blue-600">Custom Date Range</Text>
            </Pressable>
            {isCustomOpen && (
              <View className="flex-row items-center gap-2 mt-3">
                <TextInput
                  value={customStartDraft}
                  onChangeText={setCustomStartDraft}
                  placeholder="YYYY-MM-DD"
                  className="flex-1 bg-gray-50 rounded-xl px-3 py-2.5 text-[13px]"
                  autoCapitalize="none"
                />
                <Text className="text-gray-300 text-xs">to</Text>
                <TextInput
                  value={customEndDraft}
                  onChangeText={setCustomEndDraft}
                  placeholder="YYYY-MM-DD"
                  className="flex-1 bg-gray-50 rounded-xl px-3 py-2.5 text-[13px]"
                  autoCapitalize="none"
                />
                <Pressable onPress={applyCustomRange} className="bg-blue-600 px-4 py-2.5 rounded-xl">
                  <Text className="text-white text-[12px] font-sans-bold">Apply</Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Search */}
          <View className="px-6 mb-3">
            <TextInput
              placeholder="Search students by name..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              className="bg-[#f8fafc] rounded-full py-3 px-5 text-[14px]"
            />
          </View>

          {/* Filters */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 16 }}>
            <PickerPill
              value={groupFilter}
              active={groupFilter !== "all"}
              onChange={setGroupFilter}
              options={[{ value: "all", label: "All Groups" }, ...groupOptions.map((g) => ({ value: g, label: g }))]}
            />
            <PickerPill
              value={subgroupFilter}
              active={subgroupFilter !== "all"}
              onChange={setSubgroupFilter}
              options={[{ value: "all", label: "All Subgroups" }, ...subgroupOptions.map((g) => ({ value: g, label: g }))]}
            />
            <PickerPill value={statusFilter} active={statusFilter !== "all"} onChange={setStatusFilter} options={STATUS_FILTERS} />
          </ScrollView>

          {/* Select all (tick boxes are always shown); pinned to the top while scrolling.
              Always rendered (empty when nothing to select) so the sticky child index stays 5. */}
          <View style={{ backgroundColor: "rgba(255,255,255,0.97)" }}>
            {!isLoading && !errorMsg && filteredStudents.length > 0 && (
              <View className="flex-row items-center justify-between px-6 py-2.5 border-b border-gray-100">
                <Pressable onPress={toggleSelectAll} className="flex-row items-center gap-2" hitSlop={8}>
                  <View
                    className="w-5 h-5 rounded-full items-center justify-center"
                    style={{ borderWidth: 2, borderColor: allShownSelected ? "#2563eb" : "#d1d5db", backgroundColor: allShownSelected ? "#2563eb" : "#fff" }}
                  >
                    {allShownSelected && <Icon name="check" size={13} color="#fff" />}
                  </View>
                  <Text className="text-[13px] font-sans-bold text-blue-600">
                    {allShownSelected ? "Clear selection" : `Select all (${filteredStudents.length})`}
                  </Text>
                </Pressable>
                <View className="flex-row items-center gap-3">
                  <Text className="text-[12px] font-sans-semibold text-gray-400">{selectedIds.size} selected</Text>
                  {selectedIds.size > 0 && (
                    <Pressable onPress={clearSelection} hitSlop={8}>
                      <Text className="text-[12px] font-sans-bold text-gray-500">Clear</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* Body */}
          {isLoading ? (
            <View className="items-center py-16">
              <ActivityIndicator color="#2563eb" />
            </View>
          ) : errorMsg ? (
            <View className="px-6 py-16 items-center">
              <Text className="text-gray-400 mb-4 text-center">{errorMsg}</Text>
              <Pressable onPress={fetchData}>
                <Text className="text-blue-600 font-sans-bold text-sm">Try again</Text>
              </Pressable>
            </View>
          ) : hierarchy.length === 0 ? (
            <Text className="px-6 py-16 text-center text-gray-400">
              {students.length === 0 ? "No mentees found." : "No mentees match your search/filters."}
            </Text>
          ) : (
            <View className="px-6 pb-6">
              {hierarchy.map(({ groupName, subgroups }) => {
                const groupCollapsed = collapsedGroups.has(groupName);
                return (
                  <View key={groupName} className="mb-4">
                    <Pressable
                      onPress={() => toggleSet(setCollapsedGroups, groupName)}
                      className="flex-row items-center justify-between py-2 border-b border-gray-100"
                    >
                      <Text className="font-sans-extrabold text-[15px] text-[#0f172a]">{groupName}</Text>
                      <Icon name={groupCollapsed ? "chevron_right" : "expand_more"} size={18} color="#9ca3af" />
                    </Pressable>
                    {!groupCollapsed &&
                      subgroups.map(({ subgroupName, students: subStudents }) => {
                        const subKey = `${groupName}::${subgroupName}`;
                        const subCollapsed = collapsedSubgroups.has(subKey);
                        return (
                          <View key={subKey} className="mt-3">
                            <Pressable
                              onPress={() => toggleSet(setCollapsedSubgroups, subKey)}
                              className="flex-row items-center justify-between mb-2"
                            >
                              <Text
                                className="font-sans-bold text-[12px] text-gray-400"
                                style={{ textTransform: "uppercase", letterSpacing: 1 }}
                              >
                                {subgroupName}
                              </Text>
                              <Icon name={subCollapsed ? "chevron_right" : "expand_more"} size={16} color="#d1d5db" />
                            </Pressable>
                            {!subCollapsed &&
                              subStudents.map((student) => (
                                <StudentRow
                                  key={student.id}
                                  student={student}
                                  onOpenStudent={openStudent}
                                  selected={selectedIds.has(student.id)}
                                  onToggle={toggleSelected}
                                />
                              ))}
                          </View>
                        );
                      })}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
        <BulkMenteeActions selected={selectedList} userId={userDetails?.user_id} onClear={clearSelection} />
        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

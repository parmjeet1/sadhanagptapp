import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Text, Pressable, Image, FlatList, Modal, ScrollView, ActivityIndicator } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Icon from "../../../src/components/Icon";
import Screen from "../../../src/components/Screen";
import BottomNav from "../../../src/components/BottomNav";
import { getRequest } from "../../../src/services/api";
import StudentOwnSchemeModal from "../../../src/components/StudentOwnSchemeModal";
import { useUser } from "../../../src/hooks/useUser";

export default function StudentRanksList() {
  const router = useRouter();
  const { userDetails } = useUser();
  const { type } = useLocalSearchParams(); // 'top' or 'bottom'

  const [students, setStudents] = useState([]);
  const [centers, setCenters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [weeklyPeriod, setWeeklyPeriod] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("All");
  const [schemeStudent, setSchemeStudent] = useState(null); // the student whose own scheme is being viewed
  const [pickerOpen, setPickerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const loadingRef = useRef(false);

  const fetchCenters = useCallback(() => {
    if (!userDetails?.user_id) return;
    getRequest("/group-list", { user_id: userDetails.user_id, page_no: 1 }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) setCenters(res.data);
    });
  }, [userDetails?.user_id]);

  const fetchStudents = useCallback(
    (pageNum = 1, shouldAppend = false) => {
      if (!userDetails?.user_id) return;
      setIsLoading(true);
      loadingRef.current = true;
      const payload = {
        user_id: userDetails.user_id,
        page: pageNum,
        limit: 20,
        sort: type === "bottom" ? "asc" : "desc",
        center_id: selectedGroup === "All" || selectedGroup === "Uncategorized" ? "" : selectedGroup,
      };
      const queryString = Object.entries(payload)
        .filter(([, v]) => v !== "")
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join("&");

      getRequest(`/student-rank?${queryString}`, {}, (response) => {
        const res = response.data;
        if (res && res.code === 200) {
          if (res.data?.period) setWeeklyPeriod(res.data.period);
          const rawData = res.data?.ranks || [];
          const mapped = rawData.map((s) => ({
            id: s.student_id,
            name: s.student_name,
            rank: s.rank,
            totalMarks: s.total_marks ?? 0,
            usesOwnScheme: !!s.uses_own_scheme,
            label: `${s.total_marks ?? 0} Marks`,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(s.student_name)}&background=random`,
          }));
          setStudents((prev) => (shouldAppend ? [...prev, ...mapped] : mapped));
          setTotalPages(res.total_page || 1);
        }
        setIsLoading(false);
        loadingRef.current = false;
      });
    },
    [userDetails?.user_id, selectedGroup, type]
  );

  useEffect(() => {
    fetchCenters();
  }, [fetchCenters]);
  useEffect(() => {
    setPage(1);
    fetchStudents(1, false);
  }, [fetchStudents]);

  const loadMore = () => {
    if (loadingRef.current || page >= totalPages) return;
    const next = page + 1;
    setPage(next);
    fetchStudents(next, true);
  };

  const groupLabel =
    selectedGroup === "All" ? "All Groups" : centers.find((c) => c.center_id === selectedGroup)?.name || "Group";

  const renderItem = ({ item: student, index }) => (
    <Pressable
      onPress={() => router.push(`/counsellor/mentee/${student.id}`)}
      className="flex-row items-center px-4 py-4 border-b border-gray-50 active:bg-gray-50"
    >
      <Text className="w-8 text-center font-sans-bold text-gray-400">{index + 1}</Text>
      <Image source={{ uri: student.avatar }} className="w-12 h-12 rounded-full mr-4 border border-gray-100" />
      <View className="flex-1">
        <View className="flex-row items-center flex-wrap">
          <Text className="font-sans-bold text-[16px] text-[#0f172a]">{student.name}</Text>
          {student.usesOwnScheme && (
            <Pressable
              onPress={() => setSchemeStudent(student)}
              accessibilityLabel={`View ${student.name}'s own marking scheme`}
              className="ml-2 px-2 py-0.5 rounded-full"
              style={{ backgroundColor: "#f0fdfa", borderWidth: 1, borderColor: "#99f6e4" }}
            >
              <Text className="font-sans-bold" style={{ fontSize: 10, color: "#0f766e" }}>Own scheme</Text>
            </Pressable>
          )}
        </View>
        <Text
          className="text-[12px] font-sans-extrabold"
          style={{ color: type === "bottom" ? "#ef4444" : "#3b82f6" }}
        >
          {student.label}
        </Text>
      </View>
      <Icon name="visibility" size={20} color="#d1d5db" />
    </Pressable>
  );

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-white">
        <View className="flex-row items-center justify-between px-6 pt-4 pb-4 border-b border-gray-100">
          <Pressable onPress={() => router.back()} className="w-10">
            <Text className="text-[#64748b] font-sans-bold">Back</Text>
          </Pressable>
          <Text className="text-[18px] font-sans-extrabold text-[#0f172a] flex-1 text-center" numberOfLines={1}>
            {type === "bottom" ? "Students Weekly Need Follow-up" : "Students weekly Rank"}
          </Text>
          <View className="w-10" />
        </View>

        <View className="px-6 pb-2 pt-4 gap-2">
          {!!weeklyPeriod && (
            <View className="bg-slate-100 px-3.5 py-1.5 rounded-xl flex-row items-center justify-between">
              <Text className="text-xs font-sans-bold text-slate-600">Last Week Performance</Text>
              <Text className="text-xs font-sans-extrabold" style={{ color: "#1a73e8" }}>
                {weeklyPeriod}
              </Text>
            </View>
          )}
          <View className="flex-row items-center justify-between pt-1">
            <Pressable
              onPress={() => setPickerOpen(true)}
              className="flex-row items-center rounded-full px-5 py-2.5"
              style={{ backgroundColor: selectedGroup !== "All" ? "#2563eb" : "#f3f4f6" }}
            >
              <Text
                className="font-sans-bold text-[13px]"
                style={{ color: selectedGroup !== "All" ? "#fff" : "#1f2937" }}
              >
                {groupLabel}
              </Text>
              <Icon name="expand_more" size={16} color={selectedGroup !== "All" ? "#fff" : "#1f2937"} />
            </Pressable>
            <Text className="text-[11px] font-sans-bold text-slate-400">
              Page {page} of {totalPages}
            </Text>
          </View>
        </View>

        <FlatList
          data={students}
          keyExtractor={(s, i) => `${s.id}-${i}`}
          renderItem={renderItem}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ paddingBottom: 112 }}
          ListFooterComponent={
            isLoading ? (
              <View className="py-4 items-center">
                <ActivityIndicator color="#2563eb" />
                <Text className="text-gray-500 font-sans-bold mt-2">Loading students...</Text>
              </View>
            ) : null
          }
        />

        <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
          <Pressable
            className="flex-1 justify-center px-8"
            style={{ backgroundColor: "rgba(15,23,42,0.45)" }}
            onPress={() => setPickerOpen(false)}
          >
            <View className="bg-white rounded-2xl p-2" style={{ maxHeight: "70%" }}>
              <ScrollView>
                {[{ center_id: "All", name: "All Groups" }, ...centers].map((c) => (
                  <Pressable
                    key={c.center_id}
                    onPress={() => {
                      setSelectedGroup(c.center_id);
                      setPickerOpen(false);
                    }}
                    className="px-4 py-3 rounded-xl"
                    style={{ backgroundColor: c.center_id === selectedGroup ? "#eff6ff" : "transparent" }}
                  >
                    <Text
                      className="font-sans-bold text-[14px]"
                      style={{ color: c.center_id === selectedGroup ? "#2563eb" : "#0f172a" }}
                    >
                      {c.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </Pressable>
        </Modal>

        {schemeStudent && (
          <StudentOwnSchemeModal
            studentId={schemeStudent.id}
            studentName={schemeStudent.name}
            onClose={() => setSchemeStudent(null)}
          />
        )}

        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

import React, { useState, useEffect, useCallback } from "react";
import { View, Text, Pressable, Image, ScrollView, TextInput, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

// Students linked to this counsellor who are not in any group. No subgroups.
const PAGE_SIZE = 20;

export default function UngroupedMentees() {
  const router = useRouter();
  const { userDetails } = useUser();
  const [students, setStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const fetchStudents = useCallback(
    (pageNum, replace) => {
      if (!userDetails?.user_id) return;
      setIsLoading(true);
      getRequest(
        "/student-list",
        {
          user_id: userDetails.user_id,
          page_no: pageNum,
          rowSelected: PAGE_SIZE,
          categroy: "un-categorized",
          search_text: search,
        },
        (response) => {
          const res = response.data;
          if (res && res.code === 200) {
            const rows = (Array.isArray(res.data) ? res.data : []).map((s) => ({
              id: s.user_id,
              name: s.name,
              mobile: s.mobile || "N/A",
              notificationStatus: s.notification_status,
              avatar: s.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=random`,
            }));
            setStudents((prev) => (replace ? rows : [...prev, ...rows]));
            setPage(pageNum);
            setTotalPages(res.total_page || 1);
            setTotal(res.total ?? rows.length);
          }
          setIsLoading(false);
        }
      );
    },
    [userDetails?.user_id, search]
  );

  useEffect(() => {
    const t = setTimeout(() => fetchStudents(1, true), 300);
    return () => clearTimeout(t);
  }, [fetchStudents]);

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-white">
        <View className="flex-row items-center justify-between px-6 pt-4 pb-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 items-center justify-center bg-white border border-gray-300 rounded-xl"
          >
            <Icon name="arrow_back" size={20} color="#2563eb" />
          </Pressable>
          <Text className="text-[20px] font-sans-extrabold text-[#0f172a] px-4" style={{ textTransform: "uppercase" }} numberOfLines={1}>
            Ungrouped
          </Text>
          <View className="w-10" />
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 112 }} keyboardShouldPersistTaps="handled">
          <View className="px-6 mb-4">
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search mentees..."
              className="bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-[14px] text-gray-900"
            />
            <Text className="text-[12px] text-gray-500 mt-2">
              {total} mentee{total === 1 ? "" : "s"} not in any group
            </Text>
          </View>

          <View className="px-6">
            <View className="bg-white rounded-2xl border border-gray-300 p-2">
              {students.length === 0 && !isLoading && (
                <Text className="p-6 text-center text-sm text-gray-500">No ungrouped mentees</Text>
              )}
              {students.map((s, i) => (
                <Pressable
                  key={s.id}
                  onPress={() => router.push(`/counsellor/mentee/${s.id}`)}
                  className="flex-row items-center p-3 rounded-xl active:bg-gray-50"
                >
                  <Text className="w-6 text-[12px] font-sans-bold text-gray-400 text-center">{i + 1}</Text>
                  <Image
                    source={{ uri: s.avatar }}
                    className="w-10 h-10 rounded-full ml-2 border-2 border-gray-300"
                  />
                  <View className="ml-3 flex-1">
                    <Text className="font-sans-bold text-[15px] text-gray-900" numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text className="text-[11px] text-gray-500" numberOfLines={1}>
                      {s.mobile}
                    </Text>
                  </View>
                </Pressable>
              ))}
              {isLoading && <ActivityIndicator className="p-4" color="#2563eb" />}
            </View>

            {page < totalPages && !isLoading && (
              <Pressable
                onPress={() => fetchStudents(page + 1, false)}
                className="mt-4 py-3 rounded-2xl bg-blue-50 items-center"
              >
                <Text className="text-blue-700 font-sans-bold text-sm">Load more</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

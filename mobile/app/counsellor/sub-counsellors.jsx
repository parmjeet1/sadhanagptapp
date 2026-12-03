import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  Image,
  ActivityIndicator,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const avatarUri = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "G")}&background=eff6ff&color=1a73e8&bold=true`;

export default function CounsellorSubCounsellors() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [subCounsellorList, setSubCounsellorList] = useState([]);
  const [selectedSubCounsellor, setSelectedSubCounsellor] = useState("");
  const [groups, setGroups] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const fetchingMore = useRef(false);

  // Fetch sub-counsellor list
  useEffect(() => {
    if (!userDetails?.user_id) return;
    getRequest("/sub-counsellor-list", { user_id: userDetails.user_id }, (response) => {
      const res = response?.data;
      if (res?.status === 1 && Array.isArray(res.data)) setSubCounsellorList(res.data);
    });
  }, [userDetails?.user_id]);

  const fetchGroups = useCallback(
    (pageNum = 1, append = false) => {
      if (!selectedSubCounsellor) {
        setGroups([]);
        return;
      }
      setIsLoading(true);
      getRequest(
        "/group-list-sub-counslor",
        {
          user_id: userDetails.user_id,
          sub_counsellor_id: selectedSubCounsellor,
          page_no: pageNum,
          search_text: searchQuery,
          rowSelected: 10,
        },
        (response) => {
          const res = response?.data;
          if (res?.status === 1 && Array.isArray(res.data)) {
            setGroups((prev) => (append ? [...prev, ...res.data] : res.data));
            setTotalPages(res.total_page || 1);
          } else if (!append) {
            setGroups([]);
          }
          setIsLoading(false);
          fetchingMore.current = false;
        }
      );
    },
    [userDetails?.user_id, selectedSubCounsellor, searchQuery]
  );

  useEffect(() => {
    setPage(1);
    fetchGroups(1, false);
  }, [fetchGroups]);

  const loadMore = () => {
    if (isLoading || fetchingMore.current || page >= totalPages || !selectedSubCounsellor) return;
    fetchingMore.current = true;
    const next = page + 1;
    setPage(next);
    fetchGroups(next, true);
  };

  const filteredGroups = groups.filter((g) =>
    (g.name || g.center_name || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const selectedSCName =
    subCounsellorList.find((sc) => sc.user_id === selectedSubCounsellor)?.name || "";

  const renderGroup = ({ item: g, index: idx }) => (
    <MotiView
      from={{ opacity: 0, translateY: 10 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 300, delay: Math.min(idx, 8) * 40 }}
    >
      <Pressable className="flex-row items-center px-4 py-4 border-b border-[#f8fafc] active:bg-[#f8fafc]">
        <Image source={{ uri: avatarUri(g.name || g.center_name) }} className="w-12 h-12 rounded-full mr-4 border border-[#eff6ff]" />
        <View className="flex-1 min-w-0">
          <Text numberOfLines={1} className="font-sans-extrabold text-[16px] text-[#0f172a]">
            {g.name || g.center_name || "—"}
          </Text>
          <View className="flex-row gap-2 mt-1.5 flex-wrap">
            <View className="flex-row items-center gap-1.5 bg-[#eff6ff] px-2.5 py-1 rounded-xl">
              <Icon name="groups" size={13} color="#2563eb" />
              <Text className="text-[12px] font-sans-bold text-[#2563eb]">{g.total_student ?? 0} students</Text>
            </View>
            {!!g.city && (
              <View className="flex-row items-center gap-1 bg-[#f1f5f9] px-2.5 py-1 rounded-xl">
                <Icon name="location_on" size={12} color="#64748b" />
                <Text className="text-[12px] font-sans-bold text-[#64748b]">{g.city}</Text>
              </View>
            )}
          </View>
        </View>
        <Icon name="chevron_right" size={20} color="#e2e8f0" />
      </Pressable>
    </MotiView>
  );

  const EmptyState = () => {
    if (!selectedSubCounsellor) {
      return (
        <View className="items-center py-20 px-6">
          <View className="w-20 h-20 bg-[#eff6ff] rounded-[28px] items-center justify-center mb-5">
            <Icon name="person_search" size={40} color="#60a5fa" />
          </View>
          <Text className="font-sans-extrabold text-[#1f2937] text-lg">Select a Sub-Counsellor</Text>
          <Text className="text-[#94a3b8] font-sans-bold text-sm mt-2 text-center">
            Choose from the dropdown above{"\n"}to view their assigned groups
          </Text>
        </View>
      );
    }
    if (isLoading && groups.length === 0) {
      return (
        <View className="items-center py-16">
          <ActivityIndicator color="#1a73e8" />
          <Text className="text-[#94a3b8] font-sans-bold text-sm mt-3">Loading groups...</Text>
        </View>
      );
    }
    return (
      <View className="items-center py-16 px-6">
        <View className="w-16 h-16 bg-[#f8fafc] rounded-3xl items-center justify-center mb-4">
          <Icon name="groups" size={32} color="#cbd5e1" />
        </View>
        <Text className="font-sans-extrabold text-[#94a3b8]">No groups found</Text>
        <Text className="text-[#cbd5e1] text-sm font-sans-bold mt-1 text-center">
          This sub-counsellor has no groups assigned
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <View className="flex-1 bg-white">
        <View className="w-full self-center" style={{ maxWidth: 448, flex: 1 }}>
          {/* Header */}
          <View className="flex-row items-center justify-between px-6 pt-4 pb-4 border-b border-[#f1f5f9]">
            <Pressable onPress={() => router.back()} hitSlop={10}>
              <Text className="text-[#64748b] font-sans-bold text-[16px]">Back</Text>
            </Pressable>
            <Text className="text-[18px] font-sans-extrabold text-[#0f172a]">Sub Counsellors</Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Search */}
          <View className="px-6 py-4">
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by group name..."
              placeholderTextColor="#94a3b8"
              className="w-full bg-[#f8fafc] rounded-full py-3.5 px-6 text-[15px] font-sans-medium text-[#0f172a]"
            />
          </View>

          {/* Sub Counsellor dropdown */}
          <View className="px-6 pb-4">
            <Pressable
              onPress={() => setPickerOpen(true)}
              className={`flex-row items-center justify-between rounded-2xl py-4 pl-5 pr-4 border-2 ${
                selectedSubCounsellor ? "bg-[#1a73e8] border-[#1a73e8]" : "bg-[#f1f5f9] border-transparent"
              }`}
            >
              <Text className={`font-sans-bold text-[14px] ${selectedSubCounsellor ? "text-white" : "text-[#0f172a]"}`}>
                {selectedSCName || "All Sub-Counsellors"}
              </Text>
              <Icon name="expand_more" size={20} color={selectedSubCounsellor ? "#ffffff" : "#64748b"} />
            </Pressable>
          </View>

          {/* Stats banner */}
          {!!selectedSubCounsellor && (
            <View className="mx-6 mb-4 p-4 bg-[#eff6ff] rounded-2xl flex-row items-center gap-3">
              <View className="w-10 h-10 rounded-xl bg-[#2563eb] items-center justify-center">
                <Icon name="person" size={20} color="#ffffff" />
              </View>
              <View>
                <Text className="font-sans-extrabold text-[#1e3a8a] text-sm">{selectedSCName}</Text>
                <Text className="text-[#2563eb] font-sans-bold text-xs">Viewing assigned groups</Text>
              </View>
            </View>
          )}

          {/* Groups */}
          <FlatList
            data={filteredGroups}
            keyExtractor={(g, idx) => String(g.center_id || g.id || idx)}
            renderItem={renderGroup}
            ListEmptyComponent={<EmptyState />}
            onEndReached={loadMore}
            onEndReachedThreshold={0.3}
            contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 120 }}
            ListFooterComponent={
              isLoading && groups.length > 0 ? (
                <View className="h-10 items-center justify-center">
                  <ActivityIndicator color="#1a73e8" size="small" />
                </View>
              ) : null
            }
          />
        </View>
      </View>

      {/* Sub-counsellor picker modal */}
      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <Pressable onPress={() => setPickerOpen(false)} className="flex-1 bg-black/40 justify-end">
          <Pressable className="bg-white rounded-t-3xl px-6 pt-5 pb-8" onPress={() => {}}>
            <View className="w-10 h-1.5 rounded-full bg-[#e2e8f0] self-center mb-4" />
            <Text className="font-sans-extrabold text-[18px] text-[#0f172a] mb-3">Select Sub-Counsellor</Text>
            {[{ user_id: "", name: "All Sub-Counsellors" }, ...subCounsellorList].map((sc) => {
              const active = sc.user_id === selectedSubCounsellor;
              return (
                <Pressable
                  key={sc.user_id || "all"}
                  onPress={() => {
                    setSelectedSubCounsellor(sc.user_id);
                    setPickerOpen(false);
                  }}
                  className={`flex-row items-center justify-between py-3.5 px-4 rounded-xl mb-1 ${active ? "bg-[#eff6ff]" : ""}`}
                >
                  <Text className={`font-sans-bold text-[15px] ${active ? "text-[#1a73e8]" : "text-[#0f172a]"}`}>{sc.name}</Text>
                  {active && <Icon name="check" size={18} color="#1a73e8" />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <BottomNav role="counsellor" />
    </SafeAreaView>
  );
}

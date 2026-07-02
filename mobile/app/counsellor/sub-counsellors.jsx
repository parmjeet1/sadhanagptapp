import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const CARD_SHADOW = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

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
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // Fetch sub-counsellor list
  useEffect(() => {
    if (!userDetails.user_id) return;
    getRequest("/sub-counsellor-list", { user_id: userDetails.user_id }, (response) => {
      const res = response?.data;
      if (res?.status === 1 && Array.isArray(res.data)) {
        setSubCounsellorList(res.data);
      }
    });
  }, [userDetails.user_id]);

  // Fetch groups based on selected sub-counsellor
  const fetchGroups = useCallback(
    (pageNum = 1, append = false) => {
      if (!selectedSubCounsellor) {
        setGroups([]);
        return;
      }
      setIsLoading(true);
      const payload = {
        user_id: userDetails.user_id,
        sub_counsellor_id: selectedSubCounsellor,
        page_no: pageNum,
        search_text: searchQuery,
        rowSelected: 10,
      };

      getRequest("/group-list-sub-counslor", payload, (response) => {
        const res = response?.data;
        if (res?.status === 1 && Array.isArray(res.data)) {
          setGroups((prev) => (append ? [...prev, ...res.data] : res.data));
          setTotalPages(res.total_page || 1);
        } else {
          if (!append) setGroups([]);
        }
        setIsLoading(false);
      });
    },
    [userDetails.user_id, selectedSubCounsellor, searchQuery]
  );

  useEffect(() => {
    setPage(1);
    fetchGroups(1, false);
  }, [fetchGroups]);

  // Infinite scroll -> FlatList onEndReached
  const handleLoadMore = () => {
    if (!isLoading && page < totalPages) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchGroups(nextPage, true);
    }
  };

  const filteredGroups = groups.filter((g) => {
    const name = g.name || g.center_name || "";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const selectedSCName =
    subCounsellorList.find((sc) => sc.user_id === selectedSubCounsellor)?.name || "";

  const renderGroup = ({ item: g }) => (
    <View
      className="mx-6 flex-row items-center gap-4 rounded-2xl border border-hairline bg-surface-container-lowest p-4"
      style={CARD_SHADOW}
    >
      {/* Avatar */}
      <View className="h-16 w-16 overflow-hidden rounded-full border border-hairline">
        <Image
          source={{
            uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(
              g.name || g.center_name || "G"
            )}&background=ffdcc6&color=964900&bold=true`,
          }}
          style={{ width: "100%", height: "100%" }}
        />
      </View>

      {/* Details */}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-headline-md text-lg text-on-surface">
          {g.name || g.center_name || "—"}
        </Text>
        <View className="mt-2 flex-row flex-wrap gap-2">
          <View className="flex-row items-center gap-1 rounded-xl bg-secondary-container px-2 py-1">
            <Icon name="groups" size={14} color={COLORS.onSurface} />
            <Text className="text-label-sm font-label-md text-on-secondary-container">
              {g.total_student ?? 0} Students
            </Text>
          </View>
          {g.city ? (
            <View className="flex-row items-center gap-1 rounded-xl bg-secondary-container px-2 py-1">
              <Icon name="location_on" size={14} color={COLORS.onSurface} />
              <Text className="text-label-sm font-label-md text-on-secondary-container">
                {g.city}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Arrow */}
      <Icon name="chevron_right" size={22} color={COLORS.outline} />
    </View>
  );

  // Decide which non-list state (if any) to show
  const renderStateBlock = () => {
    if (!selectedSubCounsellor) {
      // DEFAULT STATE: PROMPT
      return (
        <View className="items-center justify-center py-20">
          <View className="h-20 w-20 items-center justify-center rounded-full border border-hairline bg-surface-container-high">
            <Icon name="person_search" size={40} color={COLORS.outlineVariant} />
          </View>
          <View className="mt-4 items-center gap-1">
            <Text className="font-headline-md text-2xl text-on-surface">Begin Observation</Text>
            <Text className="px-8 text-center text-label-sm text-outline">
              Please select a sub-counsellor from the menu above to review their spiritual circles.
            </Text>
          </View>
        </View>
      );
    }
    if (isLoading && groups.length === 0) {
      // LOADING STATE
      return (
        <View className="items-center justify-center py-20">
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text className="mt-4 font-label-md italic text-primary">
            Connecting to the spiritual cloud...
          </Text>
        </View>
      );
    }
    if (filteredGroups.length === 0) {
      // EMPTY STATE
      return (
        <View className="items-center justify-center py-20">
          <View className="h-20 w-20 items-center justify-center rounded-full border border-dashed border-hairline bg-surface-container-low">
            <Icon name="potted_plant" size={40} color={COLORS.outlineVariant} />
          </View>
          <View className="mt-4 items-center gap-1">
            <Text className="font-headline-md text-2xl text-on-surface">No Groups Found</Text>
            <Text className="px-8 text-center text-label-sm text-outline">
              {selectedSubCounsellor
                ? "This counsellor currently has no active groups assigned. New connections will appear here once cultivated."
                : "No groups available"}
            </Text>
          </View>
        </View>
      );
    }
    return null;
  };

  const ListHeader = (
    <View className="gap-6 px-6 pt-6">
      {/* Search & Selection Area */}
      <View className="gap-4">
        {/* Search Field */}
        <View className="relative justify-center">
          <View className="absolute left-4 z-10">
            <Icon name="search" size={22} color={COLORS.outline} />
          </View>
          <TextInput
            placeholder="Search by group name..."
            placeholderTextColor={COLORS.outline}
            value={searchQuery}
            onChangeText={setSearchQuery}
            className="w-full rounded-full border border-hairline bg-surface-container-lowest py-3 pl-12 pr-4 font-label-md text-on-surface"
          />
        </View>

        {/* Sub-Counsellor Selector (native has no <select> -> Pressable + Modal) */}
        <Pressable
          onPress={() => setIsPickerOpen(true)}
          className={`flex-row items-center justify-between rounded-xl py-4 pl-5 pr-4 active:opacity-90 ${
            selectedSubCounsellor
              ? "border border-primary-container bg-primary-container"
              : "border border-hairline bg-surface-container-lowest"
          }`}
          style={selectedSubCounsellor ? CARD_SHADOW : undefined}
        >
          <Text
            className="font-label-md"
            style={{ color: selectedSubCounsellor ? COLORS.white : COLORS.onSurface }}
          >
            {selectedSCName || "Select Sub-Counsellor"}
          </Text>
          <Icon
            name="expand_more"
            size={22}
            color={selectedSubCounsellor ? COLORS.white : COLORS.onSurface}
          />
        </Pressable>
      </View>

      {/* Info Banner (Visible when selected) */}
      {selectedSubCounsellor ? (
        <View className="flex-row items-center gap-3 rounded-xl border border-hairline bg-secondary-fixed/30 p-4">
          <Icon name="info" size={22} color={COLORS.secondary} />
          <Text className="text-label-sm text-on-surface-variant">
            <Text className="font-sans-bold">{selectedSCName}</Text> • Viewing assigned groups
          </Text>
        </View>
      ) : null}

      {renderStateBlock()}
    </View>
  );

  const showList = selectedSubCounsellor && filteredGroups.length > 0;

  return (
    <Screen edges={["top"]}>
      {/* Top App Bar */}
      <View className="flex-row items-center justify-between border-b border-hairline bg-surface px-4 py-2">
        <View className="flex-row items-center gap-4">
          <Pressable onPress={() => router.back()} className="active:opacity-80">
            <Icon name="arrow_back" size={24} color={COLORS.primary} />
          </Pressable>
          <Text className="font-headline-md text-2xl text-tertiary">Sub-Counsellors</Text>
        </View>
        <Pressable
          onPress={() => router.push("/counsellor/notifications")}
          className="active:opacity-80"
        >
          <Icon name="notifications" size={24} color={COLORS.primary} />
        </Pressable>
      </View>

      <FlatList
        className="flex-1"
        data={showList ? filteredGroups : []}
        keyExtractor={(g, idx) => String(g.center_id || g.id || idx)}
        renderItem={renderGroup}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={{ paddingBottom: 112 }}
        ItemSeparatorComponent={() => <View className="h-4" />}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          isLoading && groups.length > 0 ? (
            <View className="h-10 items-center justify-center">
              <ActivityIndicator size="small" color={COLORS.primary} />
            </View>
          ) : null
        }
      />

      {/* Sub-Counsellor Picker Modal */}
      <Modal
        visible={isPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPickerOpen(false)}
      >
        <Pressable
          className="flex-1 justify-center px-8"
          style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onPress={() => setIsPickerOpen(false)}
        >
          <View className="max-h-[70%] rounded-2xl bg-surface-container-lowest p-4">
            <Text className="mb-2 px-2 font-label-md text-label-md text-on-surface">
              Select Sub-Counsellor
            </Text>
            <FlatList
              data={[{ user_id: "", name: "Select Sub-Counsellor" }, ...subCounsellorList]}
              keyExtractor={(sc, idx) => String(sc.user_id || idx)}
              renderItem={({ item: sc }) => (
                <Pressable
                  onPress={() => {
                    setSelectedSubCounsellor(sc.user_id);
                    setIsPickerOpen(false);
                  }}
                  className="rounded-xl px-4 py-3 active:opacity-80"
                >
                  <Text
                    className="text-base font-sans-bold"
                    style={{
                      color:
                        sc.user_id === selectedSubCounsellor ? COLORS.primary : COLORS.onSurface,
                    }}
                  >
                    {sc.name}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>

      <BottomNav role="counsellor" />
    </Screen>
  );
}

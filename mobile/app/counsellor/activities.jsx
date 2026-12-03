import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { COLORS } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";
import { fetchSelectableActivities } from "../../src/lib/markingScheme";

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 3,
};

// Read-only browser of scorable activities. Filter by group + label, mirroring the
// mentees.jsx pill pattern, and page through /selectable-activities-list.
export default function CounsellorActivities() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [activities, setActivities] = useState([]);
  const [centers, setCenters] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedGroup, setSelectedGroup] = useState("all"); // 'all' | 'un-categorized' | center_id
  const [selectedLabel, setSelectedLabel] = useState("All"); // 'All' | label_id
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const isCustomGroup = selectedGroup !== "all" && selectedGroup !== "un-categorized";

  const fetchCenters = useCallback(() => {
    if (!userDetails?.user_id) return;
    getRequest("/group-list", { user_id: userDetails.user_id, page_no: 1 }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setCenters(res.data.map((g) => ({ id: g.center_id, name: g.name })));
      }
    });
  }, [userDetails?.user_id]);

  const fetchLabels = useCallback(
    (centerId) => {
      if (!centerId || !userDetails?.user_id) {
        setLabels([]);
        return;
      }
      getRequest("/lable-list", { user_id: userDetails.user_id, center_id: centerId }, (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          setLabels(res.data.map((l) => ({ id: l.label_id, name: l.label_name })));
        } else {
          setLabels([]);
        }
      });
    },
    [userDetails?.user_id]
  );

  const loadActivities = useCallback(
    async (pageNum = 1, shouldAppend = false) => {
      if (!userDetails?.user_id) return;
      setIsLoading(true);
      const { activities: rows, total_page } = await fetchSelectableActivities({
        categroy: isCustomGroup ? "" : selectedGroup,
        center_id: isCustomGroup ? selectedGroup : "",
        label_id: selectedLabel === "All" ? "" : selectedLabel,
        page_no: pageNum,
      });
      setActivities((prev) => (shouldAppend ? [...prev, ...rows] : rows));
      setTotalPages(total_page || 1);
      setIsLoading(false);
    },
    [userDetails?.user_id, selectedGroup, selectedLabel, isCustomGroup]
  );

  useEffect(() => {
    fetchCenters();
  }, [fetchCenters]);

  useEffect(() => {
    fetchLabels(isCustomGroup ? selectedGroup : "");
    setSelectedLabel("All");
  }, [selectedGroup, isCustomGroup, fetchLabels]);

  useEffect(() => {
    setPage(1);
    loadActivities(1, false);
  }, [loadActivities]);

  const loadMore = () => {
    if (!isLoading && page < totalPages) {
      const next = page + 1;
      setPage(next);
      loadActivities(next, true);
    }
  };

  const groupOptions = [
    { value: "all", label: "All" },
    { value: "un-categorized", label: "Uncategorized" },
    ...centers.map((c) => ({ value: c.id, label: c.name })),
  ];

  const renderActivity = ({ item }) => (
    <View
      className="mb-3 flex-row items-center gap-4 rounded-2xl border border-hairline bg-surface-container-lowest p-4"
      style={CARD_SHADOW}
    >
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed">
        <Icon name="self_improvement" size={22} color={COLORS.primary} />
      </View>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-label-md text-label-md text-on-surface">
          {item.name || "Untitled activity"}
        </Text>
        {(item.target || item.unit) && (
          <Text className="font-label-sm text-label-sm mt-0.5 text-on-surface-variant">
            Target: {item.target || "—"} {item.unit || ""}
          </Text>
        )}
      </View>
    </View>
  );

  const ListHeader = (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 8 }}
      >
        {groupOptions.map((o) => {
          const active = selectedGroup === o.value;
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => setSelectedGroup(o.value)}
              className={`rounded-full border active:opacity-90 ${
                active
                  ? "border-primary-container bg-primary-container"
                  : "border-hairline bg-surface-container-lowest"
              }`}
              style={{ paddingHorizontal: 20, paddingVertical: 10 }}
            >
              <Text className="font-label-md" style={{ fontSize: 13, color: active ? "#fff" : COLORS.outline }}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {labels.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}
        >
          <Pressable
            onPress={() => setSelectedLabel("All")}
            className={`rounded-full border active:opacity-90 ${
              selectedLabel === "All"
                ? "border-primary-container bg-primary-container"
                : "border-hairline bg-surface-container-lowest"
            }`}
            style={{ paddingHorizontal: 20, paddingVertical: 10 }}
          >
            <Text
              className="font-label-md"
              style={{ fontSize: 13, color: selectedLabel === "All" ? "#fff" : COLORS.outline }}
            >
              All Labels
            </Text>
          </Pressable>
          {labels.map((l) => {
            const active = selectedLabel === l.id;
            return (
              <Pressable
                key={String(l.id)}
                onPress={() => setSelectedLabel(l.id)}
                className={`rounded-full border active:opacity-90 ${
                  active
                    ? "border-primary-container bg-primary-container"
                    : "border-hairline bg-surface-container-lowest"
                }`}
                style={{ paddingHorizontal: 20, paddingVertical: 10 }}
              >
                <Text className="font-label-md" style={{ fontSize: 13, color: active ? "#fff" : COLORS.outline }}>
                  {l.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="flex-row items-center gap-3 border-b border-hairline bg-surface px-4 py-4">
          <Pressable onPress={() => router.back()} hitSlop={8} className="active:opacity-70">
            <Icon name="arrow_back" size={26} color={COLORS.primary} />
          </Pressable>
          <View className="min-w-0">
            <Text numberOfLines={1} className="font-serif-header text-tertiary" style={{ fontSize: 24 }}>
              Activities
            </Text>
            <Text className="font-label-sm text-label-sm text-on-surface-variant">
              Explore scorable activities
            </Text>
          </View>
        </View>

        <FlatList
          data={activities}
          keyExtractor={(item, idx) => String(item.activity_id) || String(idx)}
          renderItem={renderActivity}
          ListHeaderComponent={ListHeader}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isLoading ? (
              <View style={{ paddingVertical: 24, alignItems: "center" }}>
                <ActivityIndicator size="small" color={COLORS.primary} />
              </View>
            ) : null
          }
          ListEmptyComponent={
            !isLoading ? (
              <View className="items-center pt-16">
                <Icon name="rule" size={32} color={COLORS.outlineVariant} />
                <Text className="font-headline-md text-on-surface mt-2" style={{ fontSize: 18 }}>
                  No activities found
                </Text>
              </View>
            ) : null
          }
        />
      </View>
    </Screen>
  );
}

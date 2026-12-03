import React, { useState, useCallback, useRef } from "react";
import { View, Text, Pressable, ScrollView, Alert, RefreshControl } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import Screen from "../../../src/components/Screen";
import Icon from "../../../src/components/Icon";
import BottomNav from "../../../src/components/BottomNav";
import SchemeNameModal from "../../../src/components/SchemeNameModal";
import SchemeSelect from "../../../src/components/SchemeSelect";
import { COLORS } from "../../../src/theme";
import {
  getSchemes,
  getSchemeActivities,
  getGroupSubgroupList,
  deleteScheme,
  toggleSchemeStatus,
  createScheme,
  updateMarkingScheme,
} from "../../../src/lib/markingScheme";

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

const formatDate = (dateStr) => {
  if (!dateStr) return "07/12/26";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "07/12/26";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).substring(2);
  return `${mm}/${dd}/${yy}`;
};

const isDefaultSubgroup = (l, g) => {
  const lMsId = l.marking_scheme_id ? Number(l.marking_scheme_id) : null;
  const gMsId = g.marking_scheme_id ? Number(g.marking_scheme_id) : null;
  if (lMsId === 1) return true;
  if (lMsId === null && (gMsId === null || gMsId === 1)) return true;
  return false;
};
const isCustomSubgroup = (l, g, schemeId) => {
  const lMsId = l.marking_scheme_id ? Number(l.marking_scheme_id) : null;
  const gMsId = g.marking_scheme_id ? Number(g.marking_scheme_id) : null;
  if (lMsId === schemeId) return true;
  if (lMsId === null && gMsId === schemeId) return true;
  return false;
};

const Chip = ({ children }) => (
  <View className="rounded-md border border-hairline bg-surface-container-low px-2.5 py-0.5">
    <Text className="text-[10px] font-sans-bold text-on-surface-variant">{children}</Text>
  </View>
);

const Block = ({ title, items, emptyText }) => (
  <View className="mb-4">
    <Text className="mb-2 text-[11px] font-sans-bold uppercase tracking-wider text-on-surface">{title}</Text>
    {items.length > 0 ? (
      <View className="flex-row flex-wrap gap-1.5">
        {items.slice(0, 3).map((it) => (
          <Chip key={it.key}>{it.label}</Chip>
        ))}
        {items.length > 3 && (
          <Text className="self-center text-[10px] text-outline">+{items.length - 3} more</Text>
        )}
      </View>
    ) : (
      <Text className="text-[11px] italic text-outline">{emptyText}</Text>
    )}
  </View>
);

export default function MarkingSchemeList() {
  const router = useRouter();
  const [schemes, setSchemes] = useState([]);
  const [groupSubgroups, setGroupSubgroups] = useState([]);
  const [activitiesCache, setActivitiesCache] = useState({});
  const [groupsCache, setGroupsCache] = useState({});
  const [labelsCache, setLabelsCache] = useState({});
  const [filterCenterId, setFilterCenterId] = useState("all");
  const [filterLabelId, setFilterLabelId] = useState("all");
  const [showNameModal, setShowNameModal] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const toastTimer = useRef(null);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast((p) => ({ ...p, show: false })), 3000);
  };

  const fetchSchemes = useCallback(async () => {
    try {
      const res = await getSchemes();
      setSchemes(res.schemes);
      const list = (await getGroupSubgroupList()) || [];
      setGroupSubgroups(list);

      const acts = {};
      const groups = {};
      const labels = {};
      const actResults = await Promise.all(res.schemes.map((s) => getSchemeActivities(s.id)));
      res.schemes.forEach((s, i) => {
        acts[s.id] = actResults[i].activities || [];
        groups[s.id] = list
          .filter((g) => {
            if (s.id === 1) return !(g.labels || []).length || (g.labels || []).some((l) => isDefaultSubgroup(l, g));
            const msId = Number(g.marking_scheme_id);
            return msId === s.id || (g.labels || []).some((l) => isCustomSubgroup(l, g, s.id));
          })
          .map((g) => {
            if (s.id === 1) {
              const total = g.labels?.length || 0;
              const defCount = (g.labels || []).filter((l) => isDefaultSubgroup(l, g)).length;
              if (defCount < total && defCount > 0) return { id: g.center_id, name: `${g.name} (${defCount}/${total})` };
            }
            return { id: g.center_id, name: g.name };
          });
        labels[s.id] = list
          .flatMap((g) => (g.labels || []).map((l) => ({ ...l, group: g })))
          .filter((item) => (s.id === 1 ? isDefaultSubgroup(item, item.group) : isCustomSubgroup(item, item.group, s.id)))
          .map((item) => ({ id: item.id, name: item.name }));
      });
      setActivitiesCache(acts);
      setGroupsCache(groups);
      setLabelsCache(labels);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchSchemes();
    }, [fetchSchemes])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSchemes();
    setRefreshing(false);
  };

  const handleCreateScheme = async (name, assignments = []) => {
    try {
      await createScheme(name, assignments);
      setShowNameModal(false);
      showToast(`Scheme '${name}' created successfully!`);
      fetchSchemes();
    } catch (err) {
      console.error(err);
      showToast("Failed to create marking scheme.", "error");
    }
  };

  const handleUpdateScheme = async (name, assignments = []) => {
    if (!editTarget) return;
    try {
      await updateMarkingScheme(editTarget.id, name, assignments);
      showToast("Scheme updated successfully!");
      fetchSchemes();
    } catch (err) {
      console.error(err);
      showToast(err.message || "Failed to update marking scheme.", "error");
    }
    setEditTarget(null);
  };

  const confirmDelete = (scheme) => {
    Alert.alert(
      "Delete Marking Scheme",
      `Delete '${scheme.name}'? This will permanently remove this scheme and cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteScheme(scheme.id);
              showToast(`Scheme '${scheme.name}' deleted successfully!`);
              fetchSchemes();
            } catch (err) {
              console.error(err);
              showToast("Failed to delete scheme.", "error");
            }
          },
        },
      ]
    );
  };

  const handleToggleStatus = async (schemeId, current) => {
    await toggleSchemeStatus(schemeId, !current);
    fetchSchemes();
  };

  const labelOptions =
    filterCenterId === "all"
      ? groupSubgroups.flatMap((g) => (g.labels || []).map((l) => ({ ...l, displayName: `${l.name} (${g.name})` })))
      : (groupSubgroups.find((g) => Number(g.center_id) === Number(filterCenterId))?.labels || []).map((l) => ({
          ...l,
          displayName: l.name,
        }));

  const visibleSchemes = schemes.filter((scheme) => {
    if (filterCenterId !== "all") {
      if (!groupsCache[scheme.id]?.some((g) => Number(g.id) === Number(filterCenterId))) return false;
    }
    if (filterLabelId !== "all") {
      if (!labelsCache[scheme.id]?.some((l) => Number(l.id) === Number(filterLabelId))) return false;
    }
    return true;
  });

  const renderCard = (scheme) => {
    const isEnabled = scheme.isEnabled !== false;
    const activities = activitiesCache[scheme.id] || [];
    const groups = groupsCache[scheme.id] || [];
    const labels = labelsCache[scheme.id] || [];
    const activityCount = activities.length || (scheme.isSystemDefault ? 3 : 0);
    const totalCriteria =
      activities.reduce((sum, act) => sum + (act.rows?.length || 0), 0) || (scheme.isSystemDefault ? 3 : 0);

    return (
      <View
        key={scheme.id}
        className={`rounded-2xl border border-hairline bg-surface-container-lowest p-5 ${isEnabled ? "" : "opacity-65"}`}
        style={CARD_SHADOW}
      >
        <View className="mb-3 flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <View
              className={`h-10 w-10 items-center justify-center rounded-xl ${
                scheme.isSystemDefault ? "bg-primary-fixed" : "bg-surface-container-high"
              }`}
            >
              <Icon name={scheme.isSystemDefault ? "public" : "description"} size={22} color={COLORS.primary} />
            </View>
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-sm font-sans-bold text-on-surface">
                {scheme.name}
              </Text>
              <Text className="text-[10px] text-outline">{scheme.isSystemDefault ? "(Global)" : "(Custom)"}</Text>
            </View>
          </View>
          <Pressable
            disabled={scheme.isSystemDefault}
            onPress={() => handleToggleStatus(scheme.id, isEnabled)}
            className={`rounded-full border px-2.5 py-0.5 ${
              isEnabled ? "border-hairline bg-primary-fixed" : "border-hairline bg-surface-container-low"
            }`}
          >
            <Text
              className="text-[10px] font-sans-bold"
              style={{ color: isEnabled ? COLORS.primary : COLORS.onSurfaceVariant }}
            >
              {isEnabled ? "Active" : "Inactive"}
            </Text>
          </Pressable>
        </View>

        <Text className="mb-1 text-xs text-on-surface-variant">
          {scheme.isSystemDefault ? "Standard system grading and evaluation rules." : "Customized local grading and evaluation rules."}
        </Text>
        <Text className="mb-3 text-[10px] text-outline">
          Created on: {scheme.isSystemDefault ? "07/12/26" : formatDate(scheme.created_at)}
        </Text>

        <View className="mb-3 border-t border-hairline" />

        <Block
          title={`${groups.length} Groups Associated`}
          items={groups.map((g) => ({ key: String(g.id), label: g.name }))}
          emptyText="No groups assigned yet."
        />
        <Block
          title={`${labels.length} Sub Groups Associated`}
          items={labels.map((l) => ({ key: String(l.id), label: l.name }))}
          emptyText="No sub groups linked."
        />
        <Block
          title={`${activityCount} Activities Linked`}
          items={activities.map((a) => ({ key: String(a.id), label: a.title }))}
          emptyText="No activities linked."
        />

        <View className="flex-row items-center justify-between gap-2 border-t border-hairline pt-3">
          <View className="flex-row items-center gap-1.5">
            {!scheme.isSystemDefault && (
              <>
                <Pressable
                  onPress={() => {
                    const c = (groupsCache[scheme.id] || [])[0];
                    const l = (labelsCache[scheme.id] || [])[0];
                    setEditTarget({ id: scheme.id, name: scheme.name, center_id: c?.id || "", label_id: l?.id || "" });
                  }}
                  className="flex-row items-center gap-1 rounded-lg border border-hairline bg-primary-fixed px-2.5 py-1.5 active:opacity-80"
                >
                  <Icon name="edit" size={14} color={COLORS.primary} />
                  <Text className="text-[11px] font-sans-bold text-primary">Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => confirmDelete(scheme)}
                  className="flex-row items-center gap-1 rounded-lg bg-error-container px-2.5 py-1.5 active:opacity-80"
                >
                  <Icon name="delete" size={14} color={COLORS.error} />
                  <Text className="text-[11px] font-sans-bold" style={{ color: COLORS.error }}>
                    Delete
                  </Text>
                </Pressable>
              </>
            )}
          </View>
          <Pressable
            onPress={() =>
              router.push(scheme.isSystemDefault ? "/counsellor/marking-scheme/default" : `/counsellor/marking-scheme/${scheme.id}`)
            }
            className="flex-row items-center gap-1 active:opacity-70"
          >
            <Text className="text-[11px] font-sans-bold text-primary">View Rules</Text>
            {totalCriteria > 0 && (
              <View className="rounded-full bg-primary-fixed px-1.5 py-0.5">
                <Text className="text-[9px] font-sans-bold text-primary">{totalCriteria}</Text>
              </View>
            )}
            <Icon name="chevron_right" size={16} color={COLORS.primary} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center justify-between gap-3 border-b border-hairline bg-surface px-4 py-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Pressable
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
          >
            <Icon name="arrow_back" size={22} color={COLORS.onSurfaceVariant} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/counsellor/analytics")}
            className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
          >
            <Icon name="home" size={20} color={COLORS.onSurfaceVariant} />
          </Pressable>
          <Text numberOfLines={1} className="flex-1 font-headline-md text-headline-md-mobile text-tertiary">
            Marking Schemes
          </Text>
        </View>
        <Pressable
          onPress={() => setShowNameModal(true)}
          className="h-10 w-10 items-center justify-center rounded-xl bg-primary active:opacity-90"
        >
          <Icon name="add" size={22} color="#fff" />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 112 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View className="gap-5 px-4 py-5">
          <View className="gap-3 rounded-2xl border border-hairline bg-surface-container-lowest p-4" style={CARD_SHADOW}>
            <View>
              <Text className="mb-1.5 text-[10px] font-sans-bold uppercase tracking-wider text-outline">Filter by Group</Text>
              <SchemeSelect
                title="Filter by Group"
                value={filterCenterId}
                onChange={(v) => {
                  setFilterCenterId(String(v));
                  setFilterLabelId("all");
                }}
                options={[{ value: "all", label: "All Groups" }, ...groupSubgroups.map((c) => ({ value: String(c.center_id), label: c.name }))]}
              />
            </View>
            <View>
              <Text className="mb-1.5 text-[10px] font-sans-bold uppercase tracking-wider text-outline">Filter by Sub Group</Text>
              <SchemeSelect
                title="Filter by Sub Group"
                value={filterLabelId}
                disabled={labelOptions.length === 0}
                onChange={(v) => setFilterLabelId(String(v))}
                options={[
                  { value: "all", label: "All Sub Groups" },
                  ...labelOptions.map((l) => ({ value: String(l.id), label: l.displayName || l.name })),
                ]}
              />
            </View>
          </View>

          {visibleSchemes.map(renderCard)}
        </View>
      </ScrollView>

      {toast.show && (
        <View className="absolute bottom-24 left-0 right-0 items-center px-6">
          <View
            className={`flex-row items-center gap-3 rounded-2xl border border-hairline px-6 py-3 ${
              toast.type === "error" ? "bg-error-container" : "bg-surface-container-lowest"
            }`}
            style={CARD_SHADOW}
          >
            <Icon
              name={toast.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toast.type === "error" ? COLORS.error : COLORS.primary}
            />
            <Text
              numberOfLines={2}
              className={`text-sm font-sans-bold ${toast.type === "error" ? "text-on-error-container" : "text-on-surface"}`}
            >
              {toast.message}
            </Text>
          </View>
        </View>
      )}

      {showNameModal && (
        <SchemeNameModal schemes={schemes} onClose={() => setShowNameModal(false)} onCreate={handleCreateScheme} />
      )}
      {editTarget && (
        <SchemeNameModal
          schemes={schemes}
          editingSchemeId={editTarget.id}
          initialName={editTarget.name}
          onClose={() => setEditTarget(null)}
          onCreate={handleUpdateScheme}
        />
      )}

      <BottomNav role="counsellor" />
    </Screen>
  );
}

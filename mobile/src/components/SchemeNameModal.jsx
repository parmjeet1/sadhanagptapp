import React, { useState, useEffect, useMemo } from "react";
import { View, Text, Pressable, Modal, ScrollView, TextInput, ActivityIndicator } from "react-native";
import Icon from "./Icon";
import { COLORS } from "../theme";
import { getGroupSubgroupList } from "../lib/markingScheme";

// Port of web SchemeNameModal: name + group/subgroup assignment tree.
export default function SchemeNameModal({ onClose, onCreate, initialName = "", editingSchemeId = null, schemes = [] }) {
  const [name, setName] = useState(initialName);
  const [groupSubgroups, setGroupSubgroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasInitializedDefaults, setHasInitializedDefaults] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await getGroupSubgroupList();
        const fetched = Array.isArray(list) ? list : list?.data || [];
        setGroupSubgroups(fetched);
        if (editingSchemeId) {
          const initial = [];
          fetched.forEach((g) => {
            if (Number(g.marking_scheme_id) === Number(editingSchemeId)) initial.push({ type: "group", id: String(g.center_id) });
            (g.labels || []).forEach((l) => {
              if (Number(l.marking_scheme_id) === Number(editingSchemeId)) initial.push({ type: "subgroup", id: String(l.id) });
            });
          });
          setSelected(initial);
        }
      } catch (err) {
        console.error("Failed to load modal dropdowns:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [editingSchemeId]);

  const options = useMemo(
    () =>
      groupSubgroups.map((g) => {
        const gMsId = g.marking_scheme_id ? Number(g.marking_scheme_id) : 1;
        const gScheme = schemes.find((s) => s.id === gMsId);
        const gElse = !!gScheme && !gScheme.isSystemDefault && gMsId !== Number(editingSchemeId);
        const labels = (g.labels || []).map((l) => {
          const lMsId = l.marking_scheme_id ? Number(l.marking_scheme_id) : 1;
          const lScheme = schemes.find((s) => s.id === lMsId);
          const lElse = !!lScheme && !lScheme.isSystemDefault && lMsId !== Number(editingSchemeId);
          return { ...l, isAssignedElseWhere: lElse, currentSchemeName: lElse ? lScheme.name : null };
        });
        return { ...g, isAssignedElseWhere: gElse, currentSchemeName: gElse ? gScheme.name : null, availableLabels: labels };
      }),
    [groupSubgroups, editingSchemeId, schemes]
  );

  useEffect(() => {
    if (!editingSchemeId && options.length > 0 && !hasInitializedDefaults) {
      const all = [];
      options.forEach((g) => {
        if (!g.isAssignedElseWhere) all.push({ type: "group", id: String(g.center_id) });
        g.availableLabels.forEach((l) => {
          if (!l.isAssignedElseWhere) all.push({ type: "subgroup", id: String(l.id) });
        });
      });
      setSelected(all);
      setHasInitializedDefaults(true);
    }
  }, [options, editingSchemeId, hasInitializedDefaults]);

  const isChecked = (type, id) => selected.some((a) => a.type === type && a.id === String(id));

  const handleToggle = (type, id) => {
    const checked = isChecked(type, id);
    let next = [...selected];
    if (type === "group") {
      const g = options.find((x) => String(x.center_id) === String(id));
      if (!g) return;
      const subIds = g.availableLabels.map((l) => String(l.id));
      if (checked) {
        next = next.filter((a) => !(a.type === "group" && a.id === String(id)));
        next = next.filter((a) => !(a.type === "subgroup" && subIds.includes(a.id)));
      } else {
        if (!next.some((a) => a.type === "group" && a.id === String(id))) next.push({ type: "group", id: String(id) });
        subIds.forEach((sid) => {
          if (!next.some((a) => a.type === "subgroup" && a.id === sid)) next.push({ type: "subgroup", id: sid });
        });
      }
    } else {
      if (checked) next = next.filter((a) => !(a.type === "subgroup" && a.id === String(id)));
      else next.push({ type: "subgroup", id: String(id) });

      const g = options.find((x) => x.availableLabels.some((l) => String(l.id) === String(id)));
      if (g) {
        const subIds = g.availableLabels.map((l) => String(l.id));
        const allChecked = subIds.every((sid) => next.some((a) => a.type === "subgroup" && a.id === sid));
        const groupChecked = next.some((a) => a.type === "group" && a.id === String(g.center_id));
        if (allChecked && !groupChecked && subIds.length > 0) next.push({ type: "group", id: String(g.center_id) });
        else if (!allChecked && groupChecked) next = next.filter((a) => !(a.type === "group" && a.id === String(g.center_id)));
      }
    }
    setSelected(next);
  };

  const handleCreate = async () => {
    if (name.trim() && !isSubmitting && selected.length > 0) {
      setIsSubmitting(true);
      try {
        await onCreate(name.trim(), selected);
      } catch (err) {
        console.error("Error saving scheme:", err);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const Check = ({ on }) => (
    <View
      className={`h-5 w-5 items-center justify-center rounded border ${on ? "border-primary bg-primary" : "border-outline bg-surface-container-lowest"}`}
    >
      {on && <Icon name="check" size={14} color="#fff" />}
    </View>
  );

  const canSubmit = name.trim() && selected.length > 0 && !isSubmitting;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center px-4" style={{ backgroundColor: "rgba(15,23,42,0.5)" }}>
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View className="max-h-[88%] w-full rounded-3xl bg-surface-container-lowest p-5">
          <Text className="mb-4 text-center text-base font-sans-bold text-on-surface">
            {editingSchemeId ? "Edit Scheme Association" : "Create New Scheme"}
          </Text>

          {loading ? (
            <View className="items-center py-10">
              <ActivityIndicator color={COLORS.primary} />
              <Text className="mt-2 text-xs text-on-surface-variant">Loading options...</Text>
            </View>
          ) : (
            <View className="shrink">
              <Text className="mb-1.5 text-xs font-sans-bold uppercase tracking-wider text-on-surface-variant">
                Scheme Name <Text style={{ color: COLORS.error }}>*</Text>
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Strict Assessment Scheme"
                placeholderTextColor={COLORS.outline}
                onSubmitEditing={handleCreate}
                className="mb-4 rounded-xl border border-hairline bg-surface px-3 py-2.5 text-sm text-on-surface"
              />

              <Text className="mb-1.5 text-xs font-sans-bold uppercase tracking-wider text-on-surface-variant">
                Assign To <Text style={{ color: COLORS.error }}>*</Text>
              </Text>
              <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
                {options.length === 0 ? (
                  <Text className="py-4 text-center text-xs italic text-on-surface-variant">No groups available.</Text>
                ) : (
                  options.map((g) => (
                    <View key={g.center_id} className="mb-3 rounded-xl border border-hairline bg-surface p-3">
                      <Pressable onPress={() => handleToggle("group", g.center_id)} className="flex-row items-center gap-2">
                        <Check on={isChecked("group", g.center_id)} />
                        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
                          <Text className="text-sm font-sans-bold text-on-surface">Group: {g.name}</Text>
                          {g.isAssignedElseWhere && (
                            <Text className="rounded px-1.5 py-0.5 text-[10px]" style={{ color: COLORS.error, backgroundColor: COLORS.errorContainer }}>
                              (Currently in {g.currentSchemeName})
                            </Text>
                          )}
                        </View>
                      </Pressable>
                      {g.availableLabels.length > 0 && (
                        <View className="ml-2 mt-2 gap-2 border-l-2 border-hairline pl-4">
                          {g.availableLabels.map((l) => (
                            <Pressable key={l.id} onPress={() => handleToggle("subgroup", l.id)} className="flex-row items-center gap-2">
                              <Check on={isChecked("subgroup", l.id)} />
                              <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
                                <Text className="text-xs text-on-surface-variant">Subgroup: {l.name}</Text>
                                {l.isAssignedElseWhere && (
                                  <Text className="rounded px-1 py-0.5 text-[9px]" style={{ color: COLORS.error, backgroundColor: COLORS.errorContainer }}>
                                    (Currently in {l.currentSchemeName})
                                  </Text>
                                )}
                              </View>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  ))
                )}
              </ScrollView>

              <View className="mt-3 flex-row gap-3 border-t border-hairline pt-4">
                <Pressable onPress={onClose} className="flex-1 items-center rounded-xl bg-surface-container-low py-3 active:opacity-80">
                  <Text className="text-sm font-sans-bold text-on-surface">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleCreate}
                  disabled={!canSubmit}
                  className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 ${canSubmit ? "active:opacity-90" : "opacity-50"}`}
                >
                  {isSubmitting && <ActivityIndicator size="small" color="#fff" />}
                  <Text className="text-sm font-sans-bold" style={{ color: "#fff" }}>
                    {isSubmitting ? (editingSchemeId ? "Saving..." : "Creating...") : editingSchemeId ? "Save" : "Create"}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

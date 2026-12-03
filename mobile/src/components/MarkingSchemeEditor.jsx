import React, { useState, useEffect, useRef } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Alert, ActivityIndicator, Platform } from "react-native";
import { useRouter } from "expo-router";
import Screen from "./Screen";
import Icon from "./Icon";
import SchemeSelect from "./SchemeSelect";
import TimeCard from "./TimeCard";
import { COLORS } from "../theme";
import {
  getSchemes,
  getSchemeActivities,
  saveScheme,
  getActivities,
  deleteMarkingRuleAPI,
  deleteActivityRulesAPI,
} from "../lib/markingScheme";

// Port of web SchemeDetail (custom scheme rule builder).

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

const OPERATORS = [
  { value: ">=", label: "At Least (≥)", needsValue: true, placeholder: "e.g. 16" },
  { value: "<=", label: "Up To (≤)", needsValue: true, placeholder: "e.g. 30" },
  { value: ">", label: "More Than (>)", needsValue: true, placeholder: "e.g. 10" },
  { value: "<", label: "Less Than (<)", needsValue: true, placeholder: "e.g. 5" },
  { value: "=", label: "Exactly (=)", needsValue: true, placeholder: "e.g. 16" },
  { value: "", label: "Completed / Yes", needsValue: false, placeholder: "" },
];

const UNIT_META = {
  numb: { inputType: "number", placeholder: "e.g. 16", label: "numb", hideOperator: false },
  min: { inputType: "number", placeholder: "e.g. 30", label: "min", hideOperator: false },
  time: { inputType: "time", placeholder: "HH:MM", label: "time", hideOperator: false },
  yes_no: { inputType: "bool", placeholder: "", label: "yes_no", hideOperator: true },
  rounds: { inputType: "number", placeholder: "e.g. 16", label: "rounds", hideOperator: false },
  boolean: { inputType: "bool", placeholder: "", label: "", hideOperator: true },
};
const getUnitMeta = (unit) =>
  UNIT_META[unit] || { inputType: "text", placeholder: "value", label: unit || "", hideOperator: false };

const parseCondition = (conditionStr) => {
  const str = (conditionStr || "").trim();
  for (const op of OPERATORS.filter((o) => o.value)) {
    if (str.startsWith(op.value)) {
      const val = str.substring(op.value.length).trim().replace(/\bboolean\b/gi, "days");
      return { operator: op.value, value: val };
    }
  }
  const opMapWord = {
    "At least": ">=",
    "Up To": "<=",
    "Up to": "<=",
    After: ">",
    Before: "<",
    "Exact Time": "=",
    Yes: "",
    No: "",
    Completed: "",
  };
  for (const [word, opValue] of Object.entries(opMapWord)) {
    if (str.toLowerCase().startsWith(word.toLowerCase())) {
      const val = str.substring(word.length).trim().replace(/\bboolean\b/gi, "days");
      if (word === "Yes" || word === "Completed") return { operator: "", value: "true" };
      if (word === "No") return { operator: "", value: "false" };
      return { operator: opValue, value: val };
    }
  }
  if (str === "Completed" || str === "Yes" || str === "true") return { operator: "", value: "true" };
  if (str === "No" || str === "false") return { operator: "", value: "false" };
  return { operator: "=", value: str.replace(/\bboolean\b/gi, "days") };
};

const MARK_OPTIONS_BASE = [
  ...Array.from({ length: 11 }, (_, i) => i * 5).map((v) => ({ value: v, label: `+${v}` })),
  ...Array.from({ length: 10 }, (_, i) => -(i + 1) * 5).map((v) => ({ value: v, label: String(v) })),
];
// A saved mark that is not in the list (e.g. 7) would otherwise show as the wrong option.
const marksOptionsFor = (marks) => {
  const m = Number(marks) || 0;
  return MARK_OPTIONS_BASE.some((o) => o.value === m) ? MARK_OPTIONS_BASE : [{ value: m, label: `${m > 0 ? "+" : ""}${m}` }, ...MARK_OPTIONS_BASE];
};
const OPERATOR_OPTIONS = OPERATORS.filter((o) => o.value !== "").map((o) => ({ value: o.value, label: o.label }));

const badgeColors = (type) => {
  if (type === "Daily") return { bg: "rgba(29,233,182,0.12)", fg: "#0f766e" };
  if (type === "Weekly") return { bg: "rgba(239,159,39,0.12)", fg: "#b45309" };
  return { bg: COLORS.surfaceContainerHigh, fg: COLORS.onSurfaceVariant };
};

const inputCls = "rounded-xl border border-hairline bg-surface-container-lowest px-3 py-3 text-sm font-sans-bold text-on-surface";

const SchemeTable = ({ data, onUpdateRow, onDeleteRow, onAddRow, onDeleteActivity }) => {
  const meta = getUnitMeta(data.unit);
  const maxMarks = data.rows?.reduce((max, r) => Math.max(max, r.marks || 0), 0) || 0;
  const b = badgeColors(data.badge);

  return (
    <View className="w-full rounded-2xl border border-hairline bg-surface-container-lowest p-4" style={CARD_SHADOW}>
      <View className="flex-row items-center justify-between gap-3 border-b border-hairline pb-4">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-surface-container-low">
            <Text style={{ fontSize: 22 }}>{data.icon || "🎯"}</Text>
          </View>
          <View className="min-w-0 flex-1">
            <Text numberOfLines={2} className="text-base font-sans-bold text-on-surface">{data.title}</Text>
            <View className="mt-1 self-start rounded px-2 py-0.5" style={{ backgroundColor: b.bg }}>
              <Text className="text-[9px] font-sans-bold uppercase tracking-wide" style={{ color: b.fg }}>{data.badge}</Text>
            </View>
          </View>
        </View>
        <View className="items-end gap-2">
          <Pressable
            onPress={() => onDeleteActivity(data.id)}
            className="h-9 w-9 items-center justify-center rounded-full bg-error-container active:opacity-80"
          >
            <Icon name="delete" size={18} color={COLORS.error} />
          </Pressable>
          <View className="flex-row items-center gap-1.5 rounded-lg bg-primary-fixed px-3 py-1.5">
            <Text className="text-[10px] font-sans-bold uppercase tracking-wide text-primary">Max Pts:</Text>
            <Text className="text-base font-sans-bold text-primary">{maxMarks}</Text>
          </View>
        </View>
      </View>

      <View className="gap-3 pt-4">
        {data.rows?.map((row, idx) => (
          <View key={idx} className="gap-2 rounded-xl bg-surface p-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-sans-bold uppercase tracking-wider text-on-surface-variant">Rule {idx + 1}</Text>
              <Pressable onPress={() => onDeleteRow(data.id, idx)} className="h-8 w-8 items-center justify-center rounded-full active:opacity-70">
                <Icon name="delete" size={18} color={COLORS.error} />
              </Pressable>
            </View>

            <Text className="text-[10px] font-sans-bold uppercase tracking-wider text-outline">Condition-Value</Text>
            {meta.inputType === "bool" ? (
              <View className="flex-row gap-1">
                {["true", "false"].map((bv) => {
                  const on = row.value === bv;
                  return (
                    <Pressable
                      key={bv}
                      onPress={() => onUpdateRow(data.id, idx, "value", bv)}
                      className={`h-10 flex-1 items-center justify-center rounded-lg border ${
                        on ? (bv === "true" ? "border-transparent bg-primary" : "border-transparent") : "border-hairline bg-surface-container-lowest"
                      }`}
                      style={on && bv === "false" ? { backgroundColor: COLORS.error } : undefined}
                    >
                      <Text className="text-xs font-sans-bold" style={{ color: on ? "#fff" : COLORS.onSurfaceVariant }}>
                        {bv === "true" ? "Yes" : "No"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : meta.inputType === "time" ? (
              <TimeCard value={row.value == null ? "" : String(row.value)} onChange={(t) => onUpdateRow(data.id, idx, "value", t)} />
            ) : (
              <View className="flex-row items-center">
                <TextInput
                  value={row.value == null ? "" : String(row.value)}
                  onChangeText={(t) => onUpdateRow(data.id, idx, "value", t)}
                  placeholder={meta.inputType === "time" ? "HH:MM" : meta.placeholder}
                  placeholderTextColor={COLORS.outline}
                  keyboardType={meta.inputType === "number" ? "numeric" : Platform.OS === "ios" && meta.inputType === "time" ? "numbers-and-punctuation" : "default"}
                  className={`flex-1 ${inputCls}`}
                />
                {!!meta.label && meta.inputType !== "time" && (
                  <Text className="absolute right-3 text-[11px] font-sans-bold text-outline">{meta.label}</Text>
                )}
              </View>
            )}

            {!meta.hideOperator && (
              <>
                <Text className="text-[10px] font-sans-bold uppercase tracking-wider text-outline">Condition</Text>
                <SchemeSelect
                  title="Condition"
                  value={row.operator || "="}
                  onChange={(v) => onUpdateRow(data.id, idx, "operator", v)}
                  options={OPERATOR_OPTIONS}
                />
              </>
            )}

            <Text className="text-[10px] font-sans-bold uppercase tracking-wider text-outline">Marks</Text>
            <SchemeSelect
              title="Marks"
              value={row.marks || 0}
              onChange={(v) => onUpdateRow(data.id, idx, "marks", Number(v))}
              options={marksOptionsFor(row.marks)}
            />
          </View>
        ))}

        <Pressable
          onPress={() => onAddRow(data.id)}
          className="h-11 flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-primary active:opacity-80"
        >
          <Icon name="add" size={18} color={COLORS.primary} />
          <Text className="text-[13px] font-sans-bold text-primary">Add Rule for {data.title}</Text>
        </Pressable>
      </View>
    </View>
  );
};

export default function MarkingSchemeEditor({ schemeId }) {
  const router = useRouter();
  const [scheme, setScheme] = useState(null);
  const [activities, setActivities] = useState([]);
  const [allActivities, setAllActivities] = useState([]);
  const [activeActivityId, setActiveActivityId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const toastTimer = useRef(null);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast((p) => ({ ...p, show: false })), type === "error" ? 8000 : 3000);
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const resSelectable = await getActivities(schemeId);
        const allActs = resSelectable.activities || [];
        setAllActivities(allActs);

        const resSchemes = await getSchemes(true);
        const current = resSchemes.schemes.find((s) => s.id == schemeId);
        if (current) setScheme(current);

        const resAct = await getSchemeActivities(schemeId);
        const initialized = (resAct.activities || []).map((act) => {
          const matchInfo = allActs.find((a) => String(a.id) === String(act.id)) || {};
          const meta = getUnitMeta(matchInfo.badge || matchInfo.unit || "");
          return {
            ...act,
            unit: matchInfo.badge || matchInfo.unit,
            rows: (act.rows || [])
              .map((r) => {
                const parsed = parseCondition(r.condition);
                let val = parsed.value;
                if (meta.inputType === "number" && val) {
                  const match = String(val).match(/[\d.]+/);
                  if (match) val = match[0];
                }
                return { ...r, operator: meta.hideOperator ? "" : parsed.operator, value: val };
              })
              .sort((a, b) => (Number(b.marks) || 0) - (Number(a.marks) || 0)),
          };
        });
        setActivities(initialized);
      } finally {
        setLoading(false);
      }
    })();
  }, [schemeId]);

  const handleSelectActivity = (actId) => {
    setActiveActivityId(actId);
    if (actId && actId !== "all" && !activities.some((a) => String(a.id) === String(actId))) {
      const actInfo = allActivities.find((a) => String(a.id) === String(actId));
      if (!actInfo) return;
      const unit = actInfo.unit || "";
      const meta = getUnitMeta(unit);
      const newAct = {
        id: actInfo.id,
        title: actInfo.name || actInfo.title,
        icon: actInfo.icon || "🎯",
        badge: actInfo.badge || "daily",
        unit,
        rows: [{ operator: meta.hideOperator ? "" : ">=", value: meta.inputType === "bool" ? "true" : "", marks: 25 }],
      };
      setActivities((prev) => [...prev, newAct]);
      setIsDirty(true);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const payloadActivities = activities.map((act) => ({
        ...act,
        rows: act.rows.map((r) => {
          let conditionStr = r.operator ? `${r.operator} ${r.value}` : String(r.value);
          if (!r.operator && (r.value === "true" || r.value === "Completed" || r.value === "Yes")) conditionStr = "Completed";
          if (!r.operator && (r.value === "false" || r.value === "No")) conditionStr = "No";
          return { id: r.id, condition: conditionStr, operator: r.operator || "=", value: r.value || "", marks: r.marks };
        }),
      }));
      await saveScheme(scheme?.name, payloadActivities, schemeId, false);
      setIsDirty(false);
      showToast("Changes saved successfully!");
    } catch (err) {
      console.error(err);
      if (err.noAnswer) showToast("Waiting response from Server. Entry probably Saved");
      else showToast("Failed to save scheme: " + err.message, "error");
    } finally {
      setIsSaving(false);
    }
  };

  const confirm = (title, message, onConfirm) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", style: "destructive", onPress: onConfirm },
    ]);

  const handleDeleteActivity = (activityId) => {
    confirm("Remove Activity Rules", "Are you sure you want to remove all rules for this activity from the scheme?", async () => {
      try {
        await deleteActivityRulesAPI(schemeId, activityId);
        setActivities((prev) => prev.map((a) => (String(a.id) === String(activityId) ? { ...a, rows: [] } : a)));
        showToast("Activity rules deleted successfully!");
      } catch (err) {
        console.error(err);
        showToast("Failed to delete activity rules: " + err.message, "error");
      }
    });
  };

  const handleDeleteRow = (activityId, rowIdx) => {
    const act = activities.find((a) => String(a.id) === String(activityId));
    if (act && act.rows && act.rows.length === 1) {
      handleDeleteActivity(activityId);
      return;
    }
    const ruleToDelete = act?.rows[rowIdx];
    confirm("Delete Rule", "Are you sure you want to delete this specific rule?", async () => {
      try {
        if (ruleToDelete && ruleToDelete.id) await deleteMarkingRuleAPI(ruleToDelete.id);
        setActivities((prev) =>
          prev.map((a) => {
            if (String(a.id) !== String(activityId)) return a;
            const rows = [...a.rows];
            rows.splice(rowIdx, 1);
            return { ...a, rows };
          })
        );
        showToast("Rule deleted successfully!");
      } catch (err) {
        console.error(err);
        showToast("Failed to delete rule: " + err.message, "error");
      }
    });
  };

  const handleUpdateRow = (activityId, rowIdx, field, value) => {
    setActivities((prev) =>
      prev.map((a) => {
        if (String(a.id) !== String(activityId)) return a;
        const rows = [...a.rows];
        rows[rowIdx] = { ...rows[rowIdx], [field]: value };
        return { ...a, rows };
      })
    );
    setIsDirty(true);
  };

  const handleAddRow = (activityId) => {
    setActivities((prev) =>
      prev.map((a) => {
        if (String(a.id) !== String(activityId)) return a;
        const meta = getUnitMeta(a.unit);
        return {
          ...a,
          rows: [...a.rows, { operator: meta.hideOperator ? "" : ">=", value: meta.inputType === "bool" ? "true" : "", marks: 5 }],
        };
      })
    );
    setIsDirty(true);
  };

  const showAll = activeActivityId === "all" || activeActivityId === "";
  const activeActivity = showAll ? null : activities.find((a) => String(a.id) === String(activeActivityId));

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center justify-between gap-3 border-b border-hairline bg-surface px-4 py-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Pressable
            onPress={() => router.push("/counsellor/marking-scheme")}
            className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
          >
            <Icon name="arrow_back" size={22} color={COLORS.onSurfaceVariant} />
          </Pressable>
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Text numberOfLines={1} className="shrink text-base font-sans-bold text-on-surface">
                {scheme?.name || "Custom Scheme Builder"}
              </Text>
              <View className="rounded-full bg-primary-fixed px-2 py-0.5">
                <Text className="text-[9px] font-sans-bold uppercase text-primary">Builder</Text>
              </View>
            </View>
            <Text numberOfLines={1} className="text-[11px] text-on-surface-variant">View, modify, and add custom rules instantly.</Text>
          </View>
        </View>
        <Pressable
          onPress={handleSave}
          disabled={!isDirty || isSaving}
          className={`flex-row items-center gap-1.5 rounded-xl px-3.5 py-2.5 ${isDirty ? "bg-primary active:opacity-90" : "bg-surface-container-high"}`}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Icon name="save" size={16} color={isDirty ? "#fff" : COLORS.outline} />
          )}
          <Text className="text-[13px] font-sans-bold" style={{ color: isDirty ? "#fff" : COLORS.outline }}>
            {isDirty ? "Save" : "Saved"}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={COLORS.primary} />
          <Text className="mt-2 text-sm text-on-surface-variant">Loading builder...</Text>
        </View>
      ) : (
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
          <Text className="mb-2 text-xs font-sans-bold uppercase tracking-wider text-on-surface-variant">Select Activity to Edit</Text>
          <View className="mb-6">
            <SchemeSelect
              title="Select Activity to Edit"
              value={activeActivityId}
              onChange={(v) => handleSelectActivity(String(v))}
              placeholder="All Activities"
              options={[{ value: "all", label: "All Activities" }, ...allActivities.map((act) => {
                const hasConfig = activities.some((a) => String(a.id) === String(act.id));
                return {
                  value: String(act.id),
                  label: `${hasConfig ? "✓ " : ""}${act.icon ? `${act.icon} ` : ""}${act.name || act.title}`,
                };
              })]}
            />
          </View>

          {showAll ? (
            activities.length > 0 ? (
              <View className="gap-5">
                {activities.map((act) => (
                  <SchemeTable
                    key={act.id}
                    data={act}
                    onUpdateRow={handleUpdateRow}
                    onDeleteRow={handleDeleteRow}
                    onAddRow={handleAddRow}
                    onDeleteActivity={handleDeleteActivity}
                  />
                ))}
              </View>
            ) : (
              <View className="items-center rounded-2xl border border-dashed border-outline bg-surface-container-lowest px-4 py-14">
                <Text className="mb-2 text-base font-sans-bold text-on-surface">No rules yet</Text>
                <Text className="text-center text-[13px] text-on-surface-variant">Choose an activity from the dropdown above to add its rules.</Text>
              </View>
            )
          ) : activeActivity ? (
            <SchemeTable
              data={activeActivity}
              onUpdateRow={handleUpdateRow}
              onDeleteRow={handleDeleteRow}
              onAddRow={handleAddRow}
              onDeleteActivity={handleDeleteActivity}
            />
          ) : (
            <View className="items-center rounded-2xl border border-dashed border-outline bg-surface-container-lowest px-4 py-14">
              <Icon name="touch_app" size={44} color={COLORS.outline} />
              <Text className="mb-2 mt-3 text-base font-sans-bold text-on-surface">Select an Activity</Text>
              <Text className="text-center text-[13px] text-on-surface-variant">
                Choose an activity from the dropdown above to view or modify its rules.
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      {toast.show && (
        <View className="absolute bottom-8 left-0 right-0 items-center px-6">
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
    </Screen>
  );
}

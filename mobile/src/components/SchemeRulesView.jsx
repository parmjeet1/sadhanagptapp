import React, { useMemo, useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import Icon from "./Icon";
import TimeCard from "./TimeCard";
import { SelectField } from "./BottomSheet";
import { COLORS } from "../theme";
import { OPERATORS, describeCondition, maxOfGroup, cleanMarksInput, flipMarksSign } from "../utils/schemeRules";

/**
 * Rules of a marking scheme: a drop-down ("All Activities" or one activity) and one card per activity.
 * Read-only by default (SchemeRulesView); SchemeRulesEditor is the editor for my own scheme.
 * Cards stack vertically so every rule stays readable on a phone.
 */

const GREEN = "#059669";
const NO_UNIT = ["time", "count", "boolean", "yes/no", "numb"];

const groupLabel = (g) => `${g.name}${g.frequency !== "daily" ? ` (${g.frequency})` : ""}`;

export const ActivityFilter = ({ groups, value, onChange }) => (
  <SelectField
    label="Show activity"
    value={value}
    onChange={onChange}
    options={[{ value: "all", label: "All Activities" }, ...groups.map((g) => ({ value: g.key, label: groupLabel(g) }))]}
  />
);

const GroupHeader = ({ group }) => (
  <View
    style={{
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingBottom: 8,
      marginBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: "#f1f5f9",
    }}
  >
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }}>
      <View
        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ fontSize: 16 }}>{group.icon}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontWeight: "800", fontSize: 14, color: COLORS.onSurface }}>
          {group.name}
        </Text>
        <Text style={{ fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", color: COLORS.outline }}>
          {group.frequency}
        </Text>
      </View>
    </View>
    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(16,185,129,0.1)" }}>
      <Text style={{ color: GREEN, fontSize: 12, fontWeight: "800" }}>Max {maxOfGroup(group)} pts</Text>
    </View>
  </View>
);

const cardStyle = {
  borderRadius: 16,
  borderWidth: 1,
  borderColor: "#e2e8f0",
  backgroundColor: "#fff",
  padding: 12,
};

export const SchemeRulesView = ({ groups, emptyText = "No rules to show." }) => {
  const [filter, setFilter] = useState("all");
  const effectiveFilter = filter === "all" || groups.some((g) => g.key === filter) ? filter : "all";
  const shown = useMemo(
    () => (effectiveFilter === "all" ? groups : groups.filter((g) => g.key === effectiveFilter)),
    [groups, effectiveFilter]
  );

  if (!groups.length) {
    return <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant, textAlign: "center", paddingVertical: 24 }}>{emptyText}</Text>;
  }
  return (
    <View style={{ gap: 12 }}>
      <ActivityFilter groups={groups} value={effectiveFilter} onChange={setFilter} />
      {shown.map((g) => (
        <View key={g.key} style={cardStyle}>
          <GroupHeader group={g} />
          {g.rows.map((r, i) => (
            <View
              key={`${r.ruleId ?? "n"}_${i}`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                paddingVertical: 9,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: "#f1f5f9",
              }}
            >
              <Text style={{ flex: 1, fontSize: 14, color: "#334155" }}>{describeCondition(r, g)}</Text>
              <Text style={{ fontWeight: "800", fontSize: 14, color: r.marks > 0 ? GREEN : r.marks < 0 ? "#ef4444" : COLORS.outline }}>
                {r.marks} {r.marks === 1 ? "pt" : "pts"}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};

const fieldLabel = {
  fontSize: 11,
  fontWeight: "700",
  color: COLORS.onSurfaceVariant,
  marginBottom: 4,
};
const inputStyle = {
  borderWidth: 1,
  borderColor: "#e2e8f0",
  borderRadius: 10,
  backgroundColor: "#fff",
  paddingHorizontal: 12,
  paddingVertical: 10,
  fontSize: 15,
  color: COLORS.onSurface,
};

/**
 * Editor for my own scheme. `groups` is the working copy, `onChange` gets the new copy,
 * `addable` are the activities of the default scheme that my scheme does not have yet.
 */
export const SchemeRulesEditor = ({ groups, onChange, addable = [] }) => {
  const [filter, setFilter] = useState("all");
  const effectiveFilter = filter === "all" || groups.some((g) => g.key === filter) ? filter : "all";
  const shown = effectiveFilter === "all" ? groups : groups.filter((g) => g.key === effectiveFilter);

  const updateGroup = (key, fn) => onChange(groups.map((g) => (g.key === key ? fn(g) : g)));
  const updateRow = (key, index, patch) =>
    updateGroup(key, (g) => ({ ...g, rows: g.rows.map((r, i) => (i === index ? { ...r, ...patch } : r)) }));
  const addRow = (key) =>
    updateGroup(key, (g) => ({ ...g, rows: [...g.rows, { ruleId: null, operator: ">=", value: "", marks: 0 }] }));
  const removeRow = (key, index) => updateGroup(key, (g) => ({ ...g, rows: g.rows.filter((_, i) => i !== index) }));
  const addActivity = (key) => {
    const found = addable.find((g) => g.key === key);
    if (!found) return;
    onChange([...groups, { ...found, rows: found.rows.map((r) => ({ ...r, ruleId: null })) }]);
    setFilter(key);
  };

  return (
    <View style={{ gap: 12 }}>
      <ActivityFilter groups={groups} value={effectiveFilter} onChange={setFilter} />

      {shown.map((g) => {
        const unit = String(g.unit || "").trim();
        const valueLabel = unit && !NO_UNIT.includes(unit.toLowerCase()) ? `Value (${unit})` : "Value";
        const isTime = String(g.type).toLowerCase() === "time";
        return (
          <View key={g.key} style={cardStyle}>
            <GroupHeader group={g} />
            <View style={{ gap: 8 }}>
              {g.rows.map((r, i) => (
                <View
                  key={`${r.ruleId ?? "n"}_${i}`}
                  style={{ borderRadius: 12, backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#f1f5f9", padding: 10, gap: 8 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 11, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", color: COLORS.outline }}>
                      Condition {i + 1}
                    </Text>
                    <Pressable
                      accessibilityLabel="Remove this condition"
                      onPress={() => removeRow(g.key, i)}
                      hitSlop={8}
                      style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                    >
                      <Icon name="close" size={18} color="#ef4444" />
                    </Pressable>
                  </View>
                  <SelectField
                    label="When"
                    value={r.operator}
                    options={OPERATORS}
                    onChange={(v) => updateRow(g.key, i, { operator: v })}
                  />
                  {isTime && (
                    <TimeCard
                      label="Time"
                      value={String(r.value ?? "")}
                      onChange={(t) => updateRow(g.key, i, { value: t })}
                    />
                  )}
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {!isTime && (
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={fieldLabel} numberOfLines={1}>{valueLabel}</Text>
                      <TextInput
                        value={String(r.value ?? "")}
                        onChangeText={(t) => updateRow(g.key, i, { value: t })}
                        placeholder={isTime ? "HH:MM" : "Value"}
                        placeholderTextColor={COLORS.outline}
                        keyboardType={isTime ? "default" : "decimal-pad"}
                        style={inputStyle}
                      />
                    </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                        <Text style={[fieldLabel, { color: GREEN, marginBottom: 0 }]}>Marks</Text>
                        <Pressable
                          accessibilityLabel="Plus or minus sign"
                          onPress={() => updateRow(g.key, i, { marks: flipMarksSign(String(r.marks ?? "")) })}
                          hitSlop={6}
                          style={{ paddingHorizontal: 8, height: 22, borderRadius: 6, backgroundColor: "rgba(100,116,139,0.18)", alignItems: "center", justifyContent: "center" }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: "900", color: COLORS.onSurfaceVariant }}>±</Text>
                        </Pressable>
                      </View>
                      <TextInput
                        value={String(r.marks ?? "")}
                        onChangeText={(t) => updateRow(g.key, i, { marks: cleanMarksInput(t) })}
                        keyboardType="numbers-and-punctuation"
                        style={[inputStyle, { textAlign: "center", fontWeight: "800", borderColor: Number(r.marks) < 0 ? "rgba(239,68,68,0.6)" : "rgba(16,185,129,0.5)" }, Number(r.marks) < 0 && { color: "#ef4444" }]}
                      />
                    </View>
                  </View>
                </View>
              ))}
              <Pressable onPress={() => addRow(g.key)} style={{ paddingVertical: 4, paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#0d9488" }}>+ Add condition</Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      {addable.length > 0 && (
        <SelectField
          label="Add rules for another activity"
          value=""
          placeholder="Choose an activity…"
          onChange={addActivity}
          options={addable.map((g) => ({ value: g.key, label: groupLabel(g) }))}
        />
      )}
    </View>
  );
};

export default SchemeRulesView;

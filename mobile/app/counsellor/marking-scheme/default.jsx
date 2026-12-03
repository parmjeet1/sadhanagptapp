import React, { useState, useEffect } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import Screen from "../../../src/components/Screen";
import Icon from "../../../src/components/Icon";
import SchemeSelect from "../../../src/components/SchemeSelect";
import { COLORS } from "../../../src/theme";
import { getDefaultSchemeRules, activityIconFor } from "../../../src/lib/markingScheme";

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

const mapDBRulesToDraftScheme = (rules) => {
  const scheme = {};
  rules.forEach((rule) => {
    const key = `activity_${rule.master_activity_id}`;
    if (!scheme[key]) {
      scheme[key] = {
        id: rule.master_activity_id,
        title: rule.activity_name || "Unknown Activity",
        icon: activityIconFor(rule.activity_name || ""),
        badge: rule.frequency || "Daily",
        maxMarks: rule.is_max_marks ? rule.marks : 25,
        rows: [],
      };
    }
    let conditionStr = rule.condition_value;
    if (rule.condition_operator && rule.condition_operator !== "=") {
      conditionStr = `${rule.condition_operator} ${rule.condition_value}`;
    }
    scheme[key].rows.push({ condition: conditionStr, marks: rule.marks });
    if (rule.is_max_marks) scheme[key].maxMarks = rule.marks;
  });
  return scheme;
};

const parseCondition = (conditionStr) => {
  const opMap = { ">=": "At least", "<=": "Upto", ">": "After", "<": "Before" };
  const str = (conditionStr || "").trim();
  for (const [op, text] of Object.entries(opMap)) {
    if (str.startsWith(op)) {
      const remainder = str.substring(op.length).trim().replace(/\bboolean\b/gi, "days");
      return { value: remainder, rule: text };
    }
  }
  const rules = ["Before", "After", "Up To", "Up to", "At Least", "Exact Time", "Yes", "No"];
  const lowerStr = str.toLowerCase();
  for (const rule of rules) {
    if (lowerStr.startsWith(rule.toLowerCase())) {
      const remainder = str.substring(rule.length).trim().replace(/\bboolean\b/gi, "days");
      let title = rule.toLowerCase() === "up to" ? "Up To" : rule;
      title = title.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
      return { value: remainder || str, rule: title };
    }
  }
  return { value: str.replace(/\bboolean\b/gi, "days"), rule: "" };
};

const marksColor = (m) => (m > 0 ? "#059669" : m === 0 ? COLORS.onSurfaceVariant : "#DC2626");

const SchemeTable = ({ data }) => (
  <View className="w-full rounded-2xl border border-hairline bg-surface-container-lowest p-4" style={CARD_SHADOW}>
    <View className="flex-row items-center justify-between gap-3 border-b border-hairline pb-4">
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low">
          <Text style={{ fontSize: 18 }}>{data.icon}</Text>
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-base font-sans-bold text-on-surface">{data.title}</Text>
          <Text className="text-[11px] font-sans-bold uppercase tracking-wide text-outline">{data.badge} Activity</Text>
        </View>
      </View>
      <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: "rgba(5,150,105,0.1)" }}>
        <Text className="text-xs font-sans-bold" style={{ color: "#059669" }}>Max {data.maxMarks} pts</Text>
      </View>
    </View>

    <View className="pt-4">
      <View className="mb-2 flex-row gap-2 border-b border-hairline px-2 pb-2">
        <Text className="flex-1 text-[10px] font-sans-bold uppercase tracking-wider text-on-surface-variant">Condition-Values</Text>
        <Text className="flex-1 text-[10px] font-sans-bold uppercase tracking-wider text-on-surface-variant">Conditions</Text>
        <Text className="w-16 text-right text-[10px] font-sans-bold uppercase tracking-wider text-on-surface-variant">Marks</Text>
      </View>
      {data.rows && data.rows.length > 0 ? (
        <View className="gap-1">
          {data.rows.map((row, idx) => {
            const parsed = parseCondition(row.condition);
            return (
              <View key={idx} className="min-h-[36px] flex-row items-center gap-2 rounded-lg bg-surface px-2">
                <Text numberOfLines={1} className="flex-1 text-xs font-sans-bold text-on-surface">{parsed.value}</Text>
                <Text numberOfLines={1} className="flex-1 text-xs text-on-surface-variant">{parsed.rule}</Text>
                <Text className="w-16 text-right text-[13px] font-sans-bold" style={{ color: marksColor(row.marks) }}>
                  {row.marks > 0 ? `+${row.marks}` : row.marks} pts
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text className="py-6 text-center text-[13px] text-outline">No conditions configured.</Text>
      )}
    </View>
  </View>
);

export default function DefaultSchemeDetail() {
  const router = useRouter();
  const [originalScheme, setOriginalScheme] = useState({});
  const [available, setAvailable] = useState([]);
  const [selected, setSelected] = useState("all");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setIsLoading(true);
      const rules = await getDefaultSchemeRules();
      if (rules) {
        const mapped = mapDBRulesToDraftScheme(rules);
        setOriginalScheme(mapped);
        const list = Object.entries(mapped).map(([key, d]) => ({ id: key.replace("activity_", ""), name: d.title, icon: d.icon }));
        setAvailable(list);
      } else {
        setOriginalScheme({});
        setAvailable([]);
      }
      setIsLoading(false);
    })();
  }, []);

  const totalActivities = Object.keys(originalScheme).length;
  const totalMarks = Object.values(originalScheme).reduce((acc, c) => acc + c.maxMarks, 0);
  const current = originalScheme[`activity_${selected}`];

  return (
    <Screen edges={["top"]}>
      <View className="border-b border-hairline bg-surface px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable onPress={() => router.back()} className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80">
            <Icon name="arrow_back" size={22} color={COLORS.onSurfaceVariant} />
          </Pressable>
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Text numberOfLines={1} className="shrink text-base font-sans-bold text-on-surface">System Default Rules</Text>
              <View className="rounded-full bg-surface-container-high px-2 py-0.5">
                <Text className="text-[9px] font-sans-bold uppercase text-on-surface-variant">Read Only</Text>
              </View>
            </View>
            <Text className="text-[11px] text-on-surface-variant">View the global evaluation rules.</Text>
          </View>
        </View>
        <View className="mt-3">
          <SchemeSelect
            title="Select Activity"
            value={selected}
            onChange={(v) => setSelected(String(v))}
            placeholder="All Activities"
            options={[{ value: "all", label: "All Activities" }, ...available.map((a) => ({ value: a.id, label: a.name }))]}
          />
        </View>
      </View>

      {isLoading && totalActivities === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={COLORS.primary} />
          <Text className="mt-2 text-sm text-on-surface-variant">Loading default rules...</Text>
        </View>
      ) : (
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
          <View className="mb-6 flex-row gap-4">
            <View className="h-[100px] flex-1 justify-center rounded-2xl border border-hairline bg-surface-container-lowest p-4" style={CARD_SHADOW}>
              <Text className="mb-1 text-[11px] font-sans-bold uppercase tracking-wide text-on-surface-variant">Configured Activities</Text>
              <Text className="text-[28px] font-sans-bold text-on-surface">{totalActivities}</Text>
            </View>
            <View className="h-[100px] flex-1 justify-center rounded-2xl bg-primary p-4" style={CARD_SHADOW}>
              <Text className="mb-1 text-[11px] font-sans-bold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.85)" }}>Max Possible Marks</Text>
              <Text className="text-[28px] font-sans-bold" style={{ color: "#fff" }}>{totalMarks}</Text>
            </View>
          </View>

          {selected === "all" ? (
            totalActivities > 0 ? (
              <View className="gap-5">
                {Object.entries(originalScheme).map(([key, d]) => (
                  <SchemeTable key={key} data={d} />
                ))}
              </View>
            ) : (
              <View className="items-center rounded-2xl border border-dashed border-outline bg-surface-container-lowest px-4 py-12">
                <Icon name="description" size={44} color={COLORS.outline} />
                <Text className="mb-1 mt-3 text-[15px] font-sans-bold text-on-surface">No activities yet</Text>
                <Text className="text-center text-[13px] text-on-surface-variant">
                  There are no rules configured in the default marking scheme yet.
                </Text>
              </View>
            )
          ) : selected ? (
            current ? (
              <SchemeTable key={selected} data={current} />
            ) : (
              <View className="items-center rounded-2xl border border-hairline bg-surface-container-lowest py-12">
                <Text className="font-sans-bold text-on-surface-variant">No rules configured for this activity yet.</Text>
              </View>
            )
          ) : (
            <View className="items-center rounded-2xl border border-dashed border-outline bg-surface-container-lowest px-4 py-12">
              <Icon name="description" size={44} color={COLORS.outline} />
              <Text className="mb-1 mt-3 text-[15px] font-sans-bold text-on-surface">No activities selected</Text>
              <Text className="text-center text-[13px] text-on-surface-variant">
                There are no rules configured in the default marking scheme yet.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

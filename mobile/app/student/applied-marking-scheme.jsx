import React, { useState, useEffect } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator, Modal } from "react-native";
import { useRouter } from "expo-router";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import SadhnaAssistantLauncher from "../../src/components/SadhnaAssistantLauncher";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

// ---- Ported verbatim from web StudentAppliedMarkingScheme.jsx ---- //
const mapDBRulesToDraftScheme = (rules) => {
  const scheme = {};
  rules.forEach((rule) => {
    const key = `activity_${rule.master_activity_id}`;
    if (!scheme[key]) {
      let icon = "\u{1F3AF}";
      const name = (rule.activity_name || "").toLowerCase();
      if (name.includes("chant")) icon = "\u{1F4FF}";
      else if (name.includes("read")) icon = "\u{1F4D6}";
      else if (name.includes("hear")) icon = "\u{1F442}";
      else if (name.includes("service") || name.includes("clean")) icon = "\u{1F9F9}";
      else if (name.includes("shloka") || name.includes("memorise")) icon = "\u{1F4DC}";
      else if (name.includes("sleep")) icon = "\u{1F634}";
      else if (name.includes("wake")) icon = "\u{1F305}";
      else if (name.includes("mangal") || name.includes("aarti")) icon = "\u{1F64F}";

      scheme[key] = {
        id: rule.master_activity_id,
        title: rule.activity_name || "Unknown Activity",
        icon,
        badge: rule.frequency || "Daily",
        maxMarks: rule.is_max_marks ? rule.marks : 0,
        rows: [],
      };
    }

    let conditionStr = rule.condition_value;
    if (rule.condition_operator && rule.condition_operator !== "=") {
      conditionStr = `${rule.condition_operator} ${rule.condition_value}`;
    }

    scheme[key].rows.push({ condition: conditionStr, marks: rule.marks });

    if (rule.is_max_marks) {
      scheme[key].maxMarks = rule.marks;
    }
  });
  return scheme;
};

const parseCondition = (conditionStr) => {
  const opMap = { ">=": "At least", "<=": "Upto", ">": "After", "<": "Before" };
  const str = String(conditionStr ?? "").trim();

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
      let titleCaseRule = rule.toLowerCase() === "up to" ? "Up To" : rule;
      titleCaseRule = titleCaseRule
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
      return { value: remainder || str, rule: titleCaseRule };
    }
  }
  return { value: str.replace(/\bboolean\b/gi, "days"), rule: "" };
};

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

function SchemeTable({ data }) {
  return (
    <View className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-4" style={CARD_SHADOW}>
      <View className="flex-row items-center justify-between pb-4" style={{ borderBottomWidth: 1, borderBottomColor: "#E5E7EB", gap: 12 }}>
        <View className="flex-row items-center" style={{ gap: 12, flex: 1 }}>
          <View className="h-10 w-10 items-center justify-center rounded-full bg-slate-100">
            <Text style={{ fontSize: 18 }}>{data.icon}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", fontSize: 16, color: "#0F172A" }}>{data.title}</Text>
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#94a3b8", textTransform: "uppercase", letterSpacing: 0.5 }}>
              {data.badge} Activity
            </Text>
          </View>
        </View>
        <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: "rgba(5,150,105,0.1)" }}>
          <Text style={{ color: "#059669", fontSize: 13, fontWeight: "700" }}>Max {data.maxMarks} pts</Text>
        </View>
      </View>

      <View className="pt-4">
        <View className="flex-row pb-2 mb-2 px-2" style={{ borderBottomWidth: 1, borderBottomColor: "#E5E7EB" }}>
          <Text style={{ flex: 1, fontSize: 10, fontWeight: "700", color: "#64748B", textTransform: "uppercase", letterSpacing: 1 }}>Condition-Values</Text>
          <Text style={{ flex: 1, fontSize: 10, fontWeight: "700", color: "#64748B", textTransform: "uppercase", letterSpacing: 1 }}>Conditions</Text>
          <Text style={{ flex: 1, fontSize: 10, fontWeight: "700", color: "#64748B", textTransform: "uppercase", letterSpacing: 1, textAlign: "right" }}>Marks</Text>
        </View>

        {data.rows && data.rows.length > 0 ? (
          data.rows.map((row, idx) => {
            const marksColor = row.marks > 0 ? "#059669" : row.marks === 0 ? "#64748B" : "#DC2626";
            const parsed = parseCondition(row.condition);
            return (
              <View
                key={idx}
                className="flex-row items-center px-2 mb-1 rounded-lg"
                style={{ minHeight: 36, backgroundColor: "#f8fafc" }}
              >
                <Text style={{ flex: 1, fontSize: 12, fontWeight: "600", color: "#0F172A", paddingRight: 8 }} numberOfLines={2}>
                  {parsed.value}
                </Text>
                <Text style={{ flex: 1, fontSize: 12, fontWeight: "500", color: "#64748B", paddingRight: 8 }} numberOfLines={2}>
                  {parsed.rule}
                </Text>
                <Text style={{ flex: 1, textAlign: "right", fontSize: 13, fontWeight: "700", color: marksColor }}>
                  {row.marks > 0 ? `+${row.marks}` : row.marks} pts
                </Text>
              </View>
            );
          })
        ) : (
          <Text style={{ textAlign: "center", paddingVertical: 24, color: "#6b7280", fontSize: 13 }}>No conditions configured.</Text>
        )}
      </View>
    </View>
  );
}

export default function StudentAppliedMarkingScheme() {
  const router = useRouter();
  const { userDetails } = useUser();
  const [originalScheme, setOriginalScheme] = useState({});
  const [availableActivities, setAvailableActivities] = useState([]);
  const [selectedActivity, setSelectedActivity] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [schemeMetaData, setSchemeMetaData] = useState({
    schemeName: "Applied Marking Scheme",
    appliedLevel: "System Default",
    groupName: null,
    subgroupName: null,
  });
  const [isLoading, setIsLoading] = useState(true);

  const fetchAppliedRules = () => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);

    getRequest("/applied-marking-scheme", { user_id: userDetails.user_id }, (response) => {
      if (response?.data?.code === 200 && response.data.data) {
        const { scheme_name, applied_level, group_name, subgroup_name, rules } = response.data.data;

        setSchemeMetaData({
          schemeName: scheme_name || "Applied Marking Scheme",
          appliedLevel: applied_level || "System Default",
          groupName: group_name,
          subgroupName: subgroup_name,
        });

        if (Array.isArray(rules) && rules.length > 0) {
          const mapped = mapDBRulesToDraftScheme(rules);
          setOriginalScheme(mapped);

          const activitiesList = Object.entries(mapped).map(([key, data]) => ({
            id: key.replace("activity_", ""),
            name: data.title,
            icon: data.icon,
          }));
          setAvailableActivities(activitiesList);
          if (activitiesList.length > 0) {
            setSelectedActivity((prev) => prev || activitiesList[0].id);
          }
        } else {
          setOriginalScheme({});
          setAvailableActivities([]);
        }
      } else {
        setOriginalScheme({});
        setAvailableActivities([]);
      }
      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchAppliedRules();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  const totalActivities = Object.keys(originalScheme).length;
  const currentTotalMarks = Object.values(originalScheme).reduce((acc, curr) => acc + (Number(curr.maxMarks) || 0), 0);
  const selectedName = availableActivities.find((a) => a.id === selectedActivity)?.name;

  if (isLoading && totalActivities === 0) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center" style={{ gap: 12 }}>
          <ActivityIndicator size="large" color="#14b8a6" />
          <Text style={{ color: "#64748b", fontWeight: "600", fontSize: 14 }}>Loading your applied marking scheme...</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {/* Header */}
      <View className="flex-row items-center px-4 py-4 bg-white" style={{ gap: 8, borderBottomWidth: 1, borderBottomColor: "#E5E7EB" }}>
        <Pressable onPress={() => router.back()} hitSlop={8} className="h-10 w-10 items-center justify-center rounded-full active:opacity-70">
          <Icon name="chevron_left" size={26} color="#64748b" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#0F172A" }}>Marking Schemes</Text>
          <Text style={{ fontSize: 11, color: "#94a3b8", fontWeight: "600" }} numberOfLines={1}>
            {schemeMetaData.schemeName} - {schemeMetaData.appliedLevel}
          </Text>
        </View>
      </View>

      <ScrollView className="flex-1 bg-slate-50" contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* Activity selector */}
        <Pressable
          onPress={() => availableActivities.length > 0 && setPickerOpen(true)}
          className="flex-row items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 mb-5 active:opacity-80"
          style={CARD_SHADOW}
        >
          <View className="flex-row items-center" style={{ gap: 8, flex: 1 }}>
            <Icon name="inventory_2" size={18} color="#14b8a6" />
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#0F172A" }} numberOfLines={1}>
              {availableActivities.length === 0 ? "No Activities Assigned" : selectedName || "Select activity"}
            </Text>
          </View>
          <Icon name="expand_more" size={20} color="#94a3b8" />
        </Pressable>

        {/* KPI section */}
        <View className="flex-row mb-6" style={{ gap: 14 }}>
          <View className="flex-1 justify-center rounded-2xl border border-[#E5E7EB] bg-white p-4" style={[{ height: 100 }, CARD_SHADOW]}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>
              Configured Activities
            </Text>
            <Text style={{ fontSize: 28, fontWeight: "900", color: "#0F172A" }}>{totalActivities}</Text>
          </View>
          <View className="flex-1 justify-center rounded-2xl p-4" style={{ height: 100, backgroundColor: "#0d9488" }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#f0fdfa", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>
              Max Possible Marks
            </Text>
            <Text style={{ fontSize: 28, fontWeight: "900", color: "#fff" }}>{currentTotalMarks}</Text>
          </View>
        </View>

        {/* Scheme table */}
        {selectedActivity ? (
          originalScheme[`activity_${selectedActivity}`] ? (
            <SchemeTable key={selectedActivity} data={originalScheme[`activity_${selectedActivity}`]} />
          ) : (
            <View className="items-center rounded-2xl border border-[#E5E7EB] bg-white py-12">
              <Text style={{ color: "#6b7280", fontWeight: "500" }}>No rules configured for this activity yet.</Text>
            </View>
          )
        ) : (
          <View className="items-center rounded-2xl bg-white py-12 px-4" style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "#d1d5db" }}>
            <Icon name="description" size={44} color="#94a3b8" />
            <Text style={{ marginTop: 12, fontSize: 15, fontWeight: "700", color: "#334155" }}>No activity selected</Text>
            <Text style={{ marginTop: 4, fontSize: 13, color: "#64748b", textAlign: "center" }}>
              Select an activity from the dropdown to inspect its evaluation rules.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Activity picker (replaces the web <select>) */}
      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <Pressable onPress={() => setPickerOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 24 }}>
          <View className="rounded-2xl bg-white" style={{ maxHeight: "70%", overflow: "hidden" }}>
            <ScrollView>
              {availableActivities.map((act) => (
                <Pressable
                  key={act.id}
                  onPress={() => {
                    setSelectedActivity(act.id);
                    setPickerOpen(false);
                  }}
                  className="flex-row items-center justify-between px-5 py-4 active:opacity-70"
                  style={{ borderBottomWidth: 1, borderBottomColor: "#f1f5f9", backgroundColor: act.id === selectedActivity ? "#f0fdfa" : "#fff" }}
                >
                  <Text style={{ fontSize: 14, fontWeight: act.id === selectedActivity ? "800" : "600", color: "#0F172A" }}>
                    {act.icon} {act.name}
                  </Text>
                  {act.id === selectedActivity && <Icon name="check" size={18} color="#0d9488" />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <SadhnaAssistantLauncher bottom={110} />
      <BottomNav role="student" />
    </Screen>
  );
}

import React, { useState, useEffect, useCallback } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { COLORS } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

// Web: /counsellor/subgroup-activities (addActivityPage.jsx). Web read navigation state; mobile reads
// the same keys from route params: /counsellor/subgroup-activities?center_id=..&label_id=..&name=..
export default function SubgroupActivities() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { userDetails } = useUser();

  const center_id = String(params.center_id || "");
  const label_id = String(params.label_id || "");
  const groupName = String(params.name || "Group / Sub-Group");
  const userId = userDetails?.user_id;

  const [activities, setActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const showError = (msg) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(""), 3000);
  };
  const showSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3000);
  };

  const fetchActivities = useCallback(() => {
    if (!userId) return;
    setIsLoading(true);
    getRequest("/selectable-activities-list", { user_id: userId, page_no: 1, center_id, label_id }, (response) => {
      const res = response?.data;
      if (res && res.code === 200) {
        const rawData = Array.isArray(res.data) ? res.data : res.data && Array.isArray(res.data.data) ? res.data.data : [];
        setActivities(rawData.filter((a) => a.status === 1)); // assigned only
      } else {
        showError("Failed to fetch activities");
      }
      setIsLoading(false);
    });
  }, [userId, center_id, label_id]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // Same as web: simulated removal (UI only)
  const handleRemoveActivity = (activityId) => {
    Alert.alert("Remove activity", "Are you sure you want to remove this activity from the group?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          showSuccess("Activity removed successfully (Simulated)");
          setActivities((prev) => prev.filter((a) => a.master_activity_id !== activityId));
        },
      },
    ]);
  };

  return (
    <Screen edges={["top"]}>
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingHorizontal: 16,
            paddingVertical: 14,
            backgroundColor: "#fff",
            borderBottomWidth: 1,
            borderBottomColor: "#e5e7eb",
          }}
        >
          <Pressable onPress={() => router.back()} hitSlop={8} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Icon name="arrow_back" size={24} color={COLORS.onSurfaceVariant} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: COLORS.onSurface }}>{groupName}</Text>
            <Text style={{ fontSize: 11, fontWeight: "500", color: COLORS.primary, marginTop: 2 }}>
              Activities assigned to this sub-group
            </Text>
          </View>
        </View>

        {!!errorMessage && (
          <View style={{ position: "absolute", top: 80, left: 16, right: 16, zIndex: 50, alignItems: "center" }}>
            <View style={{ backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fee2e2", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 16 }}>
              <Text style={{ color: "#dc2626", fontWeight: "700", fontSize: 13 }}>{errorMessage}</Text>
            </View>
          </View>
        )}
        {!!successMessage && (
          <View style={{ position: "absolute", top: 80, left: 16, right: 16, zIndex: 50, alignItems: "center" }}>
            <View style={{ backgroundColor: "#f0fdf4", borderWidth: 1, borderColor: "#dcfce7", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 16 }}>
              <Text style={{ color: "#15803d", fontWeight: "700", fontSize: 13 }}>{successMessage}</Text>
            </View>
          </View>
        )}

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <View
            style={{
              backgroundColor: "#fff",
              borderRadius: 20,
              borderWidth: 1,
              borderColor: "#e5e7eb",
              padding: 20,
              minHeight: 400,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "900",
                color: COLORS.onSurfaceVariant,
                letterSpacing: 1,
                textTransform: "uppercase",
                paddingBottom: 12,
                marginBottom: 20,
                borderBottomWidth: 1,
                borderBottomColor: "#f3f4f6",
              }}
            >
              Assigned Activities
            </Text>

            {isLoading ? (
              <View style={{ paddingVertical: 80, alignItems: "center" }}>
                <ActivityIndicator size="large" color={COLORS.primary} />
              </View>
            ) : activities.length === 0 ? (
              <View style={{ paddingVertical: 60, alignItems: "center" }}>
                <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#f3f4f6", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                  <Icon name="assignment_turned_in" size={40} color="#d1d5db" />
                </View>
                <Text style={{ fontSize: 16, fontWeight: "700", color: COLORS.onSurface, marginBottom: 4 }}>No activities assigned</Text>
                <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant, textAlign: "center", lineHeight: 21 }}>
                  This sub-group currently doesn't have any custom activities assigned to it.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 16 }}>
                {activities.map((activity) => (
                  <View
                    key={activity.master_activity_id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: 16,
                      backgroundColor: "#f8fafc",
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "rgba(229,231,235,0.5)",
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, flex: 1 }}>
                      <View style={{ width: 44, height: 44, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, alignItems: "center", justifyContent: "center" }}>
                        <Icon name="check_circle_outline" size={20} color={COLORS.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: "700", color: COLORS.onSurface, fontSize: 14 }}>{activity.name}</Text>
                        <Text style={{ fontSize: 10, fontWeight: "500", color: COLORS.outline, textTransform: "capitalize", marginTop: 4 }}>
                          {activity.activity_type || "Activity Task"}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      onPress={() => handleRemoveActivity(activity.master_activity_id)}
                      style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e5e7eb" }}
                    >
                      <Icon name="close" size={18} color={COLORS.outline} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <View style={{ marginTop: 32, paddingTop: 24, borderTopWidth: 1, borderTopColor: "#f3f4f6", alignItems: "flex-end" }}>
              <Pressable
                onPress={() => router.push({ pathname: "/counsellor/custom-activities", params: { center_id, label_id } })}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 24, paddingVertical: 14, backgroundColor: COLORS.primary, borderRadius: 16 }}
              >
                <Icon name="add" size={20} color="#fff" />
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>Add Custom Activities</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>
    </Screen>
  );
}

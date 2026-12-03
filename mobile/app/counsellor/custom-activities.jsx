import React, { useState, useEffect, useCallback } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Image, ActivityIndicator, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import CreateNewActivity from "../../src/components/CreateNewActivity";
import { SelectField } from "../../src/components/BottomSheet";
import { COLORS } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const CARD = {
  backgroundColor: "#fff",
  borderRadius: 20,
  borderWidth: 1,
  borderColor: "#e5e7eb",
  padding: 16,
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

const SELECTION_LIMIT = 50;

// Web: /counsellor/custom-activities. Web used navigation state; mobile reads the same keys from
// route params: /counsellor/custom-activities?center_id=..&label_id=..
export default function CustomActivities() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { userDetails } = useUser();

  const initialCenterId = String(params.center_id || params.centerId || "");
  const initialLabelId = String(params.label_id || params.labelId || "");
  const userId = userDetails?.user_id;

  const [assignedActivities, setAssignedActivities] = useState([]);
  const [availableActivities, setAvailableActivities] = useState([]);
  const [centers, setCenters] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState(initialCenterId);
  const [selectedLabel, setSelectedLabel] = useState(initialLabelId);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [isCreateActivityOpen, setIsCreateActivityOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  // True while an assign request is in flight: stops repeated taps from sending the same request again.
  const [isAssigning, setIsAssigning] = useState(false);
  // Built-in activities (original_status === 1) just removed from this group/sub-group. The server still lists
  // built-ins as "added", so the removal is remembered here (this screen only) and shown red with a "+" to add back.
  const [removedBuiltIns, setRemovedBuiltIns] = useState([]);
  const removalScope = `${selectedGroup}|${selectedLabel || ""}`;

  const showError = (msg) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(""), 3000);
  };
  const showSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3000);
  };

  const fetchCenters = useCallback(() => {
    if (!userId) return;
    getRequest("/group-subgroup-list", { user_id: userId }, (response) => {
      const res = response?.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setCenters(res.data);
        if (initialCenterId) {
          const center = res.data.find((c) => String(c.center_id) === String(initialCenterId));
          if (center) setLabels(center.labels || []);
        }
      }
    });
  }, [userId, initialCenterId]);

  // All assigned activities (status === 1)
  const fetchAssignedActivities = useCallback(() => {
    if (!selectedGroup || !userId) return;
    const payload = {
      user_id: userId,
      page_no: 1,
      center_id: selectedGroup,
      label_id: selectedLabel || "",
      rowSelected: 1000,
    };
    getRequest("/selectable-activities-list", payload, (response) => {
      const res = response?.data;
      if (res && res.code === 200) {
        const rawData = Array.isArray(res.data) ? res.data : res.data && Array.isArray(res.data.data) ? res.data.data : [];
        setAssignedActivities(
          rawData
            .filter((s) => s.status === 1)
            .map((s) => ({
              id: s.master_activity_id,
              name: s.name,
              activity_type: s.activity_type || "Activity",
              status: s.status,
              original_status: s.original_status,
            }))
        );
      }
    });
  }, [userId, selectedGroup, selectedLabel]);

  // Paginated available activities (status !== 1)
  const fetchAvailableActivities = useCallback(
    (pageNum = 1, shouldAppend = false) => {
      if (!selectedGroup || !userId) return;
      setIsLoading(true);
      const payload = {
        user_id: userId,
        page_no: pageNum,
        center_id: selectedGroup,
        label_id: selectedLabel || "",
        search_text: searchQuery,
        rowSelected: 15,
        only_available: 1,
      };
      getRequest("/selectable-activities-list", payload, (response) => {
        const res = response?.data;
        if (res && res.code === 200) {
          const rawData = Array.isArray(res.data) ? res.data : res.data && Array.isArray(res.data.data) ? res.data.data : [];
          const mapped = rawData
            .filter((s) => s.status !== 1)
            .map((s) => ({
              id: s.master_activity_id,
              name: s.name,
              activity_type: s.activity_type || "Activity",
              status: s.status,
              original_status: s.original_status,
              own_by: s.own_by,
              avatar: s.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=random&format=png`,
            }));
          setAvailableActivities((prev) => (shouldAppend ? [...prev, ...mapped] : mapped));
          setTotalPages(res.total_page || 1);
        }
        setIsLoading(false);
      });
    },
    [userId, selectedGroup, selectedLabel, searchQuery]
  );

  useEffect(() => {
    fetchCenters();
  }, [fetchCenters]);

  useEffect(() => {
    if (selectedGroup) {
      const center = centers.find((c) => String(c.center_id) === String(selectedGroup));
      setLabels(center?.labels || []);
    } else {
      setLabels([]);
      setSelectedLabel("");
    }
  }, [selectedGroup, centers]);

  useEffect(() => {
    if (selectedGroup) {
      fetchAssignedActivities();
      fetchAvailableActivities(1, false);
      setPage(1);
      setSelectedStudents([]);
    } else {
      setAssignedActivities([]);
      setAvailableActivities([]);
    }
  }, [selectedGroup, selectedLabel, searchQuery, fetchAssignedActivities, fetchAvailableActivities]);

  const toggleStudent = (id) => {
    setSelectedStudents((prev) => {
      if (prev.includes(id)) return prev.filter((sid) => sid !== id);
      if (prev.length >= SELECTION_LIMIT) {
        showError(`Max ${SELECTION_LIMIT} activities selected.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleBulkAssign = () => {
    if (isAssigning) return;
    if (!selectedGroup) return showError("Please select a Group first.");
    setIsAssigning(true);
    const payload = {
      user_id: userId,
      master_activity_ids: selectedStudents,
      center_id: selectedGroup,
      label_id: selectedLabel || "0",
    };
    postRequest("/assign-group-activities", payload, (res) => {
      setIsAssigning(false);
      const data = res?.data;
      if (data?.status === 1) {
        showSuccess(data.message || "Activities assigned successfully");
        fetchAssignedActivities();
        fetchAvailableActivities(1, false);
        setPage(1);
        setSelectedStudents([]);
      } else {
        showError(data?.message || "Failed to assign activities");
      }
    });
  };

  const handleRemoveGroupCustomActivity = (activityId, name, activity) => {
    if (!selectedGroup) return showError("Please select a Group first.");
    Alert.alert("Remove activity", `Remove "${name}" from this group? This will delete all student logs for it in this group.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          const payload = { center_id: selectedGroup, label_id: selectedLabel || "0", master_activity_id: activityId };
          postRequest("/delete-assigned-custom-activity", payload, (res) => {
            const data = res?.data;
            if (data?.status === 1) {
              showSuccess(data.message?.[0] || "Removed custom activity successfully");
              // Built-ins do not move to "Available" (the server always counts them as added): keep them in red with a "+".
              if (activity?.original_status === 1) {
                setRemovedBuiltIns((prev) =>
                  prev.some((x) => x.id === activityId && x.scope === removalScope) ? prev : [...prev, { ...activity, scope: removalScope }]
                );
              }
              fetchAssignedActivities();
              fetchAvailableActivities(1, false);
              setPage(1);
            } else {
              showError(data?.message?.[0] || "Failed to remove custom activity");
            }
          });
        },
      },
    ]);
  };

  // "+" on a red (removed) built-in: assign it to the group/sub-group again.
  const handleReaddBuiltIn = (activityId) => {
    if (isAssigning) return;
    if (!selectedGroup) return showError("Please select a Group first.");
    setIsAssigning(true);
    const payload = { user_id: userId, master_activity_ids: [activityId], center_id: selectedGroup, label_id: selectedLabel || "0" };
    postRequest("/assign-group-activities", payload, (res) => {
      setIsAssigning(false);
      const data = res?.data;
      if (data?.status === 1) {
        showSuccess(data.message?.[0] || "Activity added back");
        setRemovedBuiltIns((prev) => prev.filter((x) => !(x.id === activityId && x.scope === removalScope)));
        fetchAssignedActivities();
        fetchAvailableActivities(1, false);
      } else {
        showError(data?.message?.[0] || data?.message || "Failed to add activity back");
      }
    });
  };

  // Resolves to true when the server saved the activity, false when it did not (the form uses this).
  const handleCreateActivity = (activityData) => {
    const payload = {
      counsellor_id: userId,
      name: activityData.name,
      activity_type: activityData.activityType,
      unit: activityData.unit,
      target: activityData.target || 0,
    };
    return new Promise((resolve) => {
      postRequest("/create-custom-activity", payload, (res) => {
        const data = res?.data;
        if (data?.status === 1) {
          showSuccess(data.message || "Custom activity created successfully");
          setIsCreateActivityOpen(false);
          fetchAvailableActivities(1, false);
          setPage(1);
          resolve(true);
        } else {
          const msg = Array.isArray(data?.message) ? data.message.join(" ") : data?.message;
          showError(msg || "Failed to create custom activity");
          resolve(false);
        }
      }).catch(() => {
        showError("Could not reach the server. Please try again.");
        resolve(false);
      });
    });
  };

  const handleDeleteCustomActivity = (activityId, name) => {
    Alert.alert("Delete activity", `Permanently delete "${name}"? This removes it from ALL groups and deletes all student records.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          postRequest("/delete-custom-activity", { master_activity_id: activityId, user_id: userId }, (res) => {
            const data = res?.data;
            if (data?.status === 1) {
              showSuccess(data.message?.[0] || "Custom activity deleted successfully");
              fetchAvailableActivities(1, false);
              setPage(1);
            } else {
              showError(data?.message?.[0] || "Failed to delete custom activity");
            }
          });
        },
      },
    ]);
  };

  const groupOptions = [{ value: "", label: "-- Select Group --" }, ...centers.map((c) => ({ value: c.center_id, label: c.name }))];
  const labelOptions = [{ value: "", label: "All Sub-Groups" }, ...labels.map((l) => ({ value: l.id, label: l.name }))];

  return (
    <Screen edges={["top"]}>
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        {/* Header */}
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
            <Text style={{ fontSize: 17, fontWeight: "700", color: COLORS.onSurface }}>Custom Activities</Text>
            <Text style={{ fontSize: 11, fontWeight: "500", color: COLORS.primary, marginTop: 2 }}>
              Assign custom activities to groups and sub-groups
            </Text>
          </View>
        </View>

        {!!errorMessage && (
          <View style={{ position: "absolute", top: 80, left: 16, right: 16, zIndex: 50, alignItems: "center" }}>
            <View style={{ backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fee2e2", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 16 }}>
              <Text style={{ color: "#dc2626", fontWeight: "700", fontSize: 13, textAlign: "center" }}>{errorMessage}</Text>
            </View>
          </View>
        )}
        {!!successMessage && (
          <View style={{ position: "absolute", top: 80, left: 16, right: 16, zIndex: 50, alignItems: "center" }}>
            <View style={{ backgroundColor: "#f0fdf4", borderWidth: 1, borderColor: "#dcfce7", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 16 }}>
              <Text style={{ color: "#15803d", fontWeight: "700", fontSize: 13, textAlign: "center" }}>{successMessage}</Text>
            </View>
          </View>
        )}

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: selectedStudents.length > 0 ? 220 : 130, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Selectors */}
          <View style={{ ...CARD, gap: 12 }}>
            <SelectField label="Group" value={selectedGroup} options={groupOptions} onChange={(v) => setSelectedGroup(String(v))} />
            <SelectField label="Sub-Group (Label)" value={selectedLabel} options={labelOptions} onChange={(v) => setSelectedLabel(String(v))} />
          </View>

          {!selectedGroup ? (
            <View style={{ ...CARD, alignItems: "center", paddingVertical: 48 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                <Icon name="groups" size={32} color={COLORS.primary} />
              </View>
              <Text style={{ fontSize: 18, fontWeight: "800", color: COLORS.onSurface, marginBottom: 8 }}>Select a Group</Text>
              <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant, textAlign: "center" }}>
                Please select a group above to view, assign, and manage custom activities.
              </Text>
            </View>
          ) : (
            <>
              {/* Already added */}
              <View style={CARD}>
                <Text style={{ fontSize: 12, fontWeight: "900", color: COLORS.onSurfaceVariant, letterSpacing: 1, textTransform: "uppercase", marginBottom: 16 }}>
                  Already Added Activities
                </Text>
                {assignedActivities.length === 0 ? (
                  <Text style={{ textAlign: "center", paddingVertical: 32, fontSize: 12, color: COLORS.outline }}>
                    No activities added to this group yet.
                  </Text>
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {assignedActivities.map((a) => {
                      if (removedBuiltIns.some((x) => x.id === a.id && x.scope === removalScope)) {
                        return (
                          <View
                            key={a.id}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 8,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 12,
                              borderWidth: 1,
                              borderColor: "rgba(248,113,113,0.4)",
                              backgroundColor: "rgba(239,68,68,0.05)",
                              maxWidth: "100%",
                            }}
                          >
                            <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: "#ef4444", textTransform: "lowercase", flexShrink: 1 }}>
                              {a.name}
                            </Text>
                            <Pressable
                              onPress={() => handleReaddBuiltIn(a.id)}
                              disabled={isAssigning}
                              hitSlop={8}
                              style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#ef4444", alignItems: "center", justifyContent: "center", opacity: isAssigning ? 0.5 : 1 }}
                            >
                              <Icon name="add" size={14} color="#fff" />
                            </Pressable>
                          </View>
                        );
                      }
                      return (
                      <View
                        key={a.id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: "rgba(34,197,94,0.3)",
                          backgroundColor: "rgba(34,197,94,0.05)",
                          maxWidth: "100%",
                        }}
                      >
                        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: "#22c55e", textTransform: "lowercase", flexShrink: 1 }}>
                          {a.name}
                        </Text>
                        <Pressable onPress={() => handleRemoveGroupCustomActivity(a.id, a.name, a)} hitSlop={8}>
                          <Icon name="close" size={14} color="#22c55e" />
                        </Pressable>
                      </View>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Available */}
              <View style={CARD}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, fontWeight: "900", color: COLORS.onSurfaceVariant, letterSpacing: 1, textTransform: "uppercase" }}>
                    Available Activities
                  </Text>
                  <Pressable
                    onPress={() => setIsCreateActivityOpen(true)}
                    style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#eff6ff", borderRadius: 8 }}
                  >
                    <Icon name="add" size={14} color={COLORS.primary} />
                    <Text style={{ fontSize: 11, fontWeight: "700", color: COLORS.primary }}>Add Custom</Text>
                  </Pressable>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 12, marginBottom: 16 }}>
                  <Icon name="search" size={18} color={COLORS.outline} />
                  <TextInput
                    placeholder="Search activities..."
                    placeholderTextColor={COLORS.outline}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    style={{ flex: 1, paddingVertical: 10, paddingLeft: 8, fontSize: 13, color: COLORS.onSurface }}
                  />
                </View>

                <View style={{ gap: 8 }}>
                  {availableActivities.length === 0 ? (
                    <Text style={{ textAlign: "center", paddingVertical: 32, fontSize: 12, color: COLORS.outline }}>
                      {isLoading ? "Loading..." : "No available activities found."}
                    </Text>
                  ) : (
                    availableActivities.map((a) => {
                      const isSelected = selectedStudents.includes(a.id);
                      const isCustom = a.original_status === 3 || a.own_by !== 0;
                      return (
                        <Pressable
                          key={a.id}
                          onPress={() => toggleStudent(a.id)}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: 12,
                            gap: 8,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: isSelected ? "rgba(29,233,182,0.4)" : "transparent",
                            backgroundColor: isSelected ? "rgba(29,233,182,0.05)" : "#f8fafc",
                          }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                            <Image source={{ uri: a.avatar }} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: "#e5e7eb" }} />
                            <View style={{ flex: 1 }}>
                              <Text numberOfLines={1} style={{ fontWeight: "700", fontSize: 14, color: COLORS.onSurface }}>{a.name}</Text>
                              <Text numberOfLines={1} style={{ fontSize: 10, color: COLORS.outline, textTransform: "capitalize", marginTop: 2 }}>
                                {a.activity_type}
                              </Text>
                            </View>
                          </View>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            {isCustom && (
                              <Pressable
                                onPress={() => handleDeleteCustomActivity(a.id, a.name)}
                                style={{ width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(239,68,68,0.1)" }}
                              >
                                <Icon name="delete" size={16} color="#ef4444" />
                              </Pressable>
                            )}
                            <View
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 8,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: isSelected ? "#1de9b6" : "#e2e8f0",
                              }}
                            >
                              <Icon name={isSelected ? "check" : "add"} size={16} color={isSelected ? "#042C53" : COLORS.onSurfaceVariant} />
                            </View>
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                </View>

                {page < totalPages && (
                  <Pressable
                    onPress={() => {
                      const nextPage = page + 1;
                      setPage(nextPage);
                      fetchAvailableActivities(nextPage, true);
                    }}
                    disabled={isLoading}
                    style={{ marginTop: 12, paddingVertical: 10, backgroundColor: "#f8fafc", borderRadius: 12, alignItems: "center", opacity: isLoading ? 0.5 : 1 }}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <Text style={{ fontSize: 12, fontWeight: "700", color: COLORS.onSurfaceVariant }}>Load More Activities</Text>
                    )}
                  </Pressable>
                )}
              </View>
            </>
          )}
        </ScrollView>

        {/* Action dock */}
        {selectedStudents.length > 0 && (
          <View
            style={{
              position: "absolute",
              bottom: 100,
              left: 16,
              right: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: "#e2e8f0",
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 14,
              shadowColor: "#0f172a",
              shadowOpacity: 0.15,
              shadowRadius: 20,
              elevation: 10,
            }}
          >
            <View>
              <Text style={{ fontSize: 13, fontWeight: "900", color: COLORS.onSurface, marginBottom: 4 }}>{selectedStudents.length} Selected</Text>
              <Pressable onPress={() => setSelectedStudents([])}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#ef4444" }}>Clear selection</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={handleBulkAssign}
              disabled={isAssigning}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, opacity: isAssigning ? 0.6 : 1 }}
            >
              <Icon name="person_add" size={16} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>{isAssigning ? "Assigning..." : "Assign Activities"}</Text>
            </Pressable>
          </View>
        )}

        <CreateNewActivity isOpen={isCreateActivityOpen} onClose={() => setIsCreateActivityOpen(false)} onSave={handleCreateActivity} error={errorMessage} />

        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}

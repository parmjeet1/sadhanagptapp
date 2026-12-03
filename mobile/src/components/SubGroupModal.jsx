import React, { useState, useEffect } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, Modal } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { COLORS } from "../theme";
import { getRequest, postRequest } from "../services/api";
import { processResponse } from "../utils/apiUtils";

// Props (same as web): isOpen, onClose, userDetails, centerId, groupName, onLabelsUpdated
export default function SubGroupModal({ isOpen, onClose, userDetails, centerId, groupName, onLabelsUpdated }) {
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null); // { label_id, label_name }

  useEffect(() => {
    if (isOpen && centerId) fetchLabels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, centerId]);

  const showErr = (m) => {
    setErrorMsg(m);
    setTimeout(() => setErrorMsg(""), 3000);
  };

  const fetchLabels = () => {
    setIsLoading(true);
    getRequest("/lable-list", { user_id: userDetails.user_id, center_id: centerId }, (response) => {
      setIsLoading(false);
      const res = response?.data;
      if (res && res.code === 200 && Array.isArray(res.data)) setLabels(res.data);
    });
  };

  const handleAddLabel = () => {
    if (!newLabelName.trim()) return;
    const addedName = newLabelName.trim();
    postRequest("/add-lable", { user_id: userDetails.user_id, center_id: centerId, lable_name: addedName }, (response) => {
      const resData = response?.data;
      if (resData?.code === 200) {
        setNewLabelName("");
        if (resData.data && resData.data.label_id) {
          setLabels((prev) => [...prev, { label_id: resData.data.label_id, label_name: addedName }]);
        } else {
          fetchLabels();
        }
        if (onLabelsUpdated) onLabelsUpdated();
      } else {
        showErr(processResponse(resData)?.message || "Failed to add sub-group");
      }
    });
  };

  const handleSaveEdit = () => {
    if (!editingName.trim()) {
      setEditingId(null);
      return;
    }
    const name = editingName.trim();
    const id = editingId;
    postRequest("/edit-lable", { user_id: userDetails.user_id, label_id: id, lable_name: name }, (response) => {
      const resData = response?.data;
      if (resData?.code === 200) {
        setEditingId(null);
        setLabels((prev) => prev.map((l) => (l.label_id === id ? { ...l, label_name: name } : l)));
        if (onLabelsUpdated) onLabelsUpdated();
      } else {
        showErr(processResponse(resData)?.message || "Failed to edit sub-group");
      }
    });
  };

  const confirmDeleteLabel = () => {
    if (!deleteTarget) return;
    const { label_id: labelId } = deleteTarget;
    postRequest("/delete-lable", { user_id: userDetails.user_id, label_id: labelId }, (response) => {
      const resData = response?.data;
      setDeleteTarget(null);
      if (resData?.code === 200) {
        setLabels((prev) => prev.filter((l) => l.label_id !== labelId));
        if (onLabelsUpdated) onLabelsUpdated();
      } else {
        showErr(
          (processResponse(resData)?.message || "Failed to delete sub-group") +
            (resData?.error_detail ? ` — ${resData.error_detail}` : "")
        );
      }
    });
  };

  const sectionLabel = {
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.outline,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 8,
  };

  return (
    <>
      <BottomSheet visible={isOpen} onClose={onClose}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: 24, fontWeight: "800", color: COLORS.onSurface }}>Mentee Sub Groups</Text>
          <Pressable
            onPress={onClose}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#f3f4f6", alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="close" size={18} color={COLORS.onSurfaceVariant} />
          </Pressable>
        </View>

        {!!errorMsg && (
          <View style={{ backgroundColor: "#fef2f2", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 }}>
            <Text style={{ color: "#dc2626", fontSize: 13, fontWeight: "700", textAlign: "center" }}>{errorMsg}</Text>
          </View>
        )}

        <View>
          <Text style={sectionLabel}>Select Group</Text>
          <View style={{ padding: 16, backgroundColor: "#f9fafb", borderRadius: 16, flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontWeight: "700", color: COLORS.onSurfaceVariant }}>{groupName || "Current Group"}</Text>
            <Icon name="expand_more" size={18} color={COLORS.outline} />
          </View>
        </View>

        <View>
          <Text style={sectionLabel}>Available Sub Groups</Text>
          {isLoading ? (
            <View style={{ paddingVertical: 16 }}>
              <ActivityIndicator size="small" color={COLORS.primary} />
            </View>
          ) : (
            <View style={{ gap: 8, marginBottom: 12 }}>
              {labels.length === 0 ? (
                <Text style={{ fontSize: 14, color: COLORS.outline, fontStyle: "italic", textAlign: "center", paddingVertical: 8 }}>
                  No sub-groups exist yet.
                </Text>
              ) : (
                labels.map((lbl) => (
                  <View
                    key={lbl.label_id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      backgroundColor: "#fff",
                      borderWidth: 1,
                      borderColor: "#f3f4f6",
                      padding: 12,
                      borderRadius: 16,
                    }}
                  >
                    {editingId === lbl.label_id ? (
                      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <TextInput
                          value={editingName}
                          onChangeText={setEditingName}
                          autoFocus
                          style={{
                            flex: 1,
                            backgroundColor: "#f9fafb",
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: "700",
                            borderWidth: 1,
                            borderColor: "#bfdbfe",
                            color: COLORS.onSurface,
                          }}
                        />
                        <Pressable onPress={handleSaveEdit} style={{ padding: 6, backgroundColor: "#dbeafe", borderRadius: 12 }}>
                          <Icon name="check" size={18} color={COLORS.primary} />
                        </Pressable>
                        <Pressable onPress={() => setEditingId(null)} style={{ padding: 6, backgroundColor: "#f3f4f6", borderRadius: 12 }}>
                          <Icon name="close" size={18} color={COLORS.onSurfaceVariant} />
                        </Pressable>
                      </View>
                    ) : (
                      <>
                        <Text style={{ fontWeight: "700", color: COLORS.onSurface, fontSize: 14, paddingLeft: 8, flex: 1 }}>
                          {lbl.label_name}
                        </Text>
                        <View style={{ flexDirection: "row", gap: 4 }}>
                          <Pressable
                            onPress={() => {
                              setEditingId(lbl.label_id);
                              setEditingName(lbl.label_name);
                            }}
                            style={{ padding: 8 }}
                          >
                            <Icon name="edit" size={18} color={COLORS.outline} />
                          </Pressable>
                          <Pressable
                            onPress={() => setDeleteTarget({ label_id: lbl.label_id, label_name: lbl.label_name })}
                            style={{ padding: 8 }}
                          >
                            <Icon name="delete" size={18} color={COLORS.outline} />
                          </Pressable>
                        </View>
                      </>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
            <TextInput
              placeholder="Add custom sub group..."
              placeholderTextColor={COLORS.outline}
              value={newLabelName}
              onChangeText={setNewLabelName}
              onSubmitEditing={handleAddLabel}
              returnKeyType="done"
              style={{
                flex: 1,
                backgroundColor: "#f8fafc",
                borderRadius: 16,
                paddingVertical: 16,
                paddingHorizontal: 20,
                fontSize: 15,
                fontWeight: "500",
                color: COLORS.onSurface,
              }}
            />
            <Pressable
              onPress={handleAddLabel}
              disabled={!newLabelName.trim()}
              style={{
                width: 56,
                height: 56,
                backgroundColor: COLORS.primary,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                opacity: newLabelName.trim() ? 1 : 0.5,
              }}
            >
              <Icon name="add" size={26} color="#fff" />
            </Pressable>
          </View>
        </View>
      </BottomSheet>

      {/* Delete confirmation: students are NOT deleted; their sub-group is cleared to Uncategorised (backend-enforced). */}
      <Modal visible={!!deleteTarget} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.6)", justifyContent: "center", padding: 24 }}>
          <View style={{ backgroundColor: "#fff", borderRadius: 24, padding: 24, alignItems: "center" }}>
            <View
              style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "#fef2f2", alignItems: "center", justifyContent: "center", marginBottom: 16 }}
            >
              <Icon name="warning" size={32} color="#ef4444" />
            </View>
            <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.onSurface, marginBottom: 8, textAlign: "center" }}>
              Delete '{deleteTarget?.label_name}'?
            </Text>
            <Text style={{ color: COLORS.onSurfaceVariant, fontSize: 14, lineHeight: 21, textAlign: "center", marginBottom: 24 }}>
              Students in this subgroup will NOT be deleted. Their Group stays unchanged, but their Subgroup will be cleared to
              Uncategorised.{"\n\n"}This action cannot be undone.
            </Text>
            <Pressable
              onPress={confirmDeleteLabel}
              style={{ width: "100%", backgroundColor: "#ef4444", paddingVertical: 14, borderRadius: 16, alignItems: "center", marginBottom: 12 }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Delete Subgroup</Text>
            </Pressable>
            <Pressable
              onPress={() => setDeleteTarget(null)}
              style={{ width: "100%", backgroundColor: "#f3f4f6", paddingVertical: 14, borderRadius: 16, alignItems: "center" }}
            >
              <Text style={{ color: "#374151", fontWeight: "700" }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

export { SubGroupModal };

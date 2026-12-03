import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import {
  ConfirmDialog,
  TextPromptSheet,
  RadioRow,
  InlineCreateRow,
  SectionLabel,
  SearchBox,
  ManageListSheet,
} from "./MenteeUi";
import { COLORS } from "../theme";
import { getRequest, postRequest, deleteRequest } from "../services/api";

// "Assign Group" window for ONE or MORE mentees - the same screen and the same server calls as the
// Assign Group window of the Mentees / Group Management page. Port of web components/counsellor/AssignGroupSheet.jsx:
//   GET /group-list, GET /lable-list, POST /assign-student-center-label, POST /add-new-group, POST /add-lable
// plus "Manage Groups" / "Manage Subgroups" (rename, delete, add): POST /edit-center, DELETE /delete-center,
//   POST /add-lable, POST /edit-lable, POST /delete-lable
//
// props: open, onClose(), userId, studentIds[], title, currentGroupName?, currentSubgroupName? (used to pre-select),
//        onAssigned(message) (called after a successful save), onChanged() (called after a group / subgroup was
//        renamed or deleted, so the screen behind can reload its names)
//
// Native note: the Manage windows replace the main sheet while they are open (one Modal at a time), the choices made in
// the main sheet are kept.

const messageOf = (data, fallback) => (Array.isArray(data?.message) ? data.message[0] : data?.message) || fallback;

const ErrorLine = ({ text }) =>
  text ? <Text style={{ color: "#ef4444", fontSize: 13, fontWeight: "600" }}>{text}</Text> : null;

export default function AssignGroupSheet({
  open,
  onClose,
  userId,
  studentIds = [],
  title,
  currentGroupName,
  currentSubgroupName,
  onAssigned,
  onChanged,
}) {
  const [centers, setCenters] = useState([]);
  const [labels, setLabels] = useState([]);
  const [group, setGroup] = useState("");
  const [label, setLabel] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [labelSearch, setLabelSearch] = useState("");
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [creatingLabel, setCreatingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Manage Groups / Manage Subgroups
  const [manageGroupsOpen, setManageGroupsOpen] = useState(false);
  const [editGroupTarget, setEditGroupTarget] = useState(null); // { id, name }
  const [deleteGroupTarget, setDeleteGroupTarget] = useState(null);
  const [manageLabelsOpen, setManageLabelsOpen] = useState(false);
  const [labelsForManage, setLabelsForManage] = useState([]);
  const [newManageLabel, setNewManageLabel] = useState("");
  const [editLabelTarget, setEditLabelTarget] = useState(null); // { label_id, label_name }
  const [editLabelDraft, setEditLabelDraft] = useState("");
  const [deleteLabelTarget, setDeleteLabelTarget] = useState(null);

  // the mentee's current names are only read when the window opens (a later rename must not reset the choice)
  const currentNames = useRef({ group: currentGroupName, label: currentSubgroupName });
  useEffect(() => {
    currentNames.current = { group: currentGroupName, label: currentSubgroupName };
  }, [currentGroupName, currentSubgroupName]);

  const loadLabels = useCallback(
    (centerId, wantedName) => {
      if (!centerId) {
        setLabels([]);
        return;
      }
      getRequest("/lable-list", { user_id: userId, center_id: centerId }, (response) => {
        const res = response?.data;
        if (res?.code === 200 && Array.isArray(res.data)) {
          const list = res.data.map((l) => ({ id: l.label_id, name: l.label_name }));
          setLabels(list);
          if (wantedName) {
            const found = list.find((l) => l.name === wantedName);
            if (found) setLabel(found.id);
          }
        }
      });
    },
    [userId]
  );

  const reloadCenters = useCallback(() => {
    getRequest("/group-list", { user_id: userId, page_no: 1 }, (r) => {
      if (r?.data?.code === 200 && Array.isArray(r.data.data)) setCenters(r.data.data);
    });
  }, [userId]);

  // Each time the window opens: start clean, load the groups, and pre-select the mentee's current group / subgroup
  useEffect(() => {
    if (!open) return;
    setGroup("");
    setLabel("");
    setLabels([]);
    setGroupSearch("");
    setLabelSearch("");
    setCreatingGroup(false);
    setNewGroupName("");
    setCreatingLabel(false);
    setNewLabelName("");
    setError("");
    setSaving(false);
    setManageGroupsOpen(false);
    setManageLabelsOpen(false);
    setEditGroupTarget(null);
    setDeleteGroupTarget(null);
    setEditLabelTarget(null);
    setDeleteLabelTarget(null);
    getRequest("/group-list", { user_id: userId, page_no: 1 }, (response) => {
      const res = response?.data;
      if (res?.code === 200 && Array.isArray(res.data)) {
        setCenters(res.data);
        const wanted = currentNames.current;
        const current = wanted.group ? res.data.find((c) => c.name === wanted.group) : null;
        if (current) {
          setGroup(current.center_id);
          loadLabels(current.center_id, wanted.label);
        }
      }
    });
  }, [open, userId, loadLabels]);

  const pickGroup = (centerId) => {
    setGroup(centerId);
    setLabel("");
    setLabelSearch("");
    loadLabels(centerId);
  };

  const createGroup = () => {
    const name = newGroupName.trim();
    if (!name) return;
    postRequest("/add-new-group", { user_id: userId, name, city: "" }, (response) => {
      const data = response?.data;
      if (data?.status === 1 || data?.code === 200) {
        const newId = data?.data?.center_id || data?.data?.id;
        setNewGroupName("");
        setCreatingGroup(false);
        reloadCenters();
        if (newId) pickGroup(newId);
      } else {
        setError(messageOf(data, "Failed to create group"));
      }
    });
  };

  const createLabel = () => {
    const name = newLabelName.trim();
    if (!name || !group) return;
    postRequest("/add-lable", { user_id: userId, center_id: group, lable_name: name }, (response) => {
      const data = response?.data;
      if (data?.code === 200) {
        setNewLabelName("");
        setCreatingLabel(false);
        loadLabels(group);
        if (data.data?.label_id) setLabel(data.data.label_id);
      } else {
        setError(messageOf(data, "Failed to create subgroup"));
      }
    });
  };

  const submitEditGroup = () => {
    const name = editGroupTarget?.name?.trim();
    if (!name) {
      setError("Group name cannot be empty");
      return;
    }
    postRequest("/edit-center", { user_id: userId, center_id: editGroupTarget.id, name }, (response) => {
      const data = response?.data;
      if (data?.code === 200 || data?.status === 1) {
        setEditGroupTarget(null);
        setError("");
        reloadCenters();
        onChanged?.();
      } else {
        setError(messageOf(data, "Failed to update group"));
      }
    });
  };

  const submitDeleteGroup = () => {
    if (!deleteGroupTarget) return;
    const target = deleteGroupTarget;
    // '/delete-center' is DELETE-only on the backend
    deleteRequest("/delete-center", { user_id: userId, center_id: target.id }, (response) => {
      const data = response?.data;
      if (data?.code === 200 || data?.status === 1) {
        if (group === target.id) {
          setGroup("");
          setLabel("");
          setLabels([]);
        }
        setDeleteGroupTarget(null);
        setError("");
        reloadCenters();
        onChanged?.();
      } else {
        setDeleteGroupTarget(null);
        setError(messageOf(data, "Failed to delete group"));
      }
    });
  };

  const reloadManageLabels = (centerId) => {
    getRequest("/lable-list", { user_id: userId, center_id: centerId }, (response) => {
      const res = response?.data;
      if (res?.code === 200 && Array.isArray(res.data)) setLabelsForManage(res.data);
    });
    loadLabels(centerId);
  };

  const openManageLabels = () => {
    if (!group) {
      setError("Select a group first to manage its subgroups");
      return;
    }
    setError("");
    setManageLabelsOpen(true);
    reloadManageLabels(group);
  };

  const addLabelInManage = () => {
    const name = newManageLabel.trim();
    if (!name) return;
    postRequest("/add-lable", { user_id: userId, center_id: group, lable_name: name }, (response) => {
      const data = response?.data;
      if (data?.code === 200) {
        setNewManageLabel("");
        setError("");
        reloadManageLabels(group);
      } else {
        setError(messageOf(data, "Failed to add sub-group"));
      }
    });
  };

  const submitEditLabel = () => {
    const name = editLabelDraft.trim();
    if (!name) {
      setEditLabelTarget(null);
      return;
    }
    postRequest("/edit-lable", { user_id: userId, label_id: editLabelTarget.label_id, lable_name: name }, (response) => {
      const data = response?.data;
      if (data?.code === 200) {
        setEditLabelTarget(null);
        setError("");
        reloadManageLabels(group);
        onChanged?.();
      } else {
        setError(messageOf(data, "Failed to rename sub-group"));
      }
    });
  };

  const submitDeleteLabel = () => {
    if (!deleteLabelTarget) return;
    const target = deleteLabelTarget;
    postRequest("/delete-lable", { user_id: userId, label_id: target.label_id }, (response) => {
      const data = response?.data;
      if (data?.code === 200) {
        if (label === target.label_id) setLabel("");
        setDeleteLabelTarget(null);
        setError("");
        reloadManageLabels(group);
        onChanged?.();
      } else {
        setDeleteLabelTarget(null);
        setError(messageOf(data, "Failed to delete sub-group"));
      }
    });
  };

  const save = () => {
    if (!group) {
      setError("Select a group for assignment");
      return;
    }
    setSaving(true);
    setError("");
    postRequest(
      "/assign-student-center-label",
      { user_id: userId, student_ids: studentIds, center_id: group, label_id: label },
      (res) => {
        setSaving(false);
        const data = res?.data;
        if (data?.status === 1) {
          onAssigned?.(messageOf(data, "Students assigned successfully"));
          onClose?.();
        } else {
          setError(messageOf(data, "Failed to assign students"));
        }
      }
    );
  };

  const shownGroups = centers.filter((c) => c.name.toLowerCase().includes(groupSearch.trim().toLowerCase()));
  const shownLabels = labels.filter((l) => l.name.toLowerCase().includes(labelSearch.trim().toLowerCase()));
  const groupName = centers.find((c) => c.center_id === group)?.name || "";
  const count = studentIds.length;

  const anySubOpen = manageGroupsOpen || manageLabelsOpen || !!editGroupTarget || !!deleteGroupTarget || !!editLabelTarget || !!deleteLabelTarget;
  const emptyNote = (text) => (
    <Text style={{ textAlign: "center", color: COLORS.outline, fontStyle: "italic", paddingVertical: 10 }}>{text}</Text>
  );

  return (
    <>
      {/* Main window */}
      <BottomSheet visible={!!open && !anySubOpen} onClose={onClose} dismissable={!saving}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Text numberOfLines={2} style={{ flex: 1, fontSize: 20, fontWeight: "900", color: COLORS.onSurface }}>
            {title || `Assign ${count} Student${count !== 1 ? "s" : ""}`}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close"
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#f3f4f6", alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="close" size={16} color="#6b7280" />
          </Pressable>
        </View>

        <View>
          <SectionLabel
            right={
              <Pressable onPress={() => setManageGroupsOpen(true)}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#2563eb" }}>Manage Groups</Text>
              </Pressable>
            }
          >
            Select Group
          </SectionLabel>
          <SearchBox value={groupSearch} onChange={setGroupSearch} placeholder="Search or select group..." />
          {shownGroups.length === 0
            ? emptyNote("No groups match.")
            : shownGroups.map((c) => (
                <RadioRow key={c.center_id} selected={group === c.center_id} label={c.name} onPress={() => pickGroup(c.center_id)} />
              ))}
          <InlineCreateRow
            label="Create New Group"
            placeholder="New group name..."
            value={newGroupName}
            onChange={setNewGroupName}
            onSubmit={createGroup}
            isOpen={creatingGroup}
            setOpen={(v) => {
              setCreatingGroup(v);
              if (!v) setNewGroupName("");
            }}
          />
        </View>

        <View>
          <SectionLabel
            right={
              <Pressable disabled={!group} onPress={openManageLabels} style={{ opacity: group ? 1 : 0.4 }}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#2563eb" }}>Manage Subgroups</Text>
              </Pressable>
            }
          >
            Select Subgroup
          </SectionLabel>
          {!group ? (
            <Text style={{ textAlign: "center", color: COLORS.outline, fontStyle: "italic", paddingVertical: 14, backgroundColor: "#f8fafc", borderRadius: 16 }}>
              Select a group first
            </Text>
          ) : (
            <>
              <SearchBox value={labelSearch} onChange={setLabelSearch} placeholder="Search or select subgroup..." />
              {shownLabels.length === 0
                ? emptyNote("No subgroups match.")
                : shownLabels.map((l) => <RadioRow key={l.id} selected={label === l.id} label={l.name} onPress={() => setLabel(l.id)} />)}
              <InlineCreateRow
                label="Create New Subgroup"
                placeholder="New subgroup name..."
                value={newLabelName}
                onChange={setNewLabelName}
                onSubmit={createLabel}
                isOpen={creatingLabel}
                setOpen={(v) => {
                  setCreatingLabel(v);
                  if (!v) setNewLabelName("");
                }}
              />
            </>
          )}
        </View>

        <ErrorLine text={error} />
        <Pressable
          onPress={save}
          disabled={!group || saving}
          style={{ backgroundColor: "#2563eb", borderRadius: 16, paddingVertical: 16, alignItems: "center", opacity: !group || saving ? 0.4 : 1 }}
        >
          <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>
            {saving ? "Saving..." : groupName ? `Save: ${groupName}` : "Save"}
          </Text>
        </Pressable>
      </BottomSheet>

      {/* Manage Groups */}
      <ManageListSheet
        visible={!!open && manageGroupsOpen && !editGroupTarget && !deleteGroupTarget}
        onClose={() => setManageGroupsOpen(false)}
        title="Manage Groups"
        emptyText="No groups created yet."
        rows={centers.map((c) => ({ id: c.center_id, name: c.name }))}
        onEdit={(r) => setEditGroupTarget({ id: r.id, name: r.name })}
        onDelete={(r) => setDeleteGroupTarget({ id: r.id, name: r.name })}
        footer={<ErrorLine text={error} />}
      />
      <TextPromptSheet
        visible={!!open && !!editGroupTarget}
        title="Rename Group"
        value={editGroupTarget?.name || ""}
        onChange={(v) => setEditGroupTarget({ ...editGroupTarget, name: v })}
        placeholder="Group name"
        submitLabel="Save Changes"
        onSubmit={submitEditGroup}
        onClose={() => setEditGroupTarget(null)}
      />
      <ConfirmDialog
        isOpen={!!open && !!deleteGroupTarget}
        title={`Delete '${deleteGroupTarget?.name}'?`}
        message={
          "All students currently assigned to this group will be moved to Uncategorised and their subgroup assignment will be cleared.\n\nTheir accounts and Sadhna records will NOT be deleted.\n\nThis action cannot be undone."
        }
        confirmLabel="Delete Group"
        onConfirm={submitDeleteGroup}
        onCancel={() => setDeleteGroupTarget(null)}
      />

      {/* Manage Subgroups */}
      <ManageListSheet
        visible={!!open && manageLabelsOpen && !editLabelTarget && !deleteLabelTarget}
        onClose={() => setManageLabelsOpen(false)}
        title="Manage Subgroups"
        emptyText="No subgroups exist yet."
        rows={labelsForManage.map((l) => ({ id: l.label_id, name: l.label_name, raw: l }))}
        onEdit={(r) => {
          setEditLabelTarget(r.raw);
          setEditLabelDraft(r.name);
        }}
        onDelete={(r) => setDeleteLabelTarget(r.raw)}
        footer={
          <View style={{ gap: 8 }}>
            {groupName ? <Text style={{ color: COLORS.outline, fontWeight: "700", fontSize: 13 }}>{groupName}</Text> : null}
            <ErrorLine text={error} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput
                placeholder="Add subgroup..."
                placeholderTextColor={COLORS.outline}
                value={newManageLabel}
                onChangeText={setNewManageLabel}
                onSubmitEditing={addLabelInManage}
                style={{ flex: 1, backgroundColor: "#f8fafc", borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, fontWeight: "600", color: COLORS.onSurface }}
              />
              <Pressable
                onPress={addLabelInManage}
                disabled={!newManageLabel.trim()}
                accessibilityLabel="Add subgroup"
                style={{ width: 50, height: 50, backgroundColor: "#2563eb", borderRadius: 16, alignItems: "center", justifyContent: "center", opacity: newManageLabel.trim() ? 1 : 0.5 }}
              >
                <Icon name="add" size={22} color="#fff" />
              </Pressable>
            </View>
          </View>
        }
      />
      <TextPromptSheet
        visible={!!open && !!editLabelTarget}
        title="Rename Subgroup"
        value={editLabelDraft}
        onChange={setEditLabelDraft}
        placeholder="Subgroup name"
        submitLabel="Save Changes"
        onSubmit={submitEditLabel}
        onClose={() => setEditLabelTarget(null)}
      />
      <ConfirmDialog
        isOpen={!!open && !!deleteLabelTarget}
        title={`Delete '${deleteLabelTarget?.label_name}'?`}
        message={
          "Students in this subgroup will NOT be deleted. Their Group stays unchanged, but their Subgroup will be cleared to Uncategorised.\n\nThis action cannot be undone."
        }
        confirmLabel="Delete Subgroup"
        onConfirm={submitDeleteLabel}
        onCancel={() => setDeleteLabelTarget(null)}
      />
    </>
  );
}

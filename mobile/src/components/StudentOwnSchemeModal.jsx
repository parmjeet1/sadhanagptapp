import React, { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, Modal, ScrollView } from "react-native";
import Icon from "./Icon";
import { SchemeRulesView } from "./SchemeRulesView";
import { COLORS } from "../theme";
import { fetchStudentOwnScheme } from "../lib/myScheme";
import { groupRules } from "../utils/schemeRules";
import { hideFloatingIcons } from "../lib/floatingVisibility";

/**
 * Read-only bottom sheet for a counsellor: the custom ("My Marking Scheme") rules of one student.
 * Props: studentId, studentName, onClose. Render it conditionally (mounted = open).
 */
const StudentOwnSchemeModal = ({ studentId, studentName, onClose }) => {
  const [state, setState] = useState({ status: "loading", data: null, message: "" });

  useEffect(() => {
    let cancelled = false;
    fetchStudentOwnScheme(studentId).then((r) => {
      if (!cancelled) setState(r.ok ? { status: "ok", data: r.data, message: "" } : { status: "error", data: null, message: r.message });
    });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  useEffect(() => hideFloatingIcons(), []);

  const groups = useMemo(() => groupRules(state.data?.rules || []), [state.data]);
  const overridden = !!state.data?.overridden;
  const using = !!state.data?.using_own;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)" }} />
        <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: "90%", overflow: "hidden" }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderBottomColor: "#f1f5f9",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontWeight: "800", fontSize: 16, color: COLORS.onSurface }}>
                {studentName || "Student"}
              </Text>
              <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>Own marking scheme (view only)</Text>
            </View>
            <Pressable accessibilityLabel="Close" onPress={onClose} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}>
              <Icon name="close" size={22} color="#64748b" />
            </Pressable>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 32, gap: 12 }}>
            {state.status === "loading" && (
              <Text style={{ fontSize: 14, textAlign: "center", color: COLORS.onSurfaceVariant, paddingVertical: 16 }}>Loading…</Text>
            )}
            {state.status === "error" && (
              <Text style={{ fontSize: 14, textAlign: "center", color: "#ef4444", paddingVertical: 16 }}>{state.message}</Text>
            )}
            {state.status === "ok" && (
              <>
                <Text style={{ fontSize: 12, fontWeight: "600", color: COLORS.onSurfaceVariant }}>
                  {overridden
                    ? "A counsellor's group scheme is in use for this student; the own scheme applies again if it is removed."
                    : using
                      ? "This student is scored with their own scheme."
                      : "This student is using the Default Scheme."}
                </Text>
                <SchemeRulesView groups={groups} emptyText="This student has not made a custom scheme." />
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default StudentOwnSchemeModal;

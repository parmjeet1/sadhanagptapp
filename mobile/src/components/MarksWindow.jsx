import React, { useCallback, useEffect, useMemo, useState } from "react";
import { hideFloatingIcons } from "../lib/floatingVisibility";
import { View, Text, Pressable, Modal, ScrollView, Linking, KeyboardAvoidingView, Platform } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Icon from "./Icon";
import { SchemeRulesView, SchemeRulesEditor } from "./SchemeRulesView";
import { COLORS } from "../theme";
import {
  fetchMarksBreakdown,
  fetchDefaultRules,
  fetchMyScheme,
  switchMyScheme,
  saveMyScheme,
  deleteMyRule,
} from "../lib/myScheme";
import { groupRules, withoutIds, findProblem, toSavePayload, colorForPercent } from "../utils/schemeRules";

/**
 * The window that opens from the Marks circle (bottom sheet).
 *  1st screen ("score"): Today's Sadhana Score. The arrow beside the title shows the marks of each activity.
 *     Tapping the circle goes to the second screen.
 *  2nd screen ("schemes"): tabs Counsellor's (when one applies) | Default | Custom. The custom scheme can be
 *     created, edited and switched on or off.
 * Props: scoreData { percentage, earnedMarks, maxMarks }, activityDate (YYYY-MM-DD), onClose, onChanged.
 */

const todayString = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const prettyDate = (s) => {
  const d = new Date(`${s}T00:00:00`);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const TEAL = "#0d9488";
const GREEN = "#059669";

const Btn = ({ label, onPress, disabled, variant = "primary" }) => (
  <Pressable
    disabled={disabled}
    onPress={onPress}
    style={{
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: variant === "primary" ? TEAL : "#f1f5f9",
      opacity: disabled ? 0.6 : 1,
    }}
  >
    <Text style={{ fontWeight: "800", fontSize: 14, color: variant === "primary" ? "#fff" : "#334155" }}>{label}</Text>
  </Pressable>
);

const RetryLine = ({ text, onRetry }) => (
  <View style={{ alignItems: "center", paddingVertical: 8 }}>
    <Text style={{ fontSize: 14, color: "#ef4444", marginBottom: 6 }}>{text}</Text>
    <Pressable onPress={onRetry}>
      <Text style={{ fontSize: 12, fontWeight: "800", color: TEAL }}>Try again</Text>
    </Pressable>
  </View>
);

const Loading = () => <Text style={{ fontSize: 14, textAlign: "center", color: COLORS.onSurfaceVariant, paddingVertical: 12 }}>Loading…</Text>;

const ScoreRing = ({ percentage, onPress }) => {
  const { color } = colorForPercent(percentage);
  const SIZE = 128;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percentage)) / 100) * circumference;
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Open the marking scheme"
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        backgroundColor: "#fff",
        borderWidth: 1,
        borderColor: "#e5e7eb",
        alignItems: "center",
        justifyContent: "center",
        elevation: 4,
        shadowColor: "#000",
        shadowOpacity: 0.1,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
      }}
    >
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={radius} fill="none" stroke="#f3f4f6" strokeWidth={8} />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <Text style={{ color, fontSize: 30, fontWeight: "900", lineHeight: 34 }}>{percentage}%</Text>
      <Text style={{ fontSize: 10, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", color: "#64748b", marginTop: 2 }}>
        Marks
      </Text>
    </Pressable>
  );
};

const MarksWindow = ({ scoreData, activityDate, onClose, onChanged }) => {
  const date = activityDate || todayString();
  const percentage = Number(scoreData?.percentage) || 0;
  const earned = scoreData?.earnedMarks || 0;
  const max = scoreData?.maxMarks || 0;

  const [view, setView] = useState("score");
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState("default");
  const [breakdown, setBreakdown] = useState({ status: "idle", data: null });
  const [mine, setMine] = useState({ status: "idle", data: null });
  const [defaults, setDefaults] = useState({ status: "idle", groups: [] });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadBreakdown = useCallback(() => {
    setBreakdown((b) => ({ status: "loading", data: b.data }));
    fetchMarksBreakdown(date).then((r) => setBreakdown(r.ok ? { status: "ok", data: r.data } : { status: "error", data: null }));
  }, [date]);

  const loadMine = useCallback(() => {
    setMine((m) => ({ status: "loading", data: m.data }));
    return fetchMyScheme().then((r) => {
      setMine(r.ok ? { status: "ok", data: r.data } : { status: "error", data: null });
      return r;
    });
  }, []);

  const loadDefaults = useCallback(() => {
    setDefaults((d) => ({ status: "loading", groups: d.groups }));
    fetchDefaultRules().then((r) =>
      setDefaults(r.ok ? { status: "ok", groups: groupRules(r.data) } : { status: "error", groups: [] })
    );
  }, []);

  const toggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && (breakdown.status === "idle" || breakdown.status === "error")) loadBreakdown();
  };

  const openSchemes = () => {
    setView("schemes");
    setNotice(null);
    if (mine.status === "idle") {
      loadMine().then((r) => {
        if (r.ok && r.data?.counsellor_scheme) setTab("counsellor");
      });
    }
    if (defaults.status === "idle") loadDefaults();
  };

  const my = mine.data;
  const hasOwn = !!my?.scheme;
  const usingOwn = !!my?.using_own;
  const source = my?.applied_source || "default";
  const counsellorScheme = source === "group" || source === "subgroup";
  const cs = my?.counsellor_scheme || null;
  const csGroups = useMemo(() => groupRules(cs?.rules || []), [cs]);
  const threeTabs = !!cs;
  const ownGroups = useMemo(() => groupRules(my?.rules || []), [my]);
  const addable = useMemo(() => defaults.groups.filter((g) => !draft.some((d) => d.key === g.key)), [defaults.groups, draft]);

  const afterChange = () => {
    if (onChanged) onChanged();
  };

  const switchTo = async (useOwn) => {
    setBusy(true);
    setNotice(null);
    const r = await switchMyScheme(useOwn);
    setBusy(false);
    if (!r.ok) {
      setNotice({ type: "error", text: r.message });
      return;
    }
    setNotice({ type: "ok", text: r.message || (useOwn ? "Your own marking scheme is now in use." : "You are using the default marking scheme.") });
    await loadMine();
    afterChange();
  };

  const startEditing = () => {
    setNotice(null);
    setDraft(hasOwn ? ownGroups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r })) })) : withoutIds(defaults.groups));
    setEditing(true);
  };

  const save = async () => {
    const problem = findProblem(draft);
    if (problem) {
      setNotice({ type: "error", text: problem });
      return;
    }
    if (draft.every((g) => g.rows.length === 0)) {
      setNotice({ type: "error", text: "Add at least one rule before saving." });
      return;
    }
    setBusy(true);
    setNotice(null);
    const keptIds = new Set(draft.flatMap((g) => g.rows.map((r) => r.ruleId).filter(Boolean)));
    const removed = ownGroups.flatMap((g) => g.rows.map((r) => r.ruleId).filter((id) => id && !keptIds.has(id)));
    for (const id of removed) {
      const del = await deleteMyRule(id);
      if (!del.ok) {
        setBusy(false);
        setNotice({ type: "error", text: del.message });
        return;
      }
    }
    const firstTime = !hasOwn;
    const r = await saveMyScheme(toSavePayload(draft), firstTime);
    setBusy(false);
    if (!r.ok) {
      setNotice({ type: "error", text: r.message });
      return;
    }
    setEditing(false);
    setNotice({ type: "ok", text: firstTime ? "Your custom scheme is saved and now in use." : "Your custom scheme is saved." });
    await loadMine();
    afterChange();
  };

  const statusLine = counsellorScheme
    ? "Your counsellor's scheme is in use for you."
    : usingOwn
      ? "You are using your own custom scheme."
      : "You are using the Default Scheme.";

  const isToday = date === todayString();
  const title = isToday ? "Today's Sadhana Score" : `Sadhana Score · ${prettyDate(date)}`;
  const customLabel = hasOwn ? "My Custom Scheme" : "Make Custom Scheme";

  const tabButton = (id, label) => (
    <Pressable
      key={id}
      onPress={() => {
        setTab(id);
        setNotice(null);
      }}
      style={{
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: 12,
        alignItems: "center",
        backgroundColor: tab === id ? TEAL : "#f1f5f9",
      }}
    >
      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "800", color: tab === id ? "#fff" : "#475569" }}>
        {label}
      </Text>
    </Pressable>
  );

  // The floating circles stay hidden while this window is open
  useEffect(() => hideFloatingIcons(), []);

  const hdrBtn = { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)" }} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: "92%", overflow: "hidden" }}>
            {/* Header */}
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
              {view === "schemes" && (
                <Pressable
                  accessibilityLabel="Back to the score"
                  onPress={() => {
                    setView("score");
                    setEditing(false);
                    setNotice(null);
                  }}
                  style={hdrBtn}
                >
                  <Icon name="arrow_back" size={22} color="#64748b" />
                </Pressable>
              )}
              <Text numberOfLines={1} style={{ flex: 1, fontWeight: "800", fontSize: 16, color: COLORS.onSurface }}>
                {view === "score" ? title : "Marking Scheme"}
              </Text>
              {view === "score" && (
                <Pressable
                  accessibilityLabel="Show the marks of each activity"
                  onPress={toggleExpanded}
                  style={[hdrBtn, { backgroundColor: "#f1f5f9" }]}
                >
                  <Icon name={expanded ? "expand_less" : "expand_more"} size={22} color="#64748b" />
                </Pressable>
              )}
              <Pressable accessibilityLabel="Close" onPress={onClose} style={hdrBtn}>
                <Icon name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            {/* Body */}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16, gap: 16 }}
            >
              {view === "score" && (
                <>
                  <View style={{ alignItems: "center", gap: 8 }}>
                    <ScoreRing percentage={percentage} onPress={openSchemes} />
                    <Text style={{ fontSize: 14, fontWeight: "600", color: "#475569" }}>
                      <Text style={{ fontWeight: "900", fontSize: 18, color: COLORS.onSurface }}>{String(earned)}</Text> of {String(max)} marks
                    </Text>
                    <Pressable
                      onPress={openSchemes}
                      style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: "rgba(20,184,166,0.1)" }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "800", color: TEAL }}>Tap the circle for the marking scheme ›</Text>
                    </Pressable>
                  </View>

                  {expanded && (
                    <View style={{ gap: 8 }}>
                      {(breakdown.status === "loading" || breakdown.status === "idle") && !breakdown.data && <Loading />}
                      {breakdown.status === "error" && <RetryLine text="Could not load the activity marks." onRetry={loadBreakdown} />}
                      {breakdown.data && breakdown.data.activities.length === 0 && (
                        <Text style={{ fontSize: 14, textAlign: "center", color: COLORS.onSurfaceVariant, paddingVertical: 12 }}>
                          No activities carry marks yet.
                        </Text>
                      )}
                      {breakdown.data &&
                        breakdown.data.activities.map((a) => {
                          const pct = a.max > 0 ? Math.max(0, Math.min(100, Math.round((a.earned / a.max) * 100))) : 0;
                          return (
                            <View
                              key={a.activity_id}
                              style={{ borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", paddingHorizontal: 12, paddingVertical: 8 }}
                            >
                              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                                <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: "700", color: COLORS.onSurface }}>
                                  {a.name}
                                </Text>
                                <Text style={{ fontWeight: "800", fontSize: 14, color: COLORS.onSurface }}>
                                  {String(a.earned)} <Text style={{ color: COLORS.outline, fontWeight: "500" }}>/ {String(a.max)}</Text>
                                </Text>
                              </View>
                              <View style={{ marginTop: 6, height: 6, borderRadius: 3, backgroundColor: "#f1f5f9", overflow: "hidden" }}>
                                <View style={{ height: 6, borderRadius: 3, width: `${pct}%`, backgroundColor: colorForPercent(pct).bar }} />
                              </View>
                            </View>
                          );
                        })}
                    </View>
                  )}
                </>
              )}

              {view === "schemes" && (
                <>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {threeTabs && tabButton("counsellor", "Counsellor's")}
                    {tabButton("default", threeTabs ? "Default" : "Default Scheme")}
                    {tabButton("custom", threeTabs ? (hasOwn ? "My Custom" : "Custom") : customLabel)}
                  </View>

                  {mine.status === "ok" && (
                    <Text style={{ fontSize: 12, fontWeight: "600", color: COLORS.onSurfaceVariant }}>{statusLine}</Text>
                  )}
                  {mine.status === "error" && <RetryLine text="Could not load your scheme." onRetry={loadMine} />}
                  {notice && (
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        borderRadius: 12,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        overflow: "hidden",
                        backgroundColor: notice.type === "error" ? "rgba(239,68,68,0.1)" : "rgba(16,185,129,0.1)",
                        color: notice.type === "error" ? "#dc2626" : "#047857",
                      }}
                    >
                      {notice.text}
                    </Text>
                  )}

                  {tab === "counsellor" && cs && (
                    <>
                      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: "rgba(20,184,166,0.3)", backgroundColor: "rgba(20,184,166,0.1)", padding: 12 }}>
                        <Text style={{ fontWeight: "800", fontSize: 14, color: COLORS.onSurface }}>
                          Set by your counsellor{cs.counsellor?.name ? `: ${cs.counsellor.name}` : ""}
                        </Text>
                        <Text style={{ marginTop: 4, fontSize: 12, color: "#475569" }}>
                          This scheme can't be changed here. To change it, please contact your counsellor
                          {cs.counsellor?.email ? " at " : ""}
                          {cs.counsellor?.email ? (
                            <Text
                              onPress={() => Linking.openURL(`mailto:${cs.counsellor.email}`)}
                              style={{ fontWeight: "800", color: TEAL, textDecorationLine: "underline" }}
                            >
                              {cs.counsellor.email}
                            </Text>
                          ) : null}
                          .
                        </Text>
                      </View>
                      <SchemeRulesView groups={csGroups} emptyText="Your counsellor's scheme has no rules yet." />
                      <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>Activities not listed here use the Default Scheme.</Text>
                    </>
                  )}

                  {tab === "default" && (
                    <>
                      {defaults.status === "loading" && !defaults.groups.length && <Loading />}
                      {defaults.status === "error" && <RetryLine text="Could not load the default scheme." onRetry={loadDefaults} />}
                      {defaults.status === "ok" && <SchemeRulesView groups={defaults.groups} emptyText="The default scheme has no rules yet." />}
                    </>
                  )}

                  {tab === "custom" && (
                    <>
                      {!editing && !hasOwn && mine.status === "ok" && (
                        <View style={{ gap: 12, paddingVertical: 8 }}>
                          <Text style={{ fontSize: 14, textAlign: "center", color: "#475569" }}>
                            Make your own marks for your activities. You start from the Default Scheme and change what you like; activities you leave out keep the default rules.
                          </Text>
                          <View style={{ flexDirection: "row" }}>
                            <Btn label="Make Custom Scheme" disabled={defaults.status !== "ok" || busy} onPress={startEditing} />
                          </View>
                        </View>
                      )}
                      {!editing && hasOwn && <SchemeRulesView groups={ownGroups} emptyText="Your custom scheme has no rules yet." />}
                      {editing && (
                        <>
                          <SchemeRulesEditor groups={draft} onChange={setDraft} addable={addable} />
                          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>Activities you leave out use the Default Scheme.</Text>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </ScrollView>

            {/* Footer actions (scheme screen only) */}
            {view === "schemes" && mine.status === "ok" && (
              <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: "#f1f5f9", gap: 8 }}>
                {tab === "counsellor" && (
                  <Text style={{ textAlign: "center", fontWeight: "800", fontSize: 14, color: GREEN }}>✓ This scheme is in use for you</Text>
                )}

                {tab === "default" &&
                  (counsellorScheme ? (
                    <Text style={{ textAlign: "center", fontSize: 12, color: COLORS.onSurfaceVariant }}>Your counsellor's scheme takes priority over this one.</Text>
                  ) : usingOwn ? (
                    <View style={{ flexDirection: "row" }}>
                      <Btn label={busy ? "Please wait…" : "Use Default Scheme"} disabled={busy} onPress={() => switchTo(false)} />
                    </View>
                  ) : (
                    <Text style={{ textAlign: "center", fontWeight: "800", fontSize: 14, color: GREEN }}>✓ Default Scheme is in use</Text>
                  ))}

                {tab === "custom" && editing && (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Btn
                      variant="secondary"
                      label="Cancel"
                      disabled={busy}
                      onPress={() => {
                        setEditing(false);
                        setNotice(null);
                      }}
                    />
                    <Btn label={busy ? "Saving…" : "Save"} disabled={busy} onPress={save} />
                  </View>
                )}

                {tab === "custom" && !editing && hasOwn && (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Btn variant="secondary" label="Edit" disabled={busy} onPress={startEditing} />
                    {usingOwn ? (
                      <Btn label={busy ? "Please wait…" : "Use Default Instead"} disabled={busy} onPress={() => switchTo(false)} />
                    ) : (
                      <Btn label={busy ? "Please wait…" : "Use My Scheme"} disabled={busy} onPress={() => switchTo(true)} />
                    )}
                  </View>
                )}
                {tab === "custom" && !editing && hasOwn && counsellorScheme && (
                  <Text style={{ textAlign: "center", fontSize: 12, color: COLORS.onSurfaceVariant }}>
                    Your counsellor's scheme takes priority; yours applies again if it is removed.
                  </Text>
                )}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

export default MarksWindow;

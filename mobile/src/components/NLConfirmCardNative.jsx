import React, { useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView } from "react-native";
import TimeCard from "./TimeCard";
import { validateEditedValue, coerceEditedValue, valueFitsActivity, blankValueFor, duplicateIds } from "../lib/nlEdit";

/**
 * Mobile port of web NLConfirmCard: every line can be unticked (leave it out) or edited
 * (switch to another of the student's activities and/or change the value) before saving.
 * onConfirm receives only the ticked, valid lines.
 */

const BR = "#fde7c7";
const INK = "#7c4a12";

const Chip = ({ selected, onPress, children }) => (
  <Pressable
    onPress={onPress}
    className="rounded-full px-3 py-1.5 active:opacity-90"
    style={{ backgroundColor: selected ? "#dd7f22" : "#fef3e2", borderWidth: 1, borderColor: selected ? "#dd7f22" : BR }}
  >
    <Text style={{ color: selected ? "#fff" : INK, fontWeight: "700", fontSize: 12 }}>{children}</Text>
  </Pressable>
);

const inputStyle = { backgroundColor: "#fffaf3", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: "#f1e4d3", color: "#3b2a14", minWidth: 90 };

function ValueEditor({ activity, value, onChange }) {
  if (activity.type === "boolean") {
    return (
      <View className="flex-row" style={{ gap: 8 }}>
        <Chip selected={value === true} onPress={() => onChange(true)}>Yes</Chip>
        <Chip selected={value === false} onPress={() => onChange(false)}>Not Today</Chip>
      </View>
    );
  }
  if (activity.type === "enum") {
    return (
      <View className="flex-row flex-wrap" style={{ gap: 6 }}>
        {(activity.options || []).map((o) => (
          <Chip key={String(o.value)} selected={value === o.value} onPress={() => onChange(o.value)}>{o.label}</Chip>
        ))}
      </View>
    );
  }
  if (activity.type === "time") {
    return <TimeCard value={value === null || value === undefined ? "" : String(value)} onChange={onChange} />;
  }
  const numeric = activity.type === "number" || activity.type === "duration";
  return (
    <View className="flex-row items-center" style={{ gap: 6 }}>
      <TextInput
        value={value === null || value === undefined ? "" : String(value)}
        onChangeText={onChange}
        keyboardType={numeric ? "decimal-pad" : "default"}
        placeholder={activity.type === "time" ? "HH:MM (24h)" : ""}
        placeholderTextColor="#b8a48a"
        autoCapitalize="none"
        style={inputStyle}
      />
      {numeric && activity.unit ? <Text style={{ fontSize: 12, color: "#b8a48a" }}>{activity.unit}</Text> : null}
    </View>
  );
}

export default function NLConfirmCardNative({ msg, activitiesById, formatValue, dateLabel, onConfirm, onCorrect, onAskAI }) {
  const [rows, setRows] = useState(() =>
    (msg.updates || [])
      .filter((u) => activitiesById[u.activity_id])
      .map((u, i) => ({ key: i, activity_id: u.activity_id, value: u.value, on: true, editing: false }))
  );
  const all = Object.values(activitiesById);
  const patchRow = (key, p) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const switchActivity = (row, newId) => {
    const from = activitiesById[row.activity_id];
    const to = activitiesById[newId];
    patchRow(row.key, { activity_id: newId, value: valueFitsActivity(from, to) ? row.value : blankValueFor(to) });
  };

  const dups = duplicateIds(rows);
  const problems = rows.map((r) => (!r.on ? "" : dups.has(r.activity_id) ? "Same activity is ticked twice" : validateEditedValue(activitiesById[r.activity_id], r.value)));
  const ticked = rows.filter((r) => r.on);
  const canConfirm = ticked.length > 0 && !rows.some((r, i) => r.on && problems[i]);
  const confirm = () => {
    if (!canConfirm || msg.resolved) return;
    onConfirm(ticked.map((r) => ({ activity_id: r.activity_id, value: coerceEditedValue(activitiesById[r.activity_id], r.value) })));
  };
  const locked = !!msg.resolved;

  return (
    <View style={{ backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: BR, padding: 14 }}>
      <Text style={{ fontWeight: "700", color: INK, fontSize: 14 }}>I understood:</Text>
      {!locked && <Text style={{ fontSize: 11, color: "#b8a48a", marginBottom: 6 }}>Untick a line that's wrong, or tap Edit to change it.</Text>}
      {msg.dates && msg.dates.length > 0 ? (
        <Text style={{ fontSize: 11, fontWeight: "700", color: "#f59e0b", marginBottom: 6 }}>{msg.datesLabel}</Text>
      ) : dateLabel ? (
        <Text style={{ fontSize: 11, fontWeight: "700", color: "#f59e0b", marginBottom: 6 }}>Saving for {dateLabel}</Text>
      ) : null}

      {rows.map((r, i) => {
        const a = activitiesById[r.activity_id];
        const bad = validateEditedValue(a, r.value);
        return (
          <View key={r.key} style={{ borderWidth: 1, borderColor: r.on ? "#fbd9a8" : BR, borderRadius: 12, padding: 8, marginTop: 6, backgroundColor: r.on ? "#fff" : "#fffaf3" }}>
            <View className="flex-row items-center" style={{ gap: 8 }}>
              <Pressable
                disabled={locked}
                onPress={() => patchRow(r.key, { on: !r.on })}
                accessibilityLabel={`Include ${a.name}`}
                style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: "#dd7f22", backgroundColor: r.on ? "#dd7f22" : "#fff", alignItems: "center", justifyContent: "center" }}
              >
                {r.on ? <Text style={{ color: "#fff", fontSize: 13, fontWeight: "800" }}>✓</Text> : null}
              </Pressable>
              <Text style={{ flex: 1, fontSize: 14, color: INK, opacity: r.on ? 1 : 0.5, textDecorationLine: r.on ? "none" : "line-through" }}>
                <Text style={{ fontWeight: "700" }}>{a.name}</Text> — {bad ? "?" : formatValue(a, coerceEditedValue(a, r.value))}
              </Text>
              {!locked && (
                <Pressable onPress={() => patchRow(r.key, { editing: !r.editing })} hitSlop={8} accessibilityLabel={`Edit ${a.name}`}>
                  <Text style={{ color: "#dd7f22", fontWeight: "700", fontSize: 12 }}>{r.editing ? "Done" : "Edit"}</Text>
                </Pressable>
              )}
            </View>
            {r.editing && !locked && (
              <View style={{ marginTop: 8, gap: 8 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {all.map((x) => (
                    <Chip key={x.activity_id} selected={x.activity_id === r.activity_id} onPress={() => switchActivity(r, x.activity_id)}>{x.name}</Chip>
                  ))}
                </ScrollView>
                <ValueEditor activity={a} value={r.value} onChange={(v) => patchRow(r.key, { value: v })} />
              </View>
            )}
            {r.on && problems[i] ? <Text style={{ marginTop: 4, fontSize: 11, fontWeight: "700", color: "#dc2626" }}>{problems[i]}</Text> : null}
          </View>
        );
      })}

      {Array.isArray(msg.missing) && msg.missing.length > 0 && (
        <Text style={{ marginTop: 8, fontSize: 11, color: INK, backgroundColor: "#fef3e2", borderRadius: 8, padding: 6 }}>
          Not in your list, so not saved: {msg.missing.join(", ")}
        </Text>
      )}

      {!locked && (
        <View className="flex-row flex-wrap" style={{ gap: 8, marginTop: 10 }}>
          <Pressable onPress={confirm} disabled={!canConfirm} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#dd7f22", opacity: canConfirm ? 1 : 0.5 }}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>
              Confirm & Save{ticked.length > 0 && ticked.length !== rows.length ? ` (${ticked.length})` : ""}
            </Text>
          </Pressable>
          <Pressable onPress={onCorrect} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#fef3e2" }}>
            <Text style={{ color: INK, fontWeight: "700", fontSize: 13 }}>Not this</Text>
          </Pressable>
          {onAskAI ? (
            <Pressable onPress={onAskAI} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#fef3e2" }}>
              <Text style={{ color: INK, fontWeight: "700", fontSize: 13 }}>Ask AI to re-check</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

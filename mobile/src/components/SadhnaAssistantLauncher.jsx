import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { MotiView } from "moti";
import { usePathname } from "expo-router";
import { useAudioRecorder, RecordingPresets, AudioModule, setAudioModeAsync } from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import Icon from "./Icon";
import DraggableFloating from "./DraggableFloating";
import { getRequest, postRequest } from "../services/api";
import { emitSadhnaActivityUpdated } from "../lib/sadhnaEvents";
import { pickCombinedMessage } from "../lib/messageContext";
import NLConfirmCardNative from "./NLConfirmCardNative";
import { QuickCardsProvider, QuickCardFor } from "../reading-lecture/components/QuickCards";
import { quickKindOf, isFilled as isQuickFilled } from "../reading-lecture/quickHelpers";

/**
 * Mobile port of web SadhnaAssistantLauncher + a SIMPLIFIED SadhnaAssistant: a floating mic-styled
 * button opens a slide-up chat where the devotee types their sadhana in free text
 * ("kal 16 mala, 30 min hearing"). The text goes to the same backend NLP endpoint as web
 * (POST /assistant/nlp/interpret), the parsed updates are shown for confirmation, and confirmed
 * updates are saved via /assistant/activities/update (today) or /update-for-date (other days).
 * Also: voice input (expo-audio -> /assistant/nlp/transcribe), fill-same-sadhana-for-many-days
 * (/assistant/activities/update-for-dates), and marks / yesterday / by-date lookups.
 * Not ported: guided menu flows, stickers.
 */

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const parseISO = (s) => {
  if (!ISO_RE.test(String(s || "").trim())) return null;
  const [y, m, d] = s.trim().split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
};
const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
const enumerateDates = (a, b) => {
  const out = [];
  for (let d = a; d <= b && out.length < 62; d = addDays(d, 1)) out.push(toLocalISODate(d));
  return out;
};

const pad = (n) => String(n).padStart(2, "0");
const toLocalISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => toLocalISODate(new Date());

const formatTime12h = (hhmm) => {
  if (typeof hhmm !== "string" || !/^\d{2}:\d{2}$/.test(hhmm)) return String(hhmm);
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};

const formatValueForEcho = (activity, value) => {
  if (activity.type === "enum") {
    const opt = activity.options?.find((o) => o.value === value);
    return opt ? opt.label : String(value);
  }
  if (activity.type === "time") return formatTime12h(value);
  if (activity.type === "boolean") return value ? "Yes" : "Not Today";
  if (activity.type === "number" || activity.type === "duration") {
    if (Number(value) === 0) return "Not Today";
    return activity.unit ? `${value} ${activity.unit}` : String(value);
  }
  return String(value);
};

const formatDateLabel = (iso) => {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(iso);
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y.slice(2)}`;
};

// Promise wrappers over the callback-style api helpers (same unwrapping as web RealSadhnaGptAdapter).
const callGet = (url, params = {}) =>
  new Promise((resolve, reject) => {
    getRequest(url, params, (response) => {
      const body = response?.data;
      if (body && body.status === 1) resolve(body.data);
      else reject(new Error((Array.isArray(body?.message) ? body.message[0] : body?.message) || `Request to ${url} failed`));
    });
  });

const callPost = (url, payload = {}) =>
  new Promise((resolve) => {
    postRequest(url, payload, (response) => resolve(response?.data || { success: false, error: `Request to ${url} failed` }));
  });

const isSuccess = (r) => r?.status === 1 || r?.success === true || r?.data?.status === 1 || r?.data?.success === true;

const interpret = (text, context, forceAI = false) => {
  const attempt = () =>
    new Promise((resolve) => {
      postRequest("/assistant/nlp/interpret", { text, context, forceAI }, (response) => {
        const body = response?.data;
        resolve(body && body.status === 1 ? body.data : null);
      });
    });
  return attempt()
    .then((first) => first || attempt())
    .then(
      (result) =>
        result || {
          intent: "clarification_required",
          updates: [],
          clarification: "OpenAI is taking time right now. Please try again in a moment, or try another phrase, e.g. '16 rounds, 30 min hearing, woke at 4:25'.",
        }
    );
};

const transcribe = (base64Audio, mimeType) =>
  new Promise((resolve, reject) => {
    postRequest("/assistant/nlp/transcribe", { audio: base64Audio, mimeType }, (response) => {
      const body = response?.data;
      if (body && body.status === 1) resolve(body.data?.text || "");
      else reject(new Error((Array.isArray(body?.message) ? body.message[0] : body?.message) || "Could not transcribe audio"));
    });
  });

const MAX_RECORD_MS = 3 * 60 * 1000; // safety: the mic closes by itself only after 3 minutes

const dayName = (iso) => {
  const dt = parseISO(iso);
  return dt ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()] : iso;
};

// The mic button is shown only on the first screen (the dashboard), like the web app (MIC_SCREENS there).
const MIC_SCREENS = ["/student/dashboard", "/counsellor/dashboard"];

export default function SadhnaAssistantLauncher({ bottom = 188, right = 24 }) {
  const pathname = usePathname();
  const showMic = MIC_SCREENS.includes(String(pathname || "").replace(/\/+$/, ""));
  const [isOpen, setIsOpen] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [dateForm, setDateForm] = useState(null); // { mode: 'fill'|'lookup', start, end }
  const [fillDates, setFillDates] = useState(null); // string[] | null — active fill-many-days target
  const fillRef = useRef(null);
  const [messages, setMessages] = useState([]); // { id, role: 'user'|'bot'|'confirm', text, updates, date, resolved }
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const activitiesRef = useRef([]);
  const todayMapRef = useRef(new Map());
  const scrollRef = useRef(null);
  const idRef = useRef(0);
  const idleRef = useRef(null);
  const stopRecordingRef = useRef(null);

  const nextId = () => {
    idRef.current += 1;
    return idRef.current;
  };
  const push = (m) => setMessages((prev) => [...prev, { id: nextId(), ...m }]);
  const patch = (id, p) => setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...p } : m)));

  const byId = () => Object.fromEntries(activitiesRef.current.map((a) => [a.activity_id, a]));

  const setFill = (dates) => {
    fillRef.current = dates;
    setFillDates(dates);
  };

  useEffect(() => () => clearTimeout(idleRef.current), []);

  const handleClose = () => {
    clearTimeout(idleRef.current);
    if (recording) {
      recorder.stop().catch(() => {});
      setRecording(false);
    }
    setDateForm(null);
    setFill(null);
    setIsOpen(false);
    emitSadhnaActivityUpdated({ trigger: "modal_close" });
  };

  // Load the activity definitions + today's values each time the chat opens.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setReady(false);
    setMessages([{ id: nextId(), role: "bot", text: "Hare Krishna! Tell me your sadhana, e.g. \"16 rounds chanting, woke up at 4:30\"." }]);
    (async () => {
      try {
        const [defs, todayRecords] = await Promise.all([callGet("/assistant/activities"), callGet("/assistant/activities/today")]);
        if (cancelled) return;
        activitiesRef.current = (defs || []).filter((a) => a.active);
        const map = new Map();
        (todayRecords || []).forEach((r) => map.set(r.activity_id, r.value));
        todayMapRef.current = map;
      } catch (e) {
        // Don't leave the person on "Loading..." when the server call fails (web SadhnaChat start-up fix).
        if (!cancelled) push({ role: "bot", text: `🙏 I couldn't load your Sadhna just now (${e?.message || "server not reachable"}). Please close me and open me again in a moment.` });
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  }, [messages, busy]);

  const runInterpretation = async (text, forceAI = false) => {
    setBusy(true);
    const context = {
      activities: activitiesRef.current,
      today: activitiesRef.current.map((a) => ({ activity_id: a.activity_id, value: todayMapRef.current.get(a.activity_id) ?? null })),
    };
    const result = await interpret(text, context, forceAI);
    setBusy(false);
    stopRecordingRef.current = recording ? stopRecording : null;

  const index = byId();

    if (result.intent === "update_activities") {
      const valid = (result.updates || []).filter((u) => index[u.activity_id]);
      if (valid.length > 0) {
        const fd = fillRef.current || null;
        push({
          role: "confirm",
          updates: valid,
          date: result.target_date || todayISO(),
          dates: fd,
          datesLabel: fd && fd.length ? `Saving for ${fd.length} day${fd.length === 1 ? "" : "s"} (${formatDateLabel(fd[0])} - ${formatDateLabel(fd[fd.length - 1])})` : undefined,
          // The AI re-check is offered once: not again on an answer that already came from it.
          sourceText: forceAI ? undefined : text,
          missing: Array.isArray(result.missing) ? result.missing : undefined,
        });
        return;
      }
    }
    // The message is about an activity this student doesn't have: say so, offer a one-time AI re-check.
    if (result.intent === "missing_activity" && result.clarification) {
      return push({ role: "missing", text: result.clarification, sourceText: forceAI ? undefined : text });
    }
    if (result.intent === "chat" && result.reply) return push({ role: "bot", text: result.reply });
    if (result.intent === "clarification_required" && result.clarification) return push({ role: "bot", text: result.clarification });
    push({ role: "bot", text: "I couldn't quite understand that — please try rephrasing." });
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    push({ role: "user", text });
    await runInterpretation(text);
  };

  // Marks card for a saved day (today, or a past date via /assistant/marks/by-date/:date).
  const pushMarks = async (dateISO, isToday) => {
    try {
      const m = await callGet(isToday ? "/assistant/marks/today" : `/assistant/marks/by-date/${encodeURIComponent(dateISO)}`);
      if (m && typeof m.marks === "number") {
        push({
          role: "marks",
          marks: m,
          title: isToday ? "Saved - marks earned today" : `Saved - marks for ${formatDateLabel(dateISO)}`,
          currentLabel: isToday ? "Today" : formatDateLabel(dateISO),
          previousLabel: isToday ? "Yesterday" : "Day before",
        });
        return true;
      }
    } catch (e) {
      // marks are a nicety; the entry is already saved
    }
    return false;
  };

  const handleConfirm = async (msg, picked) => {
    const updates = picked && picked.length ? picked : msg.updates;
    patch(msg.id, { resolved: true });
    setBusy(true);

    if (msg.dates && msg.dates.length > 0) {
      const res = await callPost("/assistant/activities/update-for-dates", {
        dates: msg.dates,
        updates: updates.map((u) => ({ activity_id: u.activity_id, value: u.value })),
      });
      setBusy(false);
      const saved = res?.data?.saved ?? 0;
      if (saved > 0 || res?.success === true) {
        emitSadhnaActivityUpdated({ dates: msg.dates, date: msg.dates[msg.dates.length - 1], batch: true });
        setFill(null);
        push({ role: "bot", text: `Recorded the same sadhana for ${msg.dates.length} day${msg.dates.length === 1 ? "" : "s"} (${formatDateLabel(msg.dates[0])} - ${formatDateLabel(msg.dates[msg.dates.length - 1])}).` });
      } else {
        push({ role: "bot", text: `Sorry, I couldn't save those days. ${res?.error || "Please try again."}` });
      }
      return;
    }

    const isToday = !msg.date || msg.date === todayISO();
    const savedUpdates = [];
    const failedNames = [];
    for (const u of updates) {
      // eslint-disable-next-line no-await-in-loop
      const res = isToday
        ? await callPost("/assistant/activities/update", { activity_id: u.activity_id, value: u.value })
        : await callPost("/assistant/activities/update-for-date", { activity_id: u.activity_id, value: u.value, date: msg.date });
      if (isSuccess(res)) {
        savedUpdates.push(u);
        if (isToday) todayMapRef.current.set(u.activity_id, u.value);
      } else failedNames.push(byId()[u.activity_id]?.name || "an activity");
    }
    if (savedUpdates.length > 0) {
      emitSadhnaActivityUpdated({ date: isToday ? "today" : msg.date });
      push({ role: "bot", text: isToday ? "Saved! Your sadhana for today has been recorded." : `Sadhana for ${formatDateLabel(msg.date)} has been recorded.` });
      // Marks first, then ONE combined motivation message.
      await pushMarks(isToday ? todayISO() : msg.date, isToday);
      setBusy(false);
      push({ role: "bot", text: pickCombinedMessage(savedUpdates, byId()) });
      if (failedNames.length) push({ role: "bot", text: `Saved the rest, but I couldn't save: ${failedNames.join(", ")}. Please try those again.` });
      // Optional extra: after reading / hearing is filled, offer to update the book or lecture (never required).
      const offered = new Set();
      for (const u of savedUpdates) {
        const activity = byId()[u.activity_id];
        const kind = quickKindOf(activity);
        if (!kind || offered.has(kind) || !isQuickFilled({ name: activity.name, type: "DURATION", progress: `${u.value} / 1` })) continue;
        offered.add(kind);
        push({ role: "quickBook", activityName: activity.name });
      }
    } else {
      setBusy(false);
      push({ role: "bot", text: "Sorry, I couldn't save that. Please try again." });
    }
  };

  const handleCorrect = (msg) => {
    patch(msg.id, { resolved: true });
    push({ role: "bot", text: "No problem — go ahead and tell me again." });
  };

  const handleAskAI = async (msg) => {
    patch(msg.id, { resolved: true });
    await runInterpretation(msg.sourceText, true);
  };

  // ---- Lookups -------------------------------------------------------------------------------
  const showRecords = (title, records) => {
    const idx = byId();
    const lines = (records || [])
      .filter((r) => r && r.value !== null && r.value !== undefined && r.value !== "" && idx[r.activity_id])
      .map((r) => `${idx[r.activity_id].name} — ${formatValueForEcho(idx[r.activity_id], r.value)}`);
    push({ role: "bot", text: lines.length ? `${title}\n${lines.join("\n")}` : `${title}\nNothing recorded.` });
  };

  const showToday = async () => {
    setBusy(true);
    try {
      const m = await callGet("/assistant/marks/today");
      const diff = typeof m.yesterdayMarks === "number" ? Math.round((m.marks - m.yesterdayMarks) * 10) / 10 : null;
      push({
        role: "bot",
        text: `Today's marks: ${m.marks} / ${m.maxMarks}\nCompleted ${m.completedCount} of ${m.totalActiveCount} activities.${
          diff !== null ? `\nYesterday: ${m.yesterdayMarks} (${diff >= 0 ? "+" : ""}${diff})` : ""
        }`,
      });
    } catch (e) {
      push({ role: "bot", text: "I couldn't fetch today's marks right now." });
    }
    setBusy(false);
  };

  const showYesterday = async () => {
    setBusy(true);
    try {
      showRecords("Yesterday's sadhana:", await callGet("/assistant/activities/yesterday"));
    } catch (e) {
      push({ role: "bot", text: "I couldn't fetch yesterday's sadhana right now." });
    }
    setBusy(false);
  };

  const showLast7 = async () => {
    setBusy(true);
    try {
      const data = await callGet("/assistant/marks/last7days");
      push({ role: "chart", data: Array.isArray(data) ? data : [] });
    } catch (e) {
      push({ role: "bot", text: "I couldn't fetch your last 7 days right now." });
    }
    setBusy(false);
  };

  const showByDate = async (iso) => {
    setBusy(true);
    try {
      showRecords(`Sadhana for ${formatDateLabel(iso)}:`, await callGet(`/assistant/activities/by-date/${encodeURIComponent(iso)}`));
    } catch (e) {
      push({ role: "bot", text: "I couldn't fetch that date right now." });
    }
    setBusy(false);
  };

  const openDateForm = (mode) => {
    const y = toLocalISODate(addDays(new Date(), -1));
    setDateForm({ mode, start: mode === "fill" ? toLocalISODate(addDays(new Date(), -2)) : y, end: y });
  };

  const submitDateForm = async () => {
    const f = dateForm;
    if (!f) return;
    const a = parseISO(f.start);
    const b = f.mode === "fill" ? parseISO(f.end) : a;
    if (!a || !b) return push({ role: "bot", text: "Please enter dates as YYYY-MM-DD." });
    if (b < a) return push({ role: "bot", text: "The end date must not be before the start date." });
    const todayDt = parseISO(todayISO());
    if (b > todayDt) return push({ role: "bot", text: "Future dates can't be recorded." });
    setDateForm(null);
    if (f.mode === "lookup") {
      push({ role: "user", text: `Show ${formatDateLabel(toLocalISODate(a))}` });
      return showByDate(toLocalISODate(a));
    }
    const dates = enumerateDates(a, b);
    if ((b - a) / 86400000 + 1 > 62) push({ role: "bot", text: "Only the first 62 days of that range will be filled." });
    setFill(dates);
    push({
      role: "bot",
      text: `Okay — ${dates.length} day${dates.length === 1 ? "" : "s"} (${formatDateLabel(dates[0])} - ${formatDateLabel(dates[dates.length - 1])}). Tell me the sadhana to record for every one of those days, e.g. "16 rounds, woke up at 5".`,
    });
  };

  // ---- Voice input -----------------------------------------------------------------------------
  const startRecording = async () => {
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm?.granted) return push({ role: "bot", text: "Microphone permission is needed for voice input. You can still type." });
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      // Mic stays on until the user turns it off; only an idle safety cap closes it.
      clearTimeout(idleRef.current);
      idleRef.current = setTimeout(() => stopRecordingRef.current?.(), MAX_RECORD_MS);
    } catch (e) {
      setRecording(false);
      push({ role: "bot", text: "I couldn't start the microphone. Please type instead." });
    }
  };

  const stopRecording = async () => {
    clearTimeout(idleRef.current);
    setRecording(false);
    setBusy(true);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = recorder.uri;
      if (!uri) throw new Error("no audio");
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
      const text = String(await transcribe(base64, "audio/mp4")).trim();
      setBusy(false);
      if (!text) return push({ role: "bot", text: "I didn't catch that — please try again or type it." });
      // Like web: the words land in the box so they can be reviewed/edited and sent when ready.
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
    } catch (e) {
      setBusy(false);
      push({ role: "bot", text: e?.message && e.message !== "no audio" ? e.message : "Could not transcribe that — please try typing instead." });
    }
  };

  const index = byId();

  const chip = (label, onPress) => (
    <Pressable key={label} onPress={onPress} disabled={busy || recording} className="rounded-full px-3 py-2 active:opacity-90" style={{ backgroundColor: "#fef3e2", borderWidth: 1, borderColor: "#fde7c7" }}>
      <Text style={{ color: "#7c4a12", fontWeight: "700", fontSize: 12 }}>{label}</Text>
    </Pressable>
  );

  return (
    <>
      {showMic && (
      <DraggableFloating storageKey="sadhna-mic" style={{ position: "absolute", bottom, right, zIndex: 40, width: 68, height: 68 }}>
        <MotiView
          from={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 1.6, opacity: 0 }}
          transition={{ type: "timing", duration: 1500, loop: true }}
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, width: 68, height: 68, borderRadius: 34, backgroundColor: "#dd7f22" }}
        />
        <Pressable
          onPress={() => setIsOpen(true)}
          accessibilityLabel="Open Sadhna Assistant"
          className="items-center justify-center active:opacity-90"
          style={{
            width: 68,
            height: 68,
            borderRadius: 34,
            backgroundColor: "#dd7f22",
            shadowColor: "#f97316",
            shadowOpacity: 0.4,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <Icon name="mic" size={30} color="#fff" />
        </Pressable>
      </DraggableFloating>
      )}

      <Modal visible={isOpen} transparent animationType="slide" onRequestClose={handleClose}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View style={{ height: "92%", minHeight: 480, backgroundColor: "#fffaf3", borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden", maxHeight: 760 }}>
              <View className="flex-row items-center justify-between px-5 py-4" style={{ borderBottomWidth: 1, borderBottomColor: "#f1e4d3" }}>
                <Text style={{ fontSize: 17, fontWeight: "800", color: "#7c4a12" }}>Sadhna Assistant</Text>
                <Pressable onPress={handleClose} hitSlop={10} accessibilityLabel="Close Sadhna Assistant" className="active:opacity-70">
                  <Icon name="close" size={24} color="#0f172a" />
                </Pressable>
              </View>

              <ScrollView ref={scrollRef} className="flex-1" contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
                {messages.map((m) => {
                  if (m.role === "confirm") {
                    return (
                      <NLConfirmCardNative
                        key={m.id}
                        msg={m}
                        activitiesById={index}
                        formatValue={formatValueForEcho}
                        dateLabel={!m.dates && m.date && m.date !== todayISO() ? formatDateLabel(m.date) : undefined}
                        onConfirm={(picked) => handleConfirm(m, picked)}
                        onCorrect={() => handleCorrect(m)}
                        onAskAI={m.sourceText ? () => handleAskAI(m) : undefined}
                      />
                    );
                  }
                  if (m.role === "quickBook") {
                    return (
                      <QuickCardsProvider key={m.id} inBot>
                        <QuickCardFor activity={{ name: m.activityName, type: "DURATION", progress: "1 / 1" }} inBot />
                      </QuickCardsProvider>
                    );
                  }
                  if (m.role === "missing") {
                    return (
                      <View key={m.id} style={{ backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#fde7c7", padding: 14 }}>
                        <Text style={{ fontSize: 14, color: "#7c4a12", marginBottom: 8 }}>{m.text}</Text>
                        {!m.resolved && (
                          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                            {m.sourceText ? (
                              <Pressable onPress={() => handleAskAI(m)} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#dd7f22" }}>
                                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>Ask AI to re-check</Text>
                              </Pressable>
                            ) : null}
                            <Pressable onPress={() => patch(m.id, { resolved: true })} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#fef3e2" }}>
                              <Text style={{ color: "#7c4a12", fontWeight: "700", fontSize: 13 }}>OK</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    );
                  }
                  if (m.role === "marks") {
                    const mk = m.marks;
                    const diff = typeof mk.yesterdayMarks === "number" ? Math.round((mk.marks - mk.yesterdayMarks) * 10) / 10 : null;
                    return (
                      <View key={m.id} style={{ backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#fde7c7", padding: 14 }}>
                        <Text style={{ fontWeight: "700", color: "#7c4a12", fontSize: 14, marginBottom: 4 }}>{m.title}</Text>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: "#dd7f22" }}>
                          {mk.marks} <Text style={{ fontSize: 13, color: "#b8a48a" }}>/ {mk.maxMarks}</Text>
                        </Text>
                        <Text style={{ fontSize: 12, color: "#7c4a12", marginTop: 2 }}>
                          Completed {mk.completedCount} of {mk.totalActiveCount} activities
                        </Text>
                        {diff !== null && (
                          <Text style={{ fontSize: 12, fontWeight: "700", marginTop: 2, color: diff >= 0 ? "#16a34a" : "#dd7f22" }}>
                            {m.previousLabel}: {mk.yesterdayMarks} · {m.currentLabel}: {mk.marks} {diff >= 0 ? `+${diff}` : `-${Math.abs(diff)}`}
                          </Text>
                        )}
                      </View>
                    );
                  }
                  if (m.role === "chart") {
                    return (
                      <View key={m.id} style={{ backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#fde7c7", padding: 14 }}>
                        <Text style={{ fontWeight: "700", color: "#7c4a12", fontSize: 14, marginBottom: 8 }}>Last 7 days</Text>
                        {m.data.map((d) => {
                          const pct = Math.max(0, Math.min(100, Number(d.marks) || 0));
                          return (
                            <View key={d.date} className="flex-row items-center" style={{ marginBottom: 6, gap: 8 }}>
                              <Text style={{ width: 34, fontSize: 12, color: "#7c4a12", fontWeight: "700" }}>{d.label || dayName(d.date)}</Text>
                              <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: "#fef3e2", overflow: "hidden" }}>
                                <View style={{ width: `${pct}%`, height: 10, backgroundColor: "#dd7f22" }} />
                              </View>
                              <Text style={{ width: 40, textAlign: "right", fontSize: 12, color: "#7c4a12" }}>{d.marks}</Text>
                            </View>
                          );
                        })}
                      </View>
                    );
                  }
                  const mine = m.role === "user";
                  return (
                    <View key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "85%" }}>
                      <View
                        style={{
                          backgroundColor: mine ? "#dd7f22" : "#fff",
                          borderRadius: 18,
                          paddingHorizontal: 14,
                          paddingVertical: 10,
                          borderWidth: mine ? 0 : 1,
                          borderColor: "#fde7c7",
                        }}
                      >
                        <Text style={{ color: mine ? "#fff" : "#7c4a12", fontSize: 14, lineHeight: 20 }}>{m.text}</Text>
                      </View>
                    </View>
                  );
                })}
                {busy && (
                  <View style={{ alignSelf: "flex-start", padding: 8 }}>
                    <ActivityIndicator size="small" color="#dd7f22" />
                  </View>
                )}
              </ScrollView>

              {dateForm && (
                <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: "#f1e4d3", backgroundColor: "#fff", gap: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#7c4a12" }}>
                    {dateForm.mode === "fill" ? "Fill the same sadhana for these days (YYYY-MM-DD)" : "Look up a date (YYYY-MM-DD)"}
                  </Text>
                  <View className="flex-row items-center" style={{ gap: 8 }}>
                    <TextInput
                      value={dateForm.start}
                      onChangeText={(v) => setDateForm((f) => ({ ...f, start: v }))}
                      placeholder="Start"
                      placeholderTextColor="#b8a48a"
                      autoCapitalize="none"
                      style={{ flex: 1, backgroundColor: "#fffaf3", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "#f1e4d3", color: "#3b2a14" }}
                    />
                    {dateForm.mode === "fill" && (
                      <TextInput
                        value={dateForm.end}
                        onChangeText={(v) => setDateForm((f) => ({ ...f, end: v }))}
                        placeholder="End"
                        placeholderTextColor="#b8a48a"
                        autoCapitalize="none"
                        style={{ flex: 1, backgroundColor: "#fffaf3", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "#f1e4d3", color: "#3b2a14" }}
                      />
                    )}
                  </View>
                  <View className="flex-row" style={{ gap: 8 }}>
                    <Pressable onPress={submitDateForm} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#dd7f22" }}>
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>{dateForm.mode === "fill" ? "Continue" : "Show"}</Text>
                    </Pressable>
                    <Pressable onPress={() => setDateForm(null)} className="rounded-full px-4 py-2 active:opacity-90" style={{ backgroundColor: "#fef3e2" }}>
                      <Text style={{ color: "#7c4a12", fontWeight: "700", fontSize: 13 }}>Cancel</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {fillDates && (
                <View className="flex-row items-center justify-between px-4 py-2" style={{ backgroundColor: "#fef3e2" }}>
                  <Text style={{ fontSize: 12, color: "#7c4a12", fontWeight: "700" }}>Filling {fillDates.length} day{fillDates.length === 1 ? "" : "s"}</Text>
                  <Pressable onPress={() => setFill(null)} hitSlop={8}>
                    <Text style={{ fontSize: 12, color: "#dc2626", fontWeight: "700" }}>Cancel</Text>
                  </Pressable>
                </View>
              )}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#f1e4d3" }} contentContainerStyle={{ padding: 8, gap: 8 }}>
                {chip("Today's marks", showToday)}
                {chip("Yesterday", showYesterday)}
                {chip("Last 7 days", showLast7)}
                {chip("Pick a date", () => openDateForm("lookup"))}
                {chip("Fill many days", () => openDateForm("fill"))}
              </ScrollView>

              <View style={{ paddingHorizontal: 16, paddingTop: 8, backgroundColor: "#fff" }}>
                <Text style={{ fontSize: 11, color: "#dd7f22" }}>
                  Just write/Speak your Sadhna
                  <Text style={{ color: "#e9b676" }}>{activitiesRef.current.length ? ` (${activitiesRef.current.map((a) => a.name).join(", ")})` : ""}</Text>
                </Text>
              </View>

              <View className="flex-row items-end px-4 py-3" style={{ gap: 8, backgroundColor: "#fff" }}>
                <Pressable
                  onPress={recording ? stopRecording : startRecording}
                  disabled={busy && !recording}
                  accessibilityLabel={recording ? "Stop recording" : "Start voice input"}
                  className="items-center justify-center active:opacity-90"
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: recording ? "#dc2626" : "#fef3e2", opacity: busy && !recording ? 0.5 : 1 }}
                >
                  <Icon name={recording ? "close" : "mic"} size={20} color={recording ? "#fff" : "#dd7f22"} />
                </Pressable>
                <TextInput
                  value={input}
                  onChangeText={setInput}
                  placeholder={recording ? "Listening... stays on until you tap the red button" : ready ? "Type your sadhana..." : "Loading..."}
                  placeholderTextColor="#b8a48a"
                  multiline
                  onSubmitEditing={handleSend}
                  style={{ flex: 1, maxHeight: 100, backgroundColor: "#fffaf3", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, color: "#3b2a14", fontSize: 14, borderWidth: 1, borderColor: "#f1e4d3" }}
                />
                <Pressable
                  onPress={handleSend}
                  disabled={!input.trim() || busy}
                  className="items-center justify-center active:opacity-90"
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#dd7f22", opacity: !input.trim() || busy ? 0.5 : 1 }}
                >
                  <Icon name="send" size={20} color="#fff" />
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

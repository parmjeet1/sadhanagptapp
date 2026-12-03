import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { View, Text, Pressable, TextInput, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RNBottomSheet, { SelectField } from '../../components/BottomSheet';
import Icon from '../../components/Icon';
import { localToday, daysBefore } from '../dates';

// Mobile port of the web reading-lecture-feature/components/ui.jsx. Same export names and props.
// Differences: `inputCls` is a React Native style object (alias `inputStyle`); `Input`, `DateField`, `Select`,
// `ToastHost` are new helpers for the things the web did with <input>, <input type=date>, <select>, fixed toast.

export const DEFAULT_AUTHOR = 'Srila Prabhupada';

export const STATUS_LABEL = {
  not_started: { en: 'Not started', hi: 'शुरू नहीं' },
  ongoing: { en: 'Ongoing', hi: 'जारी' },
  completed: { en: 'Completed', hi: 'पूर्ण' },
  skipped: { en: 'Skipped', hi: 'छोड़ा' },
};

const STATUS_STYLE = {
  not_started: { bg: '#f3f4f6', fg: '#6b7280', border: '#e5e7eb', dot: '#d1d5db' },
  ongoing: { bg: '#fffbeb', fg: '#b45309', border: '#fde68a', dot: '#fbbf24' },
  completed: { bg: '#ecfdf5', fg: '#047857', border: '#a7f3d0', dot: '#10b981' },
  skipped: { bg: '#f1f5f9', fg: '#94a3b8', border: '#e2e8f0', dot: '#cbd5e1' },
};

/** Card look used by the tabs (white, rounded, hairline border, soft shadow) */
export const cardStyle = {
  backgroundColor: '#fff',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: '#f3f4f6',
  shadowColor: '#0f172a',
  shadowOpacity: 0.04,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 8 },
  elevation: 2,
};

/** Tap to move to the next status. */
export const StatusChip = ({ status, lang = 'en', onClick, disabled }) => {
  const s = STATUS_STYLE[status] || STATUS_STYLE.not_started;
  return (
    <Pressable
      onPress={onClick}
      disabled={disabled}
      style={({ pressed }) => ({
        alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
        backgroundColor: s.bg, borderColor: s.border, opacity: pressed ? 0.8 : 1,
      })}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.dot }} />
      <Text style={{ fontSize: 12, fontWeight: '700', color: s.fg }}>{(STATUS_LABEL[status] || STATUS_LABEL.not_started)[lang]}</Text>
    </Pressable>
  );
};

export const NewBadge = () => (
  <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: '#fff1f2', borderWidth: 1, borderColor: '#ffe4e6' }}>
    <Text style={{ fontSize: 10, fontWeight: '900', color: '#e11d48', letterSpacing: 0.5 }}>NEW</Text>
  </View>
);

/** Slide-up sheet used by the "add" forms (same props as the web one: open, title, onClose). */
export const BottomSheet = ({ open, title, onClose, children }) => (
  <RNBottomSheet visible={!!open} onClose={onClose}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ flex: 1, fontSize: 18, fontWeight: '800', color: '#0f172a' }}>{title}</Text>
      <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={8} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="close" size={18} color="#6b7280" />
      </Pressable>
    </View>
    <View>{children}</View>
  </RNBottomSheet>
);

export const Field = ({ label, children }) => (
  <View style={{ marginBottom: 16 }}>
    <Text style={{ fontSize: 12, fontWeight: '800', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>{label}</Text>
    {children}
  </View>
);

/** Style for a text box (the web `inputCls`). */
export const inputCls = {
  borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', borderRadius: 16,
  paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, fontWeight: '600', color: '#0f172a',
};
export const inputStyle = inputCls;

/** A text box with the standard look; pass any TextInput props (use onChangeText). */
export const Input = ({ style, ...rest }) => (
  <TextInput placeholderTextColor="#9ca3af" autoCapitalize="none" {...rest} style={[inputCls, style]} />
);

/** Drop-down (replaces <select>): options = [{ value, label }] */
export const Select = ({ value, options, onChange }) => <SelectField value={value} options={options} onChange={onChange} />;

/** Date box for YYYY-MM-DD with Today / Yesterday shortcuts (replaces <input type="date">). `max` is the latest allowed day. */
export const DateField = ({ value, onChange, max = localToday() }) => {
  const today = localToday();
  const yesterday = daysBefore(today, 1);
  const chip = (label, v) => (
    <Pressable key={label} onPress={() => onChange(v)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: value === v ? '#1e293b' : '#e5e7eb', backgroundColor: value === v ? '#1e293b' : '#fff' }}>
      <Text style={{ fontSize: 12, fontWeight: '800', color: value === v ? '#fff' : '#6b7280' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <Input value={value} onChangeText={onChange} placeholder={`YYYY-MM-DD (latest ${max})`} keyboardType="numbers-and-punctuation" maxLength={10} />
      <View style={{ flexDirection: 'row', gap: 8 }}>{chip('Today', today)}{chip('Yesterday', yesterday)}</View>
    </View>
  );
};

// ---- Toast: floats over the whole screen when a <ToastHost /> is mounted on the screen, otherwise a bar inside the page ----
const toastStore = { entries: new Map(), hosts: 0, version: 0, subs: new Set() };
const toastEmit = () => { toastStore.version += 1; toastStore.subs.forEach((f) => f()); };
const toastSubscribe = (f) => { toastStore.subs.add(f); return () => toastStore.subs.delete(f); };
const toastVersion = () => toastStore.version;

const ToastBar = ({ toast, onUndo, style }) => (
  <View style={[{ alignSelf: 'center', maxWidth: '92%', backgroundColor: '#1e293b', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>
    <Text style={{ flexShrink: 1, color: '#fff', fontSize: 13, fontWeight: '600' }}>{toast.message}</Text>
    {toast.undo ? (
      <Pressable onPress={onUndo} hitSlop={8}><Text style={{ color: '#fcd34d', fontWeight: '900' }}>Undo</Text></Pressable>
    ) : null}
  </View>
);

/** Put once on a screen (last child of the screen's root View) so toasts float above the scrolling page. */
export const ToastHost = ({ bottom = 112 }) => {
  useSyncExternalStore(toastSubscribe, toastVersion);
  useEffect(() => {
    toastStore.hosts += 1; toastEmit();
    return () => { toastStore.hosts -= 1; toastEmit(); };
  }, []);
  const last = Array.from(toastStore.entries.values()).pop();
  if (!last) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom, zIndex: 90, elevation: 20 }}>
      <ToastBar toast={last.toast} onUndo={last.onUndo} />
    </View>
  );
};

/** `inline` shows the bar inside the page even when a ToastHost exists (use it inside a Modal). */
export const Toast = ({ toast, onUndo, inline = false }) => {
  const id = useRef({}).current;
  useSyncExternalStore(toastSubscribe, toastVersion);
  useEffect(() => {
    if (toast && !inline) toastStore.entries.set(id, { toast, onUndo }); else toastStore.entries.delete(id);
    toastEmit();
  }, [toast, onUndo, id, inline]);
  useEffect(() => () => { toastStore.entries.delete(id); toastEmit(); }, [id]);
  if (!toast || (toastStore.hosts > 0 && !inline)) return null;
  return <ToastBar toast={toast} onUndo={onUndo} style={{ marginVertical: 8 }} />;
};

/** Full-screen window (used for the counsellor's customise / status windows). */
export const FullWindow = ({ title, subtitle, onClose, right, children, footer }) => (
  <Modal visible animationType="slide" onRequestClose={onClose}>
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#f8fafc' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
        <Pressable onPress={onClose} accessibilityLabel="Back" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 1 }}>
          <Icon name="arrow_back" size={22} color="#0f172a" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>{title}</Text>
          {subtitle ? <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: '#9ca3af' }}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer ? <View style={{ paddingHorizontal: 20, paddingVertical: 16, borderTopWidth: 1, borderTopColor: '#f1f5f9', backgroundColor: '#fff' }}>{footer}</View> : null}
    </SafeAreaView>
  </Modal>
);

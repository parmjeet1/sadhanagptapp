import React from 'react';
import { View, Text, Pressable } from 'react-native';

// Small building blocks used by the counsellor windows (buttons, info box, small round icon buttons).
// The shared ones (FullWindow, BottomSheet, Field, Input, Select, StatusChip, Toast) live in ../components/ui.

const TONES = {
  dark: { bg: '#1e293b', fg: '#fff', border: '#1e293b' },
  ghost: { bg: '#fff', fg: '#4b5563', border: '#e5e7eb' },
  red: { bg: '#ef4444', fg: '#fff', border: '#ef4444' },
  blue: { bg: '#eff6ff', fg: '#2563eb', border: '#eff6ff' },
  green: { bg: '#059669', fg: '#fff', border: '#059669' },
};

export const Btn = ({ label, onPress, disabled, tone = 'dark', style, small }) => {
  const t = TONES[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [{
        paddingVertical: small ? 10 : 13, paddingHorizontal: 14, borderRadius: small ? 12 : 16, alignItems: 'center', justifyContent: 'center',
        backgroundColor: t.bg, borderWidth: 1, borderColor: t.border, opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      }, style]}
    >
      <Text style={{ fontSize: small ? 13 : 14, fontWeight: '800', color: t.fg }}>{label}</Text>
    </Pressable>
  );
};

/** The light-blue note at the top of the editing windows */
export const InfoBox = ({ children }) => (
  <View style={{ marginBottom: 16, borderRadius: 16, backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#dbeafe', paddingHorizontal: 16, paddingVertical: 12 }}>
    <Text style={{ fontSize: 12, fontWeight: '600', color: '#1d4ed8', lineHeight: 17 }}>{children}</Text>
  </View>
);

/** A small round text button (arrows, +, x). */
export const RoundBtn = ({ label, onPress, disabled, color = '#9ca3af', bg, accessibilityLabel }) => (
  <Pressable
    onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel} hitSlop={4}
    style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: bg || (pressed ? '#f3f4f6' : 'transparent'), opacity: disabled ? 0.2 : 1 })}
  >
    <Text style={{ fontSize: 18, fontWeight: '900', color }}>{label}</Text>
  </Pressable>
);

export const SmallLabel = ({ children, style }) => (
  <Text style={[{ fontSize: 11, fontWeight: '800', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1 }, style]}>{children}</Text>
);

export const Err = ({ children }) => (children ? <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444', marginBottom: 12 }}>{children}</Text> : null);

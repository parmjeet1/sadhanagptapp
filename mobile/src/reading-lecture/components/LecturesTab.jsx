import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { NewBadge, BottomSheet, Field, Input, Select, DateField, cardStyle } from './ui';
import Icon from '../../components/Icon';
import Ring from './Ring';
import LinkLine from './LinkLine';
import { openLink, safeLink } from '../links';
import { KINDS, KIND_ORDER, SPEAKER_OPTIONS, speakerFromChoice } from '../kinds';
import { groupByDate, localToday, isRealDate } from '../dates';
import { summarizeHearing } from '../mappers';

const looksLikeUrl = (v) => !v || /^https?:\/\/\S+\.\S+/i.test(v.trim());
const blank = () => ({ title: '', option: 'Srila Prabhupada', other: '', link: '', heardOn: localToday() });
const SPEAKER_SELECT = SPEAKER_OPTIONS.map((o) => ({ value: o, label: o }));

/** The Hearing tab: circles, lectures recommended by the counsellor, and the date-wise history. */
const LecturesTab = ({ store, lang }) => {
  const { lectures, heardIds, heard, markHeard, unmarkHeard, addHeard, removeHeard } = store;
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState(blank());
  const [error, setError] = useState('');
  const [open, setOpen] = useState({ rec: false, hist: false }); // both lists start collapsed
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const s = summarizeHearing(lectures, heard, heardIds);
  const days = groupByDate(heard);

  const submit = () => {
    if (!form.title.trim()) { setError('Please enter the lecture title.'); return; }
    if (!looksLikeUrl(form.link)) { setError('The link should start with http:// or https://'); return; }
    if (!isRealDate(form.heardOn) || form.heardOn > localToday()) { setError('Please give the date as YYYY-MM-DD (not in the future).'); return; }
    addHeard({ title: form.title.trim(), speaker: speakerFromChoice(form.option, form.other), link: form.link.trim(), heardOn: form.heardOn });
    setForm(blank());
    setError('');
    setSheet(false);
  };

  const sectionHeader = (key, title, sub) => (
    <Pressable onPress={() => toggle(key)} accessibilityState={{ expanded: open[key] }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#1e293b' }}>{title}</Text>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#9ca3af' }}>{sub}</Text>
      </View>
      <Icon name={open[key] ? 'expand_less' : 'expand_more'} size={24} color="#9ca3af" />
    </Pressable>
  );

  return (
    <View style={{ gap: 24 }}>
      <LinearGradient colors={['#6366f1', '#9333ea']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 20, overflow: 'hidden' }}>
        <Text style={{ color: '#e0e7ff', fontWeight: '600', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>My Hearing</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-around', gap: 12 }}>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Ring size={92} stroke={10} max={s.total} track="rgba(255,255,255,0.25)" segments={[{ value: s.byKind.prabhupada, color: KINDS.prabhupada.hex }]}>
              <Text style={{ color: '#fff', fontSize: 26, fontWeight: '900' }}>{s.byKind.prabhupada}</Text>
            </Ring>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#e0e7ff' }}>Srila Prabhupada</Text>
          </View>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Ring size={92} stroke={10} max={s.total} track="rgba(255,255,255,0.25)" segments={KIND_ORDER.map((k) => ({ value: s.byKind[k], color: KINDS[k].hex }))}>
              <Text style={{ color: '#fff', fontSize: 26, fontWeight: '900' }}>{s.total}</Text>
            </Ring>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#e0e7ff' }}>Total heard</Text>
            <Text style={{ fontSize: 10, fontWeight: '600', color: '#c7d2fe', marginTop: -4 }}>{s.recommendedHeard} of {s.recommended} recommended</Text>
          </View>
        </View>
        <Text style={{ marginTop: 16, fontSize: 12, fontWeight: '600', color: '#eef2ff' }}>{s.last7} in the last 7 days</Text>
        <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KIND_ORDER.map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: KINDS[k].hex, borderWidth: 1, borderColor: '#fff' }} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>{KINDS[k].label} {s.byKind[k]}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      {/* Recommended */}
      <View style={{ ...cardStyle, paddingHorizontal: 20, paddingVertical: 16 }}>
        {sectionHeader('rec', 'Recommended lectures', `${s.recommendedHeard} of ${s.recommended} heard`)}
        {open.rec && <Text style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af', marginTop: 4 }}>Tick a lecture when you have heard it. Tap the name or the link to listen.</Text>}
        {open.rec && (
          <View>
            {lectures.length === 0 && <Text style={{ fontSize: 13, color: '#9ca3af', paddingVertical: 12 }}>No lectures recommended yet.</Text>}
            {lectures.map((l, i) => {
              const done = heardIds.has(l.id);
              const k = KINDS[l.kind || 'others'];
              const has = !!safeLink(l.link);
              return (
                <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: i === lectures.length - 1 ? 0 : 1, borderBottomColor: '#f9fafb' }}>
                  <Pressable
                    onPress={() => (done ? unmarkHeard(l.id) : markHeard(l))}
                    accessibilityLabel={done ? 'Mark as not heard' : 'Mark as heard'}
                    style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: done ? '#10b981' : '#d1d5db', backgroundColor: done ? '#10b981' : 'transparent' }}
                  >
                    {done && <Icon name="check" size={16} color="#fff" />}
                  </Pressable>
                  <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: k.hex }} />
                  <Pressable disabled={!has} onPress={() => openLink(l.link)} style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text style={{ flexShrink: 1, fontSize: 15, fontWeight: '700', lineHeight: 20, color: done ? '#9ca3af' : '#1e293b' }}>{lang === 'hi' && l.title_hi ? l.title_hi : l.title}</Text>
                      {l.addedDaysAgo <= 7 && <NewBadge />}
                    </View>
                    <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af' }}>{l.speaker}</Text>
                    <LinkLine link={l.link} />
                  </Pressable>
                  {!has && <Text style={{ fontSize: 11, color: '#d1d5db', fontWeight: '600' }}>no link</Text>}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* History, date-wise */}
      <View style={{ ...cardStyle, paddingHorizontal: 20, paddingVertical: 16 }}>
        {sectionHeader('hist', 'Lectures I heard', `${s.total} in all · ${s.last7} in the last 7 days`)}
        {open.hist && heard.length === 0 && <Text style={{ fontSize: 13, color: '#9ca3af', paddingVertical: 12 }}>Nothing added yet.</Text>}
        {open.hist && days.map((d) => (
          <View key={d.date} style={{ marginTop: 12 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, color: '#9ca3af', marginBottom: 4 }}>{d.label}</Text>
            <View>
              {d.rows.map((h, i) => {
                const k = KINDS[h.kind || 'others'];
                const has = !!safeLink(h.link);
                return (
                  <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: i === d.rows.length - 1 ? 0 : 1, borderBottomColor: '#f9fafb' }}>
                    <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: k.hex }} />
                    <Pressable disabled={!has} onPress={() => openLink(h.link)} style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: '#1e293b', lineHeight: 20 }}>{h.title}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af' }}>{h.speaker}</Text>
                      <LinkLine link={h.link} />
                      {h.lectureId !== null && h.lectureId !== undefined && <Text style={{ fontSize: 9, fontWeight: '600', color: '#9ca3af' }}>From the recommended list</Text>}
                    </Pressable>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, backgroundColor: k.bg, borderColor: k.border }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: k.fg }}>{k.label}</Text>
                    </View>
                    <Pressable onPress={() => removeHeard(h.id)} accessibilityLabel="Remove" hitSlop={8} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="close" size={18} color="#d1d5db" />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
        <Pressable onPress={() => setSheet(true)} style={({ pressed }) => ({ marginTop: 12, paddingVertical: 12, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#c7d2fe', alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ color: '#4f46e5', fontWeight: '800', fontSize: 14 }}>+ Add a lecture I heard</Text>
        </Pressable>
      </View>

      <BottomSheet open={sheet} title="Add a lecture I heard" onClose={() => setSheet(false)}>
        <Field label="Title">
          <Input value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Lecture title" autoCapitalize="sentences" />
        </Field>
        <Field label="Speaker">
          <Select value={form.option} options={SPEAKER_SELECT} onChange={(v) => setForm({ ...form, option: v })} />
        </Field>
        {form.option === 'Others' && (
          <Field label="Speaker name (optional)">
            <Input value={form.other} onChangeText={(v) => setForm({ ...form, other: v })} placeholder="Name" autoCapitalize="words" />
          </Field>
        )}
        <Field label="Link (optional)">
          <Input value={form.link} onChangeText={(v) => setForm({ ...form, link: v })} placeholder="https://..." keyboardType="url" />
        </Field>
        <Field label="Date heard">
          <DateField value={form.heardOn} onChange={(v) => setForm({ ...form, heardOn: v })} />
        </Field>
        {!!error && <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444', marginBottom: 12 }}>{error}</Text>}
        <Pressable onPress={submit} style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 16, backgroundColor: '#1e293b', alignItems: 'center', opacity: pressed ? 0.9 : 1 })}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Add lecture</Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
};

export default LecturesTab;

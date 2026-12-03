import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { FullWindow, BottomSheet, Field, Input, Select, cardStyle } from '../components/ui';
import LinkLine from '../components/LinkLine';
import { SPEAKER_OPTIONS, speakerFromChoice } from '../kinds';
import { Btn, InfoBox, RoundBtn, Err } from './parts';

const isUrl = (v) => !v || /^https?:\/\/\S+\.\S+/i.test(String(v).trim());
const speakerOptions = SPEAKER_OPTIONS.map((o) => ({ value: o, label: o }));
const emptyForm = { title: '', option: 'Srila Prabhupada', other: '', link: '' };

/**
 * Counsellor: edit the recommended lecture list for a group (add one by one, move, remove).
 * The web page can also upload an Excel sheet (Title, Speaker, Link); that is not on the phone app.
 */
const LectureListEditor = ({ scopeName, initial, isCustom, onSave, onReset, onClose }) => {
  const [list, setList] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  const add = (items) => { setList((l) => [...l, ...items.map((x, i) => ({ id: `n${Date.now()}${i}`, title_hi: '', addedDaysAgo: 0, ...x }))]); setDirty(true); };
  const remove = (id) => { setList((l) => l.filter((x) => x.id !== id)); setDirty(true); };
  const move = (i, d) => { setList((l) => { const c = [...l]; const j = i + d; if (j < 0 || j >= c.length) return l; [c[i], c[j]] = [c[j], c[i]]; return c; }); setDirty(true); };

  const submit = () => {
    if (!form.title.trim()) { setError('Please enter the lecture title.'); return; }
    if (!isUrl(form.link)) { setError('The link should start with http:// or https://'); return; }
    add([{ title: form.title.trim(), speaker: speakerFromChoice(form.option, form.other), link: form.link.trim() }]);
    setForm(emptyForm); setError(''); setSheet(false);
  };

  return (
    <FullWindow
      title="Recommended lectures" subtitle={`For: ${scopeName}`} onClose={onClose}
      footer={(
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn label="Cancel" tone="ghost" onPress={onClose} style={{ flex: 1 }} />
          <Btn label="Save for mentees" disabled={!dirty || busy} onPress={() => run(() => onSave(list))} style={{ flex: 2 }} />
        </View>
      )}
    >
      <InfoBox>
        {isCustom ? 'You made a custom lecture list for this group.' : 'Showing the default list. When you save, a copy becomes the list for this group.'} Lectures you add show a NEW badge to mentees for a week.
      </InfoBox>

      <Btn label="+ Add a lecture" tone="blue" onPress={() => setSheet(true)} style={{ marginBottom: 16 }} />

      <View style={[cardStyle, { borderRadius: 22, paddingHorizontal: 16 }]}>
        {list.length === 0 ? <Text style={{ paddingVertical: 24, textAlign: 'center', fontSize: 13, color: '#9ca3af' }}>No lectures yet.</Text> : null}
        {list.map((l, i) => (
          <View key={String(l.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: '#f9fafb' }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1e293b', lineHeight: 19 }}>{l.title}</Text>
              <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '500', color: '#9ca3af' }}>{l.speaker}{l.link ? '' : ' · no link'}</Text>
              <LinkLine link={l.link} />
            </View>
            <RoundBtn label="↑" accessibilityLabel="Move up" disabled={i === 0} onPress={() => move(i, -1)} />
            <RoundBtn label="↓" accessibilityLabel="Move down" disabled={i === list.length - 1} onPress={() => move(i, 1)} />
            <RoundBtn label="×" color="#fca5a5" accessibilityLabel="Remove lecture" onPress={() => remove(l.id)} />
          </View>
        ))}
      </View>
      <Btn label="Reset to default list" tone="ghost" disabled={busy} onPress={() => run(() => onReset())} style={{ marginTop: 16, borderColor: 'transparent', backgroundColor: 'transparent' }} />

      <BottomSheet open={sheet} title="Add a lecture" onClose={() => setSheet(false)}>
        <Field label="Title"><Input value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="Lecture title" autoCapitalize="sentences" /></Field>
        <Field label="Speaker"><Select value={form.option} options={speakerOptions} onChange={(v) => setForm({ ...form, option: v })} /></Field>
        {form.option === 'Others' ? (
          <Field label="Speaker name (optional)"><Input value={form.other} onChangeText={(t) => setForm({ ...form, other: t })} placeholder="Name" autoCapitalize="words" /></Field>
        ) : null}
        <Field label="Link (optional)"><Input value={form.link} onChangeText={(t) => setForm({ ...form, link: t })} placeholder="https://..." keyboardType="url" /></Field>
        <Err>{error}</Err>
        <Btn label="Add lecture" onPress={submit} />
      </BottomSheet>
    </FullWindow>
  );
};

export default LectureListEditor;

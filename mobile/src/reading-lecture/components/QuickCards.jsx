import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import useReadingLectureStore from '../useReadingLectureStore';
import { BottomSheet, Field, Input, Select, DateField, Toast } from './ui';
import { SPEAKER_OPTIONS, speakerFromChoice } from '../kinds';
import { localToday, isRealDate } from '../dates';
import { quickKindOf, isFilled } from '../quickHelpers';
import { onSadhnaActivityUpdated } from '../../lib/sadhnaEvents';
import { getItem, setItem } from '../../lib/storage';

// Small optional cards shown under the Reading / Hearing activity on the main sadhana screen
// (student and counsellor dashboards) and inside the Sadhna bot. Nothing here is compulsory: the person can ignore the cards.

const QuickContext = createContext(null);

/** Wrap the activity list once; it loads the person's books and lectures a single time for both cards. */
export const QuickCardsProvider = ({ children, inBot = false }) => {
  const store = useReadingLectureStore();
  const { reload } = store;
  useEffect(() => onSadhnaActivityUpdated(() => reload()), [reload]); // the Sadhna bot saved something
  return (
    <QuickContext.Provider value={store}>
      {children}
      <Toast toast={store.toast} onUndo={() => { store.toast?.undo?.(); }} inline={inBot} />
    </QuickContext.Provider>
  );
};

// "Skip" for the day is remembered on the phone (the web keeps it in localStorage).
const dismissKey = (kind, date) => `rl_quick_dismiss_${kind}_${date}`;
const useDismissed = (key, inBot) => {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (inBot) return undefined;
    let alive = true;
    getItem(key).then((v) => { if (alive && v === '1') setHidden(true); });
    return () => { alive = false; };
  }, [key, inBot]);
  const skip = () => { if (!inBot) setItem(key, '1'); setHidden(true); };
  return [hidden, skip];
};

const cardStyle = (highlight, inBot) => ({
  ...(inBot ? { marginVertical: 4, maxWidth: 340 } : { marginBottom: 16, marginTop: -4 }),
  borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12,
  borderColor: highlight ? '#fcd34d' : '#e5e7eb',
  backgroundColor: highlight ? '#fffbeb' : '#fff',
});
const labelStyle = { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, color: '#9ca3af' };
const valueStyle = { fontSize: 14, fontWeight: '700', color: '#0f172a' };

const SmallBtn = ({ label, onPress, ghost }) => (
  <Pressable onPress={onPress} style={({ pressed }) => ({ paddingHorizontal: ghost ? 12 : 14, paddingVertical: 6, borderRadius: 999, opacity: pressed ? 0.8 : 1, ...(ghost ? { borderWidth: 1, borderColor: '#e5e7eb' } : { backgroundColor: '#1e293b' }) })}>
    <Text style={{ fontSize: 12, fontWeight: '800', color: ghost ? '#4b5563' : '#fff' }}>{label}</Text>
  </Pressable>
);

const PrimaryBtn = ({ label, onPress }) => (
  <Pressable onPress={onPress} style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 16, backgroundColor: '#1e293b', alignItems: 'center', opacity: pressed ? 0.9 : 1 })}>
    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{label}</Text>
  </Pressable>
);

const Prompt = ({ text, onSkip }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
    <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', color: '#b45309' }}>{text}</Text>
    <Pressable onPress={onSkip} hitSlop={8}><Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(180,83,9,0.7)' }}>Skip</Text></Pressable>
  </View>
);

/** The card under an activity. Renders nothing for other activities or when the lists could not be loaded. */
export const QuickCardFor = ({ activity, selectedDate, inBot = false }) => {
  const store = useContext(QuickContext);
  const kind = quickKindOf(activity);
  if (!store || !kind || store.loadError) return null;
  const date = selectedDate || localToday();
  const filled = isFilled(activity);
  return kind === 'reading'
    ? <ReadingCard store={store} filled={filled} date={date} inBot={inBot} />
    : <HearingCard store={store} filled={filled} date={date} inBot={inBot} />;
};

// ---------------------------------------------------------------- Reading

const joinTitles = (books) => {
  if (!books.length) return '';
  const shown = books.slice(0, 2).map((b) => b.title).join(', ');
  return books.length > 2 ? `${shown} +${books.length - 2} more` : shown;
};

const ListRow = ({ title, children }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
    <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{title}</Text>
    {children}
  </View>
);

const ReadingCard = ({ store, filled, date, inBot }) => {
  const { levels, myBooks, statusOf, setBookStatus, addMyBook } = store;
  const [sheet, setSheet] = useState(false);
  const [hidden, skip] = useDismissed(dismissKey('reading', date), inBot);
  const [showAll, setShowAll] = useState(false);
  const [mine, setMine] = useState({ title: '', author: '' });
  const [error, setError] = useState('');

  const all = useMemo(() => levels.flatMap((l) => l.books).concat(myBooks), [levels, myBooks]);
  const ongoing = all.filter((b) => statusOf(b.id) === 'ongoing');
  const waiting = levels.flatMap((l) => l.books).filter((b) => statusOf(b.id) === 'not_started');
  const prompt = (inBot || filled) && !hidden;

  const closeSheet = () => { setSheet(false); skip(); };
  const addOwn = async () => {
    if (!mine.title.trim()) { setError('Please enter the book name.'); return; }
    setError('');
    await addMyBook({ title: mine.title.trim(), author: mine.author.trim(), status: 'ongoing' });
    setMine({ title: '', author: '' });
  };

  return (
    <View style={cardStyle(prompt, inBot)}>
      {prompt && <Prompt text={ongoing.length ? 'Still reading this? Update if it has changed.' : 'Nice! Which book did you read?'} onSkip={skip} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={labelStyle}>Presently reading</Text>
          {ongoing.length ? <Text style={valueStyle}>{joinTitles(ongoing)}</Text> : <Text style={{ ...valueStyle, color: '#9ca3af', fontWeight: '600' }}>No book chosen</Text>}
        </View>
        <SmallBtn label="Update" onPress={() => setSheet(true)} />
      </View>

      <BottomSheet open={sheet} title="What are you reading?" onClose={closeSheet}>
        <Text style={{ ...labelStyle, marginBottom: 4 }}>Reading now (you can have more than one)</Text>
        {ongoing.length === 0 && <Text style={{ fontSize: 13, color: '#9ca3af', fontWeight: '600', paddingVertical: 8 }}>No book chosen yet. Pick from below.</Text>}
        {ongoing.map((b) => (
          <ListRow key={b.id} title={b.title}>
            <SmallBtn label="Done" onPress={() => setBookStatus(b.id, 'completed', 'Marked as completed')} />
            <SmallBtn ghost label="Stop" onPress={() => setBookStatus(b.id, 'not_started')} />
          </ListRow>
        ))}

        <Text style={{ ...labelStyle, marginTop: 20, marginBottom: 4 }}>Recommended books</Text>
        {waiting.length === 0 && <Text style={{ fontSize: 13, color: '#9ca3af', fontWeight: '600', paddingVertical: 8 }}>No more books waiting in your list.</Text>}
        {(showAll ? waiting : waiting.slice(0, 5)).map((b) => (
          <ListRow key={b.id} title={b.title}>
            <SmallBtn ghost label="Start" onPress={() => setBookStatus(b.id, 'ongoing', 'Started reading')} />
          </ListRow>
        ))}
        {waiting.length > 5 && (
          <Pressable onPress={() => setShowAll((v) => !v)} style={{ marginTop: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: '#2563eb' }}>{showAll ? 'Show fewer' : `Show all ${waiting.length}`}</Text>
          </Pressable>
        )}

        <Text style={{ ...labelStyle, marginTop: 20, marginBottom: 8 }}>Reading something else?</Text>
        <Field label="Book name">
          <Input value={mine.title} onChangeText={(v) => setMine({ ...mine, title: v })} placeholder="Book name" autoCapitalize="sentences" />
        </Field>
        <Field label="Author (optional)">
          <Input value={mine.author} onChangeText={(v) => setMine({ ...mine, author: v })} placeholder="Author" autoCapitalize="words" />
        </Field>
        {!!error && <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444', marginBottom: 12 }}>{error}</Text>}
        <PrimaryBtn label="Add and start reading" onPress={addOwn} />
      </BottomSheet>
    </View>
  );
};

// ---------------------------------------------------------------- Hearing

const looksLikeUrl = (v) => !v || /^https?:\/\/\S+\.\S+/i.test(v.trim());
const blankLecture = () => ({ title: '', option: 'Srila Prabhupada', other: '', link: '', heardOn: localToday() });
const SPEAKER_SELECT = SPEAKER_OPTIONS.map((o) => ({ value: o, label: o }));

const HearingCard = ({ store, filled, date, inBot }) => {
  const { lectures, heard, heardIds, markHeard, unmarkHeard, addHeard } = store;
  const [sheet, setSheet] = useState(false);
  const [hidden, skip] = useDismissed(dismissKey('hearing', date), inBot);
  const [form, setForm] = useState(blankLecture());
  const [error, setError] = useState('');

  const today = localToday();
  const heardToday = heard.filter((h) => h.heardOn === today).length;
  const last = heard[0];
  const prompt = (inBot || filled) && !hidden;
  const open = [...lectures].sort((a, b) => Number(heardIds.has(a.id)) - Number(heardIds.has(b.id)));
  const recHeard = lectures.filter((l) => heardIds.has(l.id)).length;

  const closeSheet = () => { setSheet(false); skip(); };
  const submit = async () => {
    if (!form.title.trim()) { setError('Please enter the lecture title.'); return; }
    if (!looksLikeUrl(form.link)) { setError('The link should start with http:// or https://'); return; }
    if (!isRealDate(form.heardOn) || form.heardOn > today) { setError('Please give the date as YYYY-MM-DD (not in the future).'); return; }
    setError('');
    await addHeard({ title: form.title.trim(), speaker: speakerFromChoice(form.option, form.other), link: form.link.trim(), heardOn: form.heardOn });
    setForm(blankLecture());
  };

  return (
    <View style={cardStyle(prompt, inBot)}>
      {prompt && <Prompt text="Nice! Which lecture did you hear?" onSkip={skip} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={labelStyle}>{`Lectures heard ${heardToday > 0 ? `· ${heardToday} today` : ''}`}</Text>
          {last ? <Text style={valueStyle}>{last.title}</Text> : <Text style={{ ...valueStyle, color: '#9ca3af', fontWeight: '600' }}>Nothing added yet</Text>}
        </View>
        <SmallBtn label="Fill" onPress={() => setSheet(true)} />
      </View>

      <BottomSheet open={sheet} title="Lectures I heard" onClose={closeSheet}>
        <Text style={{ ...labelStyle, marginBottom: 4 }}>{`Recommended · ${recHeard} of ${lectures.length} heard`}</Text>
        {open.length === 0 && <Text style={{ fontSize: 13, color: '#9ca3af', fontWeight: '600', paddingVertical: 8 }}>Your counsellor has not recommended any lectures yet.</Text>}
        {open.map((l) => {
          const done = heardIds.has(l.id);
          return (
            <Pressable
              key={l.id}
              onPress={() => (done ? unmarkHeard(l.id) : markHeard(l))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}
            >
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: done ? '#10b981' : '#d1d5db', backgroundColor: done ? '#10b981' : 'transparent' }}>
                {done ? <Text style={{ color: '#fff', fontSize: 14, fontWeight: '900' }}>✓</Text> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{l.title}</Text>
                {!!l.speaker && <Text style={{ fontSize: 11, fontWeight: '600', color: '#9ca3af' }}>{l.speaker}</Text>}
              </View>
            </Pressable>
          );
        })}

        <Text style={{ ...labelStyle, marginTop: 20, marginBottom: 8 }}>Heard something else? Add your own</Text>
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
        <PrimaryBtn label="Add lecture" onPress={submit} />
      </BottomSheet>
    </View>
  );
};

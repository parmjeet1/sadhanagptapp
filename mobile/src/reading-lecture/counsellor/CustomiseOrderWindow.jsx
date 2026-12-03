import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { FullWindow, BottomSheet, Field, Input, Select, DEFAULT_AUTHOR, cardStyle } from '../components/ui';
import { Btn, InfoBox, RoundBtn, Err } from './parts';

const clone = (x) => JSON.parse(JSON.stringify(x));

/**
 * Counsellor window: use the arrows to re-order books, "+" to add a book to a level,
 * add / rename levels, remove books, reset to the default list. Works on a COPY until Save.
 * (The web version also lets you drag a book; on the phone the arrows do the same job.)
 */
const CustomiseOrderWindow = ({ scopeName, initialLevels, library: allBooks = [], isCustom, onSave, onReset, onClose }) => {
  const [levels, setLevels] = useState(() => clone(initialLevels));
  const [addFor, setAddFor] = useState(null); // level id
  const [pick, setPick] = useState('');
  const [form, setForm] = useState({ title: '', author: DEFAULT_AUTHOR });
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  // onSave / onReset may be slow (they talk to the server): disable the buttons meanwhile
  const run = async (fn) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };

  const change = (fn) => { setLevels((lv) => fn(clone(lv))); setDirty(true); };

  const move = (lvId, idx, dir) => change((lv) => {
    const li = lv.findIndex((l) => l.id === lvId);
    const book = lv[li].books[idx];
    const target = idx + dir;
    if (target >= 0 && target < lv[li].books.length) {
      lv[li].books.splice(idx, 1); lv[li].books.splice(target, 0, book);
    } else if (dir < 0 && li > 0) {            // first book moves up into the end of the previous level
      lv[li].books.splice(idx, 1); lv[li - 1].books.push(book);
    } else if (dir > 0 && li < lv.length - 1) { // last book moves down into the start of the next level
      lv[li].books.splice(idx, 1); lv[li + 1].books.unshift(book);
    }
    return lv;
  });

  const removeBook = (lvId, bookId) => change((lv) => { const l = lv.find((x) => x.id === lvId); l.books = l.books.filter((b) => b.id !== bookId); return lv; });
  const renameLevel = (lvId, name) => change((lv) => { lv.find((x) => x.id === lvId).name = name; return lv; });
  const addLevel = () => change((lv) => [...lv, { id: `n${Date.now()}`, name: `Level ${lv.length + 1}`, name_hi: '', books: [] }]);
  const removeLevel = (lvId) => change((lv) => lv.filter((l) => l.id !== lvId));

  const inList = new Set(levels.flatMap((l) => l.books.map((b) => b.id)));
  const library = allBooks.filter((b) => !inList.has(b.id));

  const submitAdd = () => {
    let book;
    if (pick) book = library.find((b) => String(b.id) === pick);
    else {
      if (!form.title.trim()) { setError('Choose a book from the list or type a new book name.'); return; }
      book = { id: `c${Date.now()}`, title: form.title.trim(), title_hi: '', author: form.author.trim() || DEFAULT_AUTHOR, link: '', addedDaysAgo: 0 };
    }
    change((lv) => { lv.find((l) => l.id === addFor).books.push({ ...book, addedDaysAgo: 0 }); return lv; });
    setAddFor(null); setPick(''); setForm({ title: '', author: DEFAULT_AUTHOR }); setError('');
  };

  const pickOptions = [{ value: '', label: '- or type a new book below -' }, ...library.map((b) => ({ value: String(b.id), label: b.title }))];

  return (
    <FullWindow
      title="Reading order"
      subtitle={`For: ${scopeName}`}
      onClose={onClose}
      footer={(
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn label="Cancel" tone="ghost" onPress={onClose} style={{ flex: 1 }} />
          <Btn label="Save for mentees" disabled={!dirty || busy} onPress={() => run(() => onSave(levels))} style={{ flex: 2 }} />
        </View>
      )}
    >
      <InfoBox>
        {isCustom ? 'You made a custom list for this group.' : 'Showing the default list. When you save, a copy becomes the list for this group.'}
        {' '}Use the arrows to change the order of a book. Mentees keep their progress.
      </InfoBox>

      <View style={{ gap: 16 }}>
        {levels.map((lv, li) => (
          <View key={String(lv.id)} style={[cardStyle, { borderRadius: 22 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
              <TextInput
                value={lv.name} onChangeText={(t) => renameLevel(lv.id, t)} accessibilityLabel="Level name"
                style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: '800', color: '#1e293b', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' }}
              />
              <RoundBtn label="+" color="#2563eb" bg="#eff6ff" accessibilityLabel={`Add a book to ${lv.name}`} onPress={() => { setAddFor(lv.id); setPick(''); setError(''); }} />
              {lv.books.length === 0 && li > 0 ? <RoundBtn label="×" color="#d1d5db" accessibilityLabel="Remove empty level" onPress={() => removeLevel(lv.id)} /> : null}
            </View>
            <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              {lv.books.length === 0 ? <Text style={{ fontSize: 12, color: '#d1d5db', fontWeight: '600', paddingVertical: 12 }}>No books. Tap + to add one.</Text> : null}
              {lv.books.map((b, i) => (
                <View key={String(b.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: '#f9fafb' }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#1e293b', lineHeight: 19 }}>{b.title}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '500', color: '#9ca3af' }}>{b.author}</Text>
                  </View>
                  <RoundBtn label="↑" accessibilityLabel="Move up" disabled={li === 0 && i === 0} onPress={() => move(lv.id, i, -1)} />
                  <RoundBtn label="↓" accessibilityLabel="Move down" disabled={li === levels.length - 1 && i === lv.books.length - 1} onPress={() => move(lv.id, i, 1)} />
                  <RoundBtn label="×" color="#fca5a5" accessibilityLabel="Remove book" onPress={() => removeBook(lv.id, b.id)} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>

      <Btn label="+ Add a level" tone="blue" onPress={addLevel} style={{ marginTop: 16, borderStyle: 'dashed', borderWidth: 2, borderColor: '#bfdbfe' }} />
      <Btn label="Reset to default list" tone="ghost" onPress={() => setConfirmReset(true)} style={{ marginTop: 12, borderColor: 'transparent', backgroundColor: 'transparent' }} />

      <BottomSheet open={!!addFor} title="Add a book" onClose={() => setAddFor(null)}>
        <Field label="Choose from the library">
          <Select value={pick} options={pickOptions} onChange={setPick} />
        </Field>
        {!pick && (
          <>
            <Field label="New book name"><Input value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="Book name" autoCapitalize="sentences" /></Field>
            <Field label="Author"><Input value={form.author} onChangeText={(t) => setForm({ ...form, author: t })} autoCapitalize="words" /></Field>
          </>
        )}
        <Err>{error}</Err>
        <Btn label="Add to level" onPress={submitAdd} />
      </BottomSheet>

      <BottomSheet open={confirmReset} title="Reset to default list?" onClose={() => setConfirmReset(false)}>
        <Text style={{ fontSize: 14, fontWeight: '500', color: '#6b7280', marginBottom: 20, lineHeight: 20 }}>
          Your custom order for {scopeName} will be removed and mentees will see the default list again. Their progress is kept.
        </Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn label="Keep mine" tone="ghost" onPress={() => setConfirmReset(false)} style={{ flex: 1 }} />
          <Btn label="Reset" tone="red" disabled={busy} onPress={() => run(() => onReset())} style={{ flex: 1 }} />
        </View>
      </BottomSheet>
    </FullWindow>
  );
};

export default CustomiseOrderWindow;

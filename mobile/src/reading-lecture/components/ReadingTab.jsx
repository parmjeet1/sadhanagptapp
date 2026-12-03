import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusChip, NewBadge, BottomSheet, Field, Input, Select, cardStyle, DEFAULT_AUTHOR } from './ui';
import Icon from '../../components/Icon';
import Ring from './Ring';
import { openLink } from '../links';

const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not started' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

const BookRow = ({ book, status, lang, onCycle, onSkip, onRemove, own, last }) => {
  const [menu, setMenu] = useState(false);
  const title = lang === 'hi' && book.title_hi ? book.title_hi : book.title;
  const act = (fn) => () => { fn(book.id); setMenu(false); };
  const menuBtn = (label, onPress, color = '#1e293b') => (
    <Pressable key={label} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e5e7eb' }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#f9fafb', opacity: status === 'skipped' ? 0.6 : 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <LinearGradient colors={['#fef3c7', '#fed7aa']} style={{ width: 40, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="menu_book" size={20} color="#b45309" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={{ flexShrink: 1, fontSize: 15, fontWeight: '700', color: '#1e293b', lineHeight: 20 }}>{title}</Text>
            {!own && book.addedDaysAgo <= 7 && <NewBadge />}
          </View>
          <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af', marginBottom: 6 }}>{book.author}</Text>
          <StatusChip status={status} lang={lang} onClick={() => onCycle(book.id)} />
        </View>
        <Pressable onPress={() => setMenu((m) => !m)} accessibilityLabel="More" hitSlop={8} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="more_horiz" size={22} color="#9ca3af" />
        </Pressable>
      </View>
      {menu && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginLeft: 52 }}>
          {!!book.link && menuBtn('Open link', () => { openLink(book.link); setMenu(false); }, '#2563eb')}
          {own
            ? menuBtn('Remove my book', act(onRemove), '#ef4444')
            : status === 'skipped'
              ? menuBtn('Bring back', act(onSkip))
              : menuBtn('Skip this book', act(onSkip))}
        </View>
      )}
    </View>
  );
};

const ReadingTab = ({ store, lang }) => {
  const { levels, statusOf, myBooks, cycleStatus, toggleSkip, addMyBook, removeMyBook, progress } = store;
  const [openLevels, setOpenLevels] = useState({});
  const [showSkipped, setShowSkipped] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState({ title: '', author: DEFAULT_AUTHOR, status: 'ongoing' });
  const [error, setError] = useState('');

  const isOpen = (lv) => !!openLevels[lv.id]; // every level starts collapsed
  const skipped = levels.flatMap((lv) => lv.books).filter((b) => statusOf(b.id) === 'skipped');
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const ongoingBook = levels.flatMap((lv) => lv.books).find((b) => statusOf(b.id) === 'ongoing');

  const submit = () => {
    if (!form.title.trim()) { setError('Please enter the book name.'); return; }
    addMyBook({ ...form, title: form.title.trim(), author: form.author.trim() || DEFAULT_AUTHOR });
    setForm({ title: '', author: DEFAULT_AUTHOR, status: 'ongoing' });
    setError('');
    setSheet(false);
  };

  return (
    <View style={{ gap: 24 }}>
      {/* Summary */}
      <LinearGradient colors={['#14b8a6', '#2563eb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 20, overflow: 'hidden' }}>
        <Text style={{ color: '#ccfbf1', fontWeight: '600', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>My Reading</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          <Ring size={96} stroke={10} max={progress.total} track="rgba(255,255,255,0.25)" segments={[{ value: progress.done, color: '#ffffff' }]}>
            <Text style={{ color: '#fff', fontSize: 24, fontWeight: '900' }}>{progress.done}<Text style={{ fontSize: 13, fontWeight: '700', color: '#ccfbf1' }}>/{progress.total}</Text></Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>Books completed</Text>
            <Text style={{ color: '#ccfbf1', fontSize: 13, fontWeight: '600' }}>{pct}% of your list</Text>
            {ongoingBook && (
              <Text style={{ marginTop: 8, fontSize: 13, color: '#f0fdfa', fontWeight: '500' }}>
                Now reading: <Text style={{ fontWeight: '700', color: '#fff' }}>{lang === 'hi' && ongoingBook.title_hi ? ongoingBook.title_hi : ongoingBook.title}</Text>
              </Text>
            )}
          </View>
        </View>
      </LinearGradient>

      {/* Levels */}
      {levels.map((lv) => {
        const done = lv.books.filter((b) => statusOf(b.id) === 'completed').length;
        const counted = lv.books.filter((b) => statusOf(b.id) !== 'skipped').length;
        const open = isOpen(lv);
        const shown = lv.books.filter((b) => statusOf(b.id) !== 'skipped');
        return (
          <View key={lv.id} style={cardStyle}>
            <Pressable onPress={() => setOpenLevels((o) => ({ ...o, [lv.id]: !open }))} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#1e293b' }}>{lang === 'hi' && lv.name_hi ? lv.name_hi : lv.name}</Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#9ca3af' }}>{done} of {counted} completed</Text>
              </View>
              <Icon name={open ? 'expand_less' : 'expand_more'} size={24} color="#9ca3af" />
            </Pressable>
            {open && (
              <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
                {shown.map((b, i) => (
                  <BookRow key={b.id} book={b} status={statusOf(b.id)} lang={lang} onCycle={cycleStatus} onSkip={toggleSkip} last={i === shown.length - 1} />
                ))}
              </View>
            )}
          </View>
        );
      })}

      {/* My other books */}
      <View style={{ ...cardStyle, paddingHorizontal: 20, paddingVertical: 16 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#1e293b', marginBottom: 4 }}>My other books</Text>
        <Text style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af', marginBottom: 4 }}>Books you are reading that are not in the list. Your counsellor can see them.</Text>
        <View>
          {myBooks.map((b, i) => (
            <BookRow key={b.id} own book={b} status={statusOf(b.id)} lang={lang} onCycle={cycleStatus} onSkip={toggleSkip} onRemove={removeMyBook} last={i === myBooks.length - 1} />
          ))}
        </View>
        <Pressable onPress={() => setSheet(true)} style={({ pressed }) => ({ marginTop: 12, paddingVertical: 12, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#bfdbfe', alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ color: '#2563eb', fontWeight: '800', fontSize: 14 }}>+ Add a book I am reading</Text>
        </Pressable>
      </View>

      {/* Skipped */}
      {skipped.length > 0 && (
        <View>
          <Pressable onPress={() => setShowSkipped((s) => !s)} style={{ paddingHorizontal: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#9ca3af' }}>{showSkipped ? 'Hide' : 'Show'} skipped books ({skipped.length})</Text>
          </Pressable>
          {showSkipped && (
            <View style={{ ...cardStyle, marginTop: 8, paddingHorizontal: 20 }}>
              {skipped.map((b, i) => <BookRow key={b.id} book={b} status="skipped" lang={lang} onCycle={cycleStatus} onSkip={toggleSkip} last={i === skipped.length - 1} />)}
            </View>
          )}
        </View>
      )}

      <BottomSheet open={sheet} title="Add a book I am reading" onClose={() => setSheet(false)}>
        <Field label="Book name">
          <Input value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="e.g. Teachings of Lord Caitanya" autoCapitalize="sentences" />
        </Field>
        <Field label="Author">
          <Input value={form.author} onChangeText={(v) => setForm({ ...form, author: v })} autoCapitalize="words" />
        </Field>
        <Field label="Status">
          <Select value={form.status} options={STATUS_OPTIONS} onChange={(v) => setForm({ ...form, status: v })} />
        </Field>
        {!!error && <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444', marginBottom: 12 }}>{error}</Text>}
        <Pressable onPress={submit} style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 16, backgroundColor: '#1e293b', alignItems: 'center', opacity: pressed ? 0.9 : 1 })}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Add book</Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
};

export default ReadingTab;

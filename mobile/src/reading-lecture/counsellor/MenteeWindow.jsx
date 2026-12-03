import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { FullWindow } from '../components/ui';
import Ring from '../components/Ring';
import LinkLine from '../components/LinkLine';
import Icon from '../../components/Icon';
import { KINDS, KIND_ORDER } from '../kinds';
import { groupByDate } from '../dates';
import { openLink, safeLink } from '../links';

const BOOK_DOT = { completed: '#10b981', ongoing: '#3b82f6', skipped: '#d1d5db', not_started: '#e5e7eb' };
const BOOK_TEXT = { completed: 'Completed', ongoing: 'Ongoing', skipped: 'Skipped', not_started: 'Not started' };

const boxStyle = {
  backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#f3f4f6',
  shadowColor: '#0f172a', shadowOpacity: 0.04, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 2,
};
const groupLabel = { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, color: '#9ca3af', marginBottom: 4 };

const Section = ({ title, hint, open, onToggle, children }) => (
  <View style={[boxStyle, { marginBottom: 16, overflow: 'hidden' }]}>
    <Pressable onPress={onToggle} accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 16 }}>
      <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: '#1e293b' }}>{title}</Text>
      <Text style={{ fontSize: 12, fontWeight: '700', color: '#9ca3af' }}>{hint}</Text>
      <Icon name={open ? 'expand_less' : 'chevron_right'} size={22} color="#9ca3af" />
    </Pressable>
    {open ? <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>{children}</View> : null}
  </View>
);

const BookRow = ({ status, title, right, muted }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: BOOK_DOT[status] }} />
    <Text style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: '600', lineHeight: 18, color: muted ? '#9ca3af' : '#1e293b' }}>{title}</Text>
    <Text style={{ fontSize: 11, fontWeight: '700', color: '#9ca3af' }}>{right}</Text>
  </View>
);

/**
 * One mentee in a single window: two circles on top (books completed, lectures heard in the last 7 days),
 * then collapsible "Reading Books" and "Lectures" (date-wise, coloured by Srila Prabhupada / Guru / Others).
 * `report` is the result of mapMenteeReport.
 */
const MenteeWindow = ({ report, onClose }) => {
  const [open, setOpen] = useState({ books: false, lectures: false });
  const { mentee, books, lectures } = report;
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const days = groupByDate(lectures.items);
  const recent = lectures.items.filter((l) => l.heardOn >= lectures.since);
  const recentKinds = { prabhupada: 0, guru: 0, others: 0 };
  recent.forEach((l) => { recentKinds[l.kind] += 1; });
  const where = [mentee.group, mentee.sub].filter(Boolean).join(' / ') || 'Ungrouped';

  return (
    <FullWindow title={mentee.name} subtitle={where} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
        <View style={[boxStyle, { flex: 1, padding: 16, alignItems: 'center', gap: 8 }]}>
          <Ring size={88} stroke={9} max={books.total} segments={[{ value: books.completed, color: '#10b981' }]}>
            <Text style={{ fontSize: 20, fontWeight: '900', color: '#1e293b' }}>{books.completed}<Text style={{ fontSize: 12, color: '#9ca3af' }}>/{books.total}</Text></Text>
          </Ring>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1e293b' }}>Books completed</Text>
          <Text style={{ fontSize: 10, fontWeight: '700', color: '#9ca3af' }}>{books.listKind === 'recommended' ? "Counsellor's list" : 'Default list'}</Text>
        </View>
        <View style={[boxStyle, { flex: 1, padding: 16, alignItems: 'center', gap: 8 }]}>
          <Ring size={88} stroke={9} max={Math.max(lectures.last7, 1)} segments={KIND_ORDER.map((k) => ({ value: recentKinds[k], color: KINDS[k].hex }))}>
            <Text style={{ fontSize: 22, fontWeight: '900', color: '#1e293b' }}>{lectures.last7}</Text>
          </Ring>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1e293b', textAlign: 'center' }}>Lectures, last 7 days</Text>
          <Text style={{ fontSize: 10, fontWeight: '700', color: '#9ca3af' }}>{lectures.total} heard in all</Text>
          <Text style={{ fontSize: 10, fontWeight: '600', color: '#9ca3af', textAlign: 'center' }}>{lectures.recommendedHeard} of {lectures.recommendedTotal} recommended</Text>
        </View>
      </View>

      <Section title="Reading Books" hint={`${books.completed} done · ${books.ongoing} ongoing`} open={open.books} onToggle={() => toggle('books')}>
        {books.levels.length === 0 ? <Text style={{ fontSize: 13, color: '#9ca3af' }}>No reading list.</Text> : null}
        {books.levels.map((lv) => {
          const done = lv.books.filter((b) => b.status === 'completed').length;
          return (
            <View key={String(lv.id)} style={{ marginBottom: 12 }}>
              <Text style={groupLabel}>{lv.name} · {done}/{lv.books.length}</Text>
              {lv.books.map((b) => (
                <BookRow
                  key={String(b.id)} status={b.status} title={b.title} muted={b.status === 'not_started' || b.status === 'skipped'}
                  right={b.status === 'ongoing' && b.days !== null && b.days !== undefined ? `${b.days} days` : BOOK_TEXT[b.status]}
                />
              ))}
            </View>
          );
        })}
        {books.own.length > 0 ? (
          <View style={{ marginBottom: 4 }}>
            <Text style={groupLabel}>Own books</Text>
            {books.own.map((b) => <BookRow key={String(b.id)} status={b.status} title={b.title} right={BOOK_TEXT[b.status]} />)}
          </View>
        ) : null}
      </Section>

      <Section title="Lectures" hint={open.lectures ? `${lectures.total} heard · ${lectures.recommendedHeard}/${lectures.recommendedTotal} recommended` : `${lectures.total} heard`} open={open.lectures} onToggle={() => toggle('lectures')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          {KIND_ORDER.map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: KINDS[k].border, backgroundColor: KINDS[k].bg, paddingHorizontal: 10, paddingVertical: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: KINDS[k].hex }} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: KINDS[k].fg }}>{KINDS[k].label} {lectures.byKind[k]}</Text>
            </View>
          ))}
        </View>
        {days.length === 0 ? <Text style={{ fontSize: 13, color: '#9ca3af' }}>No lectures heard yet.</Text> : null}
        {days.map((d) => (
          <View key={d.date} style={{ marginTop: 12 }}>
            <Text style={groupLabel}>{d.label}</Text>
            {d.rows.map((l) => {
              const k = KINDS[l.kind];
              return (
                <View key={String(l.id)} style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 6, backgroundColor: k.bg }}>
                  <View style={{ width: 4, borderRadius: 2, backgroundColor: k.hex }} />
                  <Pressable disabled={!safeLink(l.link)} onPress={() => openLink(l.link)} style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b', lineHeight: 18 }}>{l.title}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '500', color: '#6b7280' }}>{l.speaker}</Text>
                    <LinkLine link={l.link} />
                    {l.recommended ? <Text style={{ fontSize: 9, fontWeight: '600', color: '#6b7280' }}>From the recommended list</Text> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </Section>
    </FullWindow>
  );
};

export default MenteeWindow;

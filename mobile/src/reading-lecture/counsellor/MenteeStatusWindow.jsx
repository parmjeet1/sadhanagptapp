import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { FullWindow, StatusChip, STATUS_LABEL, cardStyle } from '../components/ui';
import Icon from '../../components/Icon';

const doneCount = (m) => Object.values(m.status).filter((s) => s === 'completed').length + m.own.filter((o) => o.status === 'completed').length;
const nowReading = (m, books) => { const id = Object.keys(m.status).find((k) => m.status[k] === 'ongoing'); return books.find((b) => String(b.id) === id); };
const staleDays = (m) => Math.max(0, ...Object.values(m.ongoingDays));

const CHIPS = [['all', 'All'], ['ongoing', 'Reading now'], ['stale', 'Ongoing 30+ days'], ['none', 'Not started']];

/**
 * Counsellor: books completed and status for each mentee (or for each book). (Older window; the tabs now use MenteeWindow.)
 * mentees = [{ id, name, status: { bookId: status }, ongoingDays: { bookId: days }, own: [{ title, status }] }], books = [{ id, title }]
 */
const MenteeStatusWindow = ({ mentees, books: allBooks, scopeName, onClose }) => {
  const [view, setView] = useState('mentee');
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
  const shown = mentees.filter((m) => {
    if (filter === 'ongoing') return !!nowReading(m, allBooks);
    if (filter === 'none') return doneCount(m) === 0 && !nowReading(m, allBooks);
    if (filter === 'stale') return staleDays(m) >= 30;
    return true;
  });

  return (
    <FullWindow title="Mentees' reading" subtitle={`${scopeName} · ${mentees.length} mentees`} onClose={onClose}>
      <View style={{ flexDirection: 'row', backgroundColor: 'rgba(226,232,240,0.7)', padding: 4, borderRadius: 16, marginBottom: 16 }}>
        {[['mentee', 'By mentee'], ['book', 'By book']].map(([k, l]) => (
          <Pressable key={k} onPress={() => setView(k)} style={{ flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center', backgroundColor: view === k ? '#fff' : 'transparent' }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: view === k ? '#2563eb' : '#6b7280' }}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {view === 'mentee' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
            {CHIPS.map(([k, l]) => (
              <Pressable key={k} onPress={() => setFilter(k)} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: filter === k ? '#1e293b' : '#f3f4f6', backgroundColor: filter === k ? '#1e293b' : '#fff' }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: filter === k ? '#fff' : '#6b7280' }}>{l}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {shown.length === 0 ? <Text style={{ textAlign: 'center', color: '#9ca3af', paddingVertical: 40, fontSize: 14 }}>No mentees match.</Text> : null}
          <View style={{ gap: 12 }}>
            {shown.map((m) => {
              const nr = nowReading(m, allBooks);
              const isOpen = open === m.id;
              return (
                <View key={String(m.id)} style={[cardStyle, { borderRadius: 22 }]}>
                  <Pressable onPress={() => setOpen(isOpen ? null : m.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#818cf8', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#fff', fontWeight: '700' }}>{m.name.trim().charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: '#1e293b' }}>{m.name}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af' }}>{doneCount(m)} completed{nr ? ` · reading ${nr.title}` : ''}</Text>
                    </View>
                    {staleDays(m) >= 30 ? (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: '#fffbeb' }}>
                        <Text style={{ fontSize: 10, fontWeight: '900', color: '#b45309' }}>{staleDays(m)}d</Text>
                      </View>
                    ) : null}
                    <Icon name={isOpen ? 'expand_less' : 'expand_more'} size={22} color="#9ca3af" />
                  </Pressable>
                  {isOpen ? (
                    <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
                      {allBooks.map((b) => (
                        <View key={String(b.id)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f9fafb' }}>
                          <Text numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: '600', color: '#1e293b' }}>{b.title}</Text>
                          <StatusChip status={m.status[b.id] || 'not_started'} onClick={() => {}} disabled />
                        </View>
                      ))}
                      {m.own.map((o, i) => (
                        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f9fafb' }}>
                          <Text numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: '600', color: '#1e293b' }}>{o.title} <Text style={{ fontSize: 10, color: '#6366f1', fontWeight: '900' }}>THEIR OWN</Text></Text>
                          <StatusChip status={o.status} onClick={() => {}} disabled />
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </>
      ) : (
        <View style={{ gap: 12 }}>
          {allBooks.map((b) => {
            const count = (st) => mentees.filter((m) => (m.status[b.id] || 'not_started') === st).length;
            return (
              <View key={String(b.id)} style={[cardStyle, { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14 }]}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 8 }}>{b.title}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {['completed', 'ongoing', 'not_started', 'skipped'].map((st) => (
                    <View key={st} style={{ flex: 1, borderRadius: 12, backgroundColor: '#f9fafb', paddingVertical: 8, alignItems: 'center' }}>
                      <Text style={{ fontSize: 18, fontWeight: '900', color: '#1e293b' }}>{count(st)}</Text>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#9ca3af' }}>{STATUS_LABEL[st].en}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </FullWindow>
  );
};

export default MenteeStatusWindow;

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import ScopePicker from './ScopePicker';
import MenteeWindow from './MenteeWindow';
import { Btn } from './parts';
import { cardStyle } from '../components/ui';
import Icon from '../../components/Icon';

// Dot colour from the lectures heard in the last 7 days: 3 or more green, 1-2 amber, none red
const dotOf = (n) => (n >= 3
  ? { key: 'green', color: '#10b981', label: 'Heard 3 or more last week' }
  : n >= 1 ? { key: 'amber', color: '#f59e0b', label: 'Heard 1 or 2 last week' }
    : { key: 'red', color: '#ef4444', label: 'Heard none last week' });
const DOTS = [['green', '#10b981', '3 or more'], ['amber', '#f59e0b', '1 or 2'], ['red', '#ef4444', 'None']];

const Dot = ({ color, size = 10, label }) => (
  <View accessibilityLabel={label} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
);

/**
 * Counsellor: the Mentees Report. Group / sub-group selectors on top, then the mentees arranged
 * group -> sub-group (Ungrouped last), most heard in the last 7 days first. Tap a mentee for his window.
 * `tools` has groups, loadMenteesReportList(scope) and loadMenteeReport(userId).
 */
const MenteesReportTab = ({ tools }) => {
  const [scope, setScope] = useState({ groupId: 'all', subId: 'all' });
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [report, setReport] = useState(null);
  const [opening, setOpening] = useState('');
  const [note, setNote] = useState('');
  const [dot, setDot] = useState(null); // null = all, or 'green' | 'amber' | 'red' (tapped in the key)
  const [openGroups, setOpenGroups] = useState({}); // group id -> true when that group is expanded
  const load = tools.loadMenteesReportList;

  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    const r = await load(scope);
    setState(r.ok ? { loading: false, error: '', data: r } : { loading: false, error: r.message, data: null });
  }, [load, scope]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run(); }, [scope.groupId, scope.subId]);

  const openMentee = async (id) => {
    if (opening) return;
    setOpening(id);
    setNote('');
    const r = await tools.loadMenteeReport(id);
    setOpening('');
    if (!r.ok) { setNote(r.message); return; }
    setReport(r);
  };

  const { loading, error, data } = state;
  const all = data ? data.groups.flatMap((g) => g.subgroups.flatMap((sg) => sg.mentees.map((m) => ({ ...m, group: g.name, sub: sg.name })))) : [];
  const picked = dot ? all.filter((m) => dotOf(m.last7).key === dot).sort((a, b) => String(a.name).localeCompare(String(b.name))) : [];

  const row = (m, where, first) => {
    const d = dotOf(m.last7);
    return (
      <Pressable
        key={String(m.id)} onPress={() => openMentee(m.id)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: '#f9fafb', backgroundColor: pressed ? '#f9fafb' : 'transparent' })}
      >
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#eef2ff', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#4f46e5', fontWeight: '900' }}>{String(m.name).trim().charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: '#1e293b' }}>{m.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Dot color={d.color} label={d.label} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#6b7280' }}>Last week heard: {m.last7} · Total: {m.total}</Text>
          </View>
          {where ? <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '600', color: '#6366f1' }}>{where}</Text> : null}
          <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af' }}>Reading: {m.reading.length ? m.reading.join(', ') : 'none now'}</Text>
        </View>
        {opening === m.id ? <ActivityIndicator size="small" color="#9ca3af" /> : <Icon name="chevron_right" size={22} color="#d1d5db" />}
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={[cardStyle, { padding: 20 }]}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#1e293b' }}>Mentees Report</Text>
        <Text style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af', marginBottom: 12 }}>Who heard lectures last week, and what each one is reading.</Text>
        <ScopePicker scope={scope} onChange={setScope} groups={tools.groups} />
        {data ? <Text style={{ fontSize: 12, fontWeight: '700', color: '#6b7280', marginTop: 12 }}>{data.count} mentees · {data.last7Total} lectures heard in the last 7 days</Text> : null}
        {data ? (
          <View accessibilityLabel="Show mentees by last week's lectures" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {DOTS.map(([k, color, label]) => {
              const n = all.filter((m) => dotOf(m.last7).key === k).length;
              const on = dot === k;
              return (
                <Pressable
                  key={k} accessibilityState={{ selected: on }} onPress={() => setDot(on ? null : k)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: on ? '#1e293b' : '#fff', borderColor: on ? '#1e293b' : '#e5e7eb' }}
                >
                  <Dot color={color} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: on ? '#fff' : '#4b5563' }}>{label} · {n}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {data && dot ? <Text style={{ fontSize: 11, fontWeight: '600', color: '#9ca3af', marginTop: 8 }}>Showing only this colour, A to Z. Tap it again to see everyone by group.</Text> : null}
      </View>

      {note ? <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444', paddingHorizontal: 4 }}>{note}</Text> : null}
      {loading ? <Text style={{ textAlign: 'center', color: '#9ca3af', fontWeight: '600', paddingVertical: 32 }}>Loading...</Text> : null}
      {error ? (
        <View style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444' }}>{error}</Text>
          <Btn label="Try again" onPress={run} small />
        </View>
      ) : null}
      {data && !loading && data.groups.length === 0 ? <Text style={{ textAlign: 'center', color: '#9ca3af', paddingVertical: 32, fontSize: 14 }}>No mentees here.</Text> : null}
      {data && !loading && dot ? (
        <View style={[cardStyle, { paddingHorizontal: 20, paddingVertical: 16 }]}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: '#1e293b' }}>{DOTS.find((d) => d[0] === dot)[2]} <Text style={{ fontSize: 12, fontWeight: '700', color: '#9ca3af' }}>· {picked.length}</Text></Text>
          {picked.length === 0 ? <Text style={{ fontSize: 13, color: '#9ca3af', paddingVertical: 12 }}>Nobody in this colour.</Text> : null}
          <View>{picked.map((m, i) => row(m, [m.group, m.sub].join(' / '), i === 0))}</View>
        </View>
      ) : null}
      {data && !loading && !dot ? data.groups.map((g) => {
        // Each group (centre) is collapsed by default; when only one group is shown it starts open.
        const key = String(g.id);
        const isOpen = openGroups[key] ?? data.groups.length === 1;
        return (
          <View key={key} style={[cardStyle, { paddingHorizontal: 20, paddingVertical: 16 }]}>
            <Pressable
              onPress={() => setOpenGroups((prev) => ({ ...prev, [key]: !isOpen }))}
              accessibilityState={{ expanded: isOpen }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: '#1e293b' }}>{g.name} <Text style={{ fontSize: 12, fontWeight: '700', color: '#9ca3af' }}>· {g.count}</Text></Text>
              <Icon name="expand_more" size={22} color="#9ca3af" style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }} />
            </Pressable>
            {isOpen ? g.subgroups.map((s) => (
              <View key={String(s.id)} style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, color: '#9ca3af' }}>{s.name}</Text>
                <View>{s.mentees.map((m, i) => row(m, null, i === 0))}</View>
              </View>
            )) : null}
          </View>
        );
      }) : null}
      {report ? <MenteeWindow report={report} onClose={() => setReport(null)} /> : null}
    </View>
  );
};

export default MenteesReportTab;

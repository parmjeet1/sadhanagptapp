import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { FullWindow, cardStyle } from '../components/ui';
import Icon from '../../components/Icon';

/** Counsellor: lectures each mentee says they heard. mentees = [{ id, name, lectures: [{ title, speaker, heardOn }] }] */
const MenteeLecturesWindow = ({ mentees, scopeName, onClose }) => {
  const [open, setOpen] = useState(null);
  return (
    <FullWindow title="Mentees' lectures" subtitle={`${scopeName} · ${mentees.length} mentees`} onClose={onClose}>
      <View style={{ gap: 12 }}>
        {mentees.map((m) => {
          const isOpen = open === m.id;
          return (
            <View key={String(m.id)} style={[cardStyle, { borderRadius: 22 }]}>
              <Pressable onPress={() => setOpen(isOpen ? null : m.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: '#1e293b' }}>{m.name}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af' }}>{m.lectures.length} lectures heard{m.lectures[0] ? ` · last ${m.lectures[0].heardOn}` : ''}</Text>
                </View>
                <Icon name={isOpen ? 'expand_less' : 'expand_more'} size={22} color="#9ca3af" />
              </Pressable>
              {isOpen ? (
                <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
                  {m.lectures.length === 0 ? <Text style={{ fontSize: 13, color: '#9ca3af', paddingVertical: 8 }}>Nothing added yet.</Text> : null}
                  {m.lectures.map((l, i) => (
                    <View key={i} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#f9fafb' }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#1e293b', lineHeight: 19 }}>{l.title}</Text>
                      <Text style={{ fontSize: 12, color: '#9ca3af' }}>{l.speaker} · {l.heardOn}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </FullWindow>
  );
};

export default MenteeLecturesWindow;

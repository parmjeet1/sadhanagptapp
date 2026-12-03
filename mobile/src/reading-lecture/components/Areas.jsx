import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import ReadingTab from './ReadingTab';
import LecturesTab from './LecturesTab';
import MenteesReportTab from '../counsellor/MenteesReportTab';
import CounsellorListsBox from '../counsellor/CounsellorListsBox';
import { Toast } from './ui';

const LangButton = ({ lang, setLang }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 }}>
    <Pressable onPress={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))} style={({ pressed }) => ({ paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 1, opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>{lang === 'en' ? 'हिं' : 'EN'}</Text>
    </Pressable>
  </View>
);

const Loading = ({ store }) => (store.loading ? (
  <Text style={{ textAlign: 'center', color: '#9ca3af', fontWeight: '600', paddingVertical: 64 }}>Loading...</Text>
) : (
  <View style={{ alignItems: 'center', paddingVertical: 64 }}>
    <Text style={{ fontSize: 14, fontWeight: '600', color: '#ef4444', marginBottom: 16, textAlign: 'center' }}>{store.loadError}</Text>
    <Pressable onPress={store.reload} style={({ pressed }) => ({ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 16, backgroundColor: '#1e293b', opacity: pressed ? 0.9 : 1 })}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Try again</Text>
    </Pressable>
  </View>
));

/** Student: section = 'reading' | 'hearing' (his own books / lectures). */
export const StudentArea = ({ store, section }) => {
  const [lang, setLang] = useState('en');
  const wait = store.loading || store.loadError;
  return (
    <View>
      {!wait && section === 'reading' && <LangButton lang={lang} setLang={setLang} />}
      {wait ? <Loading store={store} /> : section === 'reading' ? <ReadingTab store={store} lang={lang} /> : <LecturesTab store={store} lang={lang} />}
      <Toast toast={store.toast} onUndo={() => store.toast?.undo?.()} />
    </View>
  );
};

/** Counsellor: section = 'reading' | 'hearing' | 'mentees'. His own reading / hearing, list editing, and the Mentees Report. */
export const CounsellorArea = ({ store, tools, section }) => {
  const [lang, setLang] = useState('en');
  const [note, setNote] = useState(null);
  const flash = (message) => { setNote({ message }); setTimeout(() => setNote(null), 4000); };
  const wait = store.loading || store.loadError;

  return (
    <View style={{ gap: 24 }}>
      {section === 'mentees' ? <MenteesReportTab tools={tools} /> : (
        <>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '900', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 12, paddingHorizontal: 4 }}>My own {section === 'reading' ? 'reading' : 'hearing'}</Text>
            {wait ? <Loading store={store} /> : (
              <>
                {section === 'reading' && <LangButton lang={lang} setLang={setLang} />}
                {section === 'reading' ? <ReadingTab store={store} lang={lang} /> : <LecturesTab store={store} lang={lang} />}
              </>
            )}
          </View>
          {/* who sees which list (default / custom) and the buttons to change it: below the collapsed lists */}
          <CounsellorListsBox kind={section === 'reading' ? 'reading' : 'lecture'} tools={tools} flash={flash} />
        </>
      )}
      <Toast toast={note || store.toast} onUndo={() => store.toast?.undo?.()} />
    </View>
  );
};

/** Tab bar: tabs = [[key, label]]. The tabs wrap onto a second line so all of them show on a phone. */
export const TabBar = ({ tabs, value, onChange }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="tablist">
    {tabs.map(([k, l]) => {
      const on = value === k;
      return (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(k)}
          style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, backgroundColor: on ? '#1e293b' : '#fff', borderColor: on ? '#1e293b' : '#f3f4f6' }}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: on ? '#fff' : '#6b7280' }}>{l}</Text>
        </Pressable>
      );
    })}
  </View>
);

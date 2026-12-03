import React, { useState } from 'react';
import { View, Text } from 'react-native';
import ScopePicker from './ScopePicker';
import CustomiseOrderWindow from './CustomiseOrderWindow';
import LectureListEditor from './LectureListEditor';
import { Btn } from './parts';
import { cardStyle } from '../components/ui';

/**
 * Counsellor: choose who a list is for (all / group / sub-group) and change it.
 * kind = 'reading' (Change order) or 'lecture' (Edit lecture list). `flash(message)` shows a note.
 */
const CounsellorListsBox = ({ kind, tools, flash }) => {
  const [scope, setScope] = useState({ groupId: 'all', subId: 'all' });
  const [win, setWin] = useState(null);
  const [winData, setWinData] = useState(null);
  const [opening, setOpening] = useState(false);
  const info = tools.scopeInfo(scope);
  const isCustom = kind === 'reading' ? info.custom.reading : info.custom.lecture;

  const open = async () => {
    if (opening) return;
    setOpening(true);
    const r = await (kind === 'reading' ? tools.openReadingEditor(scope) : tools.openLectureEditor(scope));
    setOpening(false);
    if (!r.ok) { flash(r.message); return; }
    setWinData(r);
    setWin(kind);
  };
  const finish = async (promise, successMessage) => {
    const r = await promise;
    if (!r.ok) { flash(r.message); return; }
    flash(successMessage);
    setWin(null);
  };

  return (
    <View style={[cardStyle, { borderColor: '#dbeafe', padding: 20 }]}>
      <Text style={{ fontSize: 16, fontWeight: '800', color: '#1e293b' }}>{kind === 'reading' ? 'Reading order for mentees' : 'Lectures for mentees'}</Text>
      <Text style={{ fontSize: 12, fontWeight: '500', color: '#9ca3af', marginBottom: 12 }}>Choose who this is for, then change the list.</Text>
      {tools.loading ? (
        <Text style={{ fontSize: 13, fontWeight: '600', color: '#9ca3af', paddingVertical: 16 }}>Loading your groups...</Text>
      ) : tools.loadError ? (
        <View style={{ paddingVertical: 8, gap: 12, alignItems: 'flex-start' }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: '#ef4444' }}>{tools.loadError}</Text>
          <Btn label="Try again" onPress={tools.reload} small />
        </View>
      ) : (
        <>
          <ScopePicker scope={scope} onChange={setScope} groups={tools.groups} />
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#6b7280' }}>{info.name} · {info.count} mentees</Text>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: isCustom ? '#eef2ff' : '#f3f4f6' }}>
              <Text style={{ fontSize: 10, fontWeight: '900', color: isCustom ? '#4f46e5' : '#6b7280' }}>{isCustom ? 'CUSTOM LIST' : 'DEFAULT LIST'}</Text>
            </View>
          </View>
          <Btn label={kind === 'reading' ? 'Change order' : 'Edit lecture list'} onPress={open} disabled={opening} />
          {opening ? <Text style={{ fontSize: 12, fontWeight: '600', color: '#9ca3af', marginTop: 12 }}>Opening...</Text> : null}
        </>
      )}

      {win === 'reading' && (
        <CustomiseOrderWindow
          scopeName={info.name} isCustom={winData.isCustom} initialLevels={winData.levels} library={winData.library}
          onSave={(lv) => finish(tools.saveReading(scope, lv), `Saved for ${info.name}. Mentees will see the new order.`)}
          onReset={() => finish(tools.resetReading(scope), `${info.name} now uses the default list.`)}
          onClose={() => setWin(null)}
        />
      )}
      {win === 'lecture' && (
        <LectureListEditor
          scopeName={info.name} isCustom={winData.isCustom} initial={winData.list}
          onSave={(list) => finish(tools.saveLectures(scope, list), `Saved for ${info.name}. Mentees will see the new lectures.`)}
          onReset={() => finish(tools.resetLectures(scope), `${info.name} now uses the default list.`)}
          onClose={() => setWin(null)}
        />
      )}
    </View>
  );
};

export default CounsellorListsBox;

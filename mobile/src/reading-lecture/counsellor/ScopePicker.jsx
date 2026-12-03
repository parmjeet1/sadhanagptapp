import React from 'react';
import { View } from 'react-native';
import { Select } from '../components/ui';

/** Choose All groups / one group / one sub-group. groups = [{ id, name, subgroups: [{ id, name }] }] */
const ScopePicker = ({ scope, onChange, groups = [] }) => {
  const group = groups.find((g) => g.id === scope.groupId);
  const groupOptions = [{ value: 'all', label: 'All groups' }, ...groups.map((g) => ({ value: g.id, label: g.name }))];
  const subOptions = [{ value: 'all', label: 'All sub-groups' }, ...(group ? group.subgroups.map((s) => ({ value: s.id, label: s.name })) : [])];
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Select value={scope.groupId} options={groupOptions} onChange={(v) => onChange({ groupId: v, subId: 'all' })} />
      </View>
      <View style={{ flex: 1 }} pointerEvents={group ? 'auto' : 'none'}>
        <View style={{ opacity: group ? 1 : 0.45 }}>
          <Select value={scope.subId} options={subOptions} onChange={(v) => onChange({ ...scope, subId: v })} />
        </View>
      </View>
    </View>
  );
};

export default ScopePicker;

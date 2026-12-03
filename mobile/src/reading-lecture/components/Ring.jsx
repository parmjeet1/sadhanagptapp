import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

/**
 * A round progress ring with content in the middle.
 * segments: [{ value, color }] drawn one after the other; `max` is the full circle.
 */
const Ring = ({ segments, max, size = 96, stroke = 10, children, track = '#e5e7eb' }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const full = Math.max(max || 0, 1);
  const shown = segments.filter((x) => x.value > 0).map((x) => ({ ...x, len: Math.min(x.value / full, 1) * c }));
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((n, x) => n + x.len, 0));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {shown.map((x, i) => (
          <Circle
            key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={x.color} strokeWidth={stroke}
            strokeDasharray={`${x.len} ${c - x.len}`} strokeDashoffset={-starts[i]}
          />
        ))}
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
};

export default Ring;

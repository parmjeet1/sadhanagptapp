import React from 'react';
import { Text } from 'react-native';
import { safeLink, shortenLink, openLink } from '../links';

/** A small tappable link line under a lecture (nothing when the lecture has no link) */
const LinkLine = ({ link, style }) => {
  const l = safeLink(link);
  if (!l) return null;
  return (
    <Text
      numberOfLines={1}
      onPress={() => openLink(l)}
      style={[{ fontSize: 11, fontWeight: '600', color: '#3b82f6', textDecorationLine: 'underline' }, style]}
    >{`\u{1F517} ${shortenLink(l)}`}</Text>
  );
};

export default LinkLine;

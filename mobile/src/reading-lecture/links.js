// Lecture links: only real web links are opened or shown (never javascript: and the like)
import { Linking } from 'react-native';

export const safeLink = (link) => (/^https?:\/\/\S+$/i.test(String(link || '').trim()) ? String(link).trim() : '');

/** Opens a lecture link in the phone's browser when there is one */
export const openLink = (link) => { const l = safeLink(link); if (l) Linking.openURL(l).catch(() => {}); };

/** "https://www.example.com/a/" -> "example.com/a" */
export const shortenLink = (l) => l.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

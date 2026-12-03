// Ported from web src/utils/chatGptUtils.js. Pure builders are identical; delivery
// (window.open / clipboard / DOM boxes) is replaced by Linking + the native Share sheet.
import { Linking, Share } from "react-native";

const MAX_ENCODED_URL_QUERY = 7000;

// Share sheet doubles as "copy" (iOS/Android both offer Copy) and lets the user pick the ChatGPT app.
export const shareText = async (text) => {
  try {
    const r = await Share.share({ message: text });
    return r?.action !== Share.dismissedAction;
  } catch (e) {
    return false;
  }
};

const NUM_RE = /^-?\d+(\.\d+)?$/;
const TIME_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i;
const round1 = (n) => Math.round(n * 10) / 10;
const toMinutes = (v) => {
  const m = String(v).trim().match(TIME_RE);
  if (!m) return null;
  let h = parseInt(m[1], 10); const mi = parseInt(m[2], 10); const ap = (m[3] || '').toUpperCase();
  if (ap === 'PM' && h < 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return h * 60 + mi;
};
const fmtMinutes = (t) => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const daysBetween = (a, b) => {
  const d = (new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000;
  return Number.isFinite(d) ? Math.max(1, Math.round(d) + 1) : null;
};

/**
 * Text for many mentees, built from /export-bulk-student-reports rows. Nobody
 * is dropped — mentees with no logs are listed as such.
 *  - 'daily'   : one line per student per day ("Activity value(marks)").
 *  - 'summary' : one line per student per activity (average value, average
 *                marks, days logged) — about 5-10x smaller, used for long
 *                date ranges / big groups so the whole group fits in ChatGPT's
 *                context window.
 *  - 'auto' (default): summary when the range is over 7 days OR the daily
 *                text would be over ~12,000 characters, else daily.
 */
export const buildCompactStudentData = (rows = [], opts = {}) => {
  const { startDate, endDate, mode = 'auto' } = opts;
  const students = new Map();
  rows.forEach((row) => {
    const key = row.student_id ?? row.student_name ?? 'Student';
    if (!students.has(key)) {
      students.set(key, { name: row.student_name || 'Student', group: row.center_name || 'N/A', sub: row.label_name || 'Uncategorized', days: new Map(), acts: new Map() });
    }
    const st = students.get(key);
    const hasLog = row.activity_date && row.activity_date !== '-' && row.activity_name && row.activity_name !== 'No Logged Activity';
    if (!hasLog) return;
    if (!st.days.has(row.activity_date)) st.days.set(row.activity_date, []);
    st.days.get(row.activity_date).push(`${row.activity_name} ${row.activity_value ?? ''}(${row.activity_marks ?? 0})`);
    if (!st.acts.has(row.activity_name)) st.acts.set(row.activity_name, { vals: [], marks: [], dates: new Set() });
    const ac = st.acts.get(row.activity_name);
    ac.vals.push(row.activity_value); ac.marks.push(Number(row.activity_marks) || 0); ac.dates.add(row.activity_date);
  });

  const buildDaily = () => {
    const lines = ['Format: Date: Activity value(marks), ...'];
    let i = 0;
    students.forEach((st) => {
      i += 1;
      lines.push(`\nMentee #${i}: ${st.name} | Group: ${st.group} | Sub-Group: ${st.sub}`);
      if (st.days.size === 0) lines.push('  No activity logged in this period');
      else [...st.days.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).forEach(([d, acts]) => lines.push(`  ${d}: ${acts.join(', ')}`));
    });
    return lines.join('\n');
  };

  const buildSummary = () => {
    const total = startDate && endDate ? daysBetween(startDate, endDate) : null;
    const lines = [`SUMMARY MODE (period totals per mentee; values are averages over the days the activity was logged)${total ? ` — period length ${total} days` : ''}.`,
      'Format: Activity: avg value | avg marks | days logged'];
    let i = 0;
    students.forEach((st) => {
      i += 1;
      const activeDays = st.days.size;
      lines.push(`\nMentee #${i}: ${st.name} | Group: ${st.group} | Sub-Group: ${st.sub} | Days with any log: ${activeDays}${total ? '/' + total : ''}`);
      if (st.acts.size === 0) { lines.push('  No activity logged in this period'); return; }
      st.acts.forEach((ac, name) => {
        const nums = ac.vals.filter((v) => NUM_RE.test(String(v).trim())).map(Number);
        const times = ac.vals.map(toMinutes).filter((v) => v !== null);
        let avg;
        if (nums.length === ac.vals.length) avg = String(round1(nums.reduce((x, y) => x + y, 0) / nums.length));
        else if (times.length === ac.vals.length) avg = fmtMinutes(times.reduce((x, y) => x + y, 0) / times.length);
        else avg = [...new Set(ac.vals.map((v) => String(v)))].slice(0, 3).join('/');
        const am = round1(ac.marks.reduce((x, y) => x + y, 0) / ac.marks.length);
        lines.push(`  ${name}: ${avg} | ${am} | ${ac.dates.size}d`);
      });
    });
    return lines.join('\n');
  };

  const range = startDate && endDate ? daysBetween(startDate, endDate) : null;
  let text; let used;
  if (mode === 'summary' || (mode === 'auto' && range && range > 7)) { text = buildSummary(); used = 'summary'; }
  else {
    text = buildDaily(); used = 'daily';
    if (mode === 'auto' && text.length > 12000) { text = buildSummary(); used = 'summary'; }
  }
  return { text, studentCount: students.size, mode: used };
};

/**
 * Calculates start and end dates based on user preset or custom selection
 */
export const getDateRangeForPreset = (preset, customFrom = '', customTo = '') => {
  const today = new Date();
  const formatDate = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const endDate = formatDate(today);

  if (preset === 'TODAY') {
    return { startDate: endDate, endDate, apiFilter: 'today' };
  }

  if (preset === 'LAST_7_DAYS' || preset === '7DAYS') {
    const from = new Date(today);
    from.setDate(today.getDate() - 6);
    return { startDate: formatDate(from), endDate, apiFilter: '7days' };
  }

  if (preset === 'MONTHLY' || preset === '30DAYS') {
    const from = new Date(today);
    from.setDate(today.getDate() - 29);
    return { startDate: formatDate(from), endDate, apiFilter: '30days' };
  }

  if (preset === 'CUSTOM') {
    return { 
      startDate: customFrom || endDate, 
      endDate: customTo || endDate, 
      apiFilter: 'custom' 
    };
  }

  return { startDate: endDate, endDate, apiFilter: 'custom' };
};

/**
 * Builds standard structured Sadhana prompt for ChatGPT analysis
 */
export const SADHANA_INSTRUCTIONS = (startDate, endDate) => `Analyze the following Sadhna performance data. If there is ONE person, use INDIVIDUAL MODE; if MULTIPLE people, use MENTOR MODE. Do not repeat the raw data. For ${startDate} to ${endDate} 
   RULES
- Analyze any date range, including 1–2 days. For short periods describe observations, not long-term trends.
- Distinguish a short selected range from sparse reporting within a longer range.
- Missing/"No Logged Activity" = not reported, NOT Sadhna not performed.
- Marks are app scores, not spiritual advancement. Use actual activity values, consistency and reporting for conclusions.
- Flag suspicious values as data-quality issues rather than interpreting them.
- If evidence is inadequate, say "Insufficient data".
- Be concise, encouraging, practical and non-judgmental.
INDIVIDUAL MODE

## 🌱 My Sadhna Progress
| Area | Pattern | Status |
Use: 🟢 Going well | 🟡 Can improve | 🟠 Needs attention | ⚪ Insufficient data

## What is going well
2–3 brief strengths.

## Areas to work on
Only 2–3 important practice/reporting concerns.

## My next steps
2–4 specific, realistic actions.

## Data to check
ONLY if suspicious values exist.

MENTOR MODE

## 👥 Group Progress
| Mentee | Reporting | Overall Pattern | Strong Area | Main Concern | Priority |
Use: 🔴 High | 🟡 Medium | 🟢 Low | ⚪ Insufficient data
Priority = need for mentor follow-up, NOT spiritual standing.

## Group summary
3–5 key insights on reporting, strengths and recurring concerns.

## Concern areas
Briefly cover relevant reporting, practice and data-quality concerns.

## Scope for improvement
Give specific, realistic improvements.

## Mentor actions
State who needs follow-up first and why, what to discuss, who can be monitored, and what data needs verification.

Keep the whole analysis readable in 1–2 minutes. Do not add sections or reproduce the input.

`;

export const buildSadhanaPrompt = ({
  contextName = 'Mentee Sadhana Analysis',
  startDate,
  endDate,
  studentCount = null,
  dataText = ''
}) => {
  return `${SADHANA_INSTRUCTIONS(startDate, endDate)}SADHANA PERFORMANCE DATA (${startDate} to ${endDate}):
Context: ${contextName}${studentCount ? ` | Total Mentees: ${studentCount}` : ''}

${dataText || 'No specific activity logs recorded in this period.'}

`;
};

// ---------------------------------------------------------------------------
// Splitting for big groups. Tunable: rough guide is ~3.5 characters per token.
//  * SINGLE_PROMPT_MAX_CHARS: up to this size it is ONE message (as before).
//  * PART_DATA_CHARS: target data size per part when it has to be split.
// Parts never cut a mentee in half. Instructions are sent ONCE (part 1); later
// parts carry only a one-line label + data, and only the last part asks for the
// combined analysis.
// ---------------------------------------------------------------------------
export const SINGLE_PROMPT_MAX_CHARS = 18000;
export const PART_DATA_CHARS = 10000;

const splitDataBlocks = (dataText) => {
  const idx = dataText.search(/\n?Mentee #\d+:/);
  if (idx >= 0) {
    const header = dataText.slice(0, idx).trim();
    const blocks = dataText.slice(idx).split(/\n(?=\s*Mentee #\d+:)/).map((b) => b.trim()).filter(Boolean);
    return { header, blocks };
  }
  return { header: '', blocks: dataText.split(/\n{2,}/).filter(Boolean) };
};

export const buildSadhanaParts = ({ contextName, startDate, endDate, studentCount = null, dataText = '' }) => {
  const single = buildSadhanaPrompt({ contextName, startDate, endDate, studentCount, dataText });
  if (single.length <= SINGLE_PROMPT_MAX_CHARS) return [single];

  const { header, blocks } = splitDataBlocks(dataText);
  const groups = [];
  let cur = []; let len = 0;
  blocks.forEach((b) => {
    if (cur.length && len + b.length > PART_DATA_CHARS) { groups.push(cur); cur = []; len = 0; }
    cur.push(b); len += b.length + 2;
  });
  if (cur.length) groups.push(cur);
  const n = groups.length;
  if (n <= 1) return [single];

  return groups.map((g, i) => {
    const k = i + 1;
    const body = (i === 0 && header ? header + '\n\n' : '') + g.join('\n\n');
    const ack = k < n
      ? `\n\n[End of part ${k} of ${n}. Reply ONLY with "Received part ${k} of ${n}" — do not analyze yet.]`
      : `\n\n[This was the FINAL part (${n} of ${n}). Now analyze ALL ${n} parts together, as one combined analysis, following the instructions in part 1.]`;
    if (i === 0) {
      return `THIS ANALYSIS IS SENT IN ${n} PARTS (too much data for one message). Do NOT analyze until I send the final part (part ${n}). After each part reply only "Received part k of ${n}".\n\n`
        + `${SADHANA_INSTRUCTIONS(startDate, endDate)}SADHANA PERFORMANCE DATA (${startDate} to ${endDate}) — PART 1 of ${n}:\nContext: ${contextName}${studentCount ? ` | Total Mentees (all parts): ${studentCount}` : ''}\n\n${body}${ack}`;
    }
    return `PART ${k} of ${n} — continuation of the same Sadhana data (instructions were in part 1).\n\n${body}${ack}`;
  });
};

const openUrl = async (url) => {
  try { await Linking.openURL(url); return true; } catch (e) { return false; }
};

// Returns { mode: 'url' | 'share', length } for a single prompt.
export const openChatGPTWithPrompt = async (fullPrompt) => {
  const encodedFull = encodeURIComponent(fullPrompt);
  if (encodedFull.length <= MAX_ENCODED_URL_QUERY) {
    await openUrl(`https://chatgpt.com/?hints=search&q=${encodedFull}`);
    return { mode: "url", copied: false, length: fullPrompt.length };
  }
  // Too long for a link: hand the FULL text to the share sheet (copy / ChatGPT app).
  await shareText(fullPrompt);
  return { mode: "share", copied: false, length: fullPrompt.length };
};

// Multi-part: caller UI lists the parts and calls shareText(part) for each one.
// Part 1 is sent by link when it fits.
export const openChatGPTWithParts = async (parts) => {
  if (!parts || parts.length <= 1) return openChatGPTWithPrompt(parts && parts[0] ? parts[0] : "");
  const enc = encodeURIComponent(parts[0]);
  let sentByLink = false;
  if (enc.length <= MAX_ENCODED_URL_QUERY) {
    await openUrl(`https://chatgpt.com/?hints=search&q=${enc}`);
    sentByLink = true;
  } else {
    await shareText(parts[0]);
  }
  return { mode: "parts", parts, sentByLink, copied: false };
};

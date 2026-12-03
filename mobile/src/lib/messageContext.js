// Compact mobile counterpart of web utils/messageContext.js + sadhnaMessages.js.
// When several activities are saved from ONE chat message we show a single warm message.

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const MSGS = {
  strong: [
    "🌼 Wonderful! A goal reached — Hare Krishna.",
    "✨ Beautiful effort — that's a goal completed.",
    "🙏 Excellent sadhana, keep this lovely rhythm going.",
  ],
  normal: [
    "🌼 Recorded with gratitude. Every entry matters.",
    "✨ Thank you — that's now part of the Sadhna.",
    "🙏 Wonderful, steady practice is a quiet achievement.",
  ],
  weak: [
    "🌱 Noted. Every day is its own offering — keep going gently.",
    "🌼 Recorded. No concern, tomorrow is fresh.",
  ],
};

const levelFor = (a, value) => {
  const n = Number(value);
  switch (a.category) {
    case "chanting":
    case "hearing":
    case "reading":
      if (!(n > 0)) return "weak";
      return Number.isFinite(a.goal) && n >= a.goal ? "strong" : "normal";
    case "wakeup":
      return typeof value === "string" && value < "05:00" ? "strong" : "normal";
    case "mangal_aarti":
      return value === "attended" ? "strong" : value === "not_today" ? "weak" : "normal";
    default:
      return a.type === "boolean" && value === false ? "weak" : "normal";
  }
};

/** One combined encouraging message for everything just saved. */
export function pickCombinedMessage(updates, activitiesById) {
  const levels = [];
  for (const u of updates) {
    const a = activitiesById[u.activity_id];
    if (a) levels.push(levelFor(a, u.value));
  }
  if (levels.length === 0) return "🌼 Recorded successfully.";
  if (levels.includes("strong")) return pick(MSGS.strong);
  if (levels.includes("normal")) return pick(MSGS.normal);
  return pick(MSGS.weak);
}

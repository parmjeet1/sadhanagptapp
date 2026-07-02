import { GEMINI_API_KEY } from "../config";

// Try these in order; if one is overloaded/unavailable, fall back to the next.
const MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
];

const OVERLOAD = /high demand|overload|unavailable|try again later|resource has been exhausted|rate/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Resilient Gemini call: retries on 503/429/overload and falls back across models.
// `messages` = [{ role: 'user'|'ai'|'model'|'assistant', content: string }]
export async function callGemini(messages) {
  const contents = (messages || []).map((m) => ({
    role: m.role === "model" || m.role === "ai" || m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  let lastErr = "AI request failed";

  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents }),
        });

        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return text;
          lastErr = "Empty response from AI";
          break; // try next model
        }

        let msg = `HTTP ${res.status}`;
        try {
          const e = await res.json();
          msg = e?.error?.message || msg;
        } catch {
          /* ignore */
        }
        lastErr = msg;

        // Overloaded / rate-limited → back off and retry same model, then fall through.
        if (res.status === 503 || res.status === 429 || OVERLOAD.test(msg)) {
          await sleep(600 * (attempt + 1));
          continue;
        }
        // Other errors (bad request, model not found) → skip to next model.
        break;
      } catch (e) {
        lastErr = e?.message || "Network error";
        await sleep(500);
      }
    }
  }

  throw new Error(lastErr);
}

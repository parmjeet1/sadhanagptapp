import { AI_API_URL } from "../config";

// Mirrors web src/services/aiService.js: free Pollinations text API, no API key.
// GET {AI_API_URL}/prompt/{encoded prompt}?model=openai&seed=42 -> plain text.

const FALLBACK = "I'm sorry, I couldn't process the AI analysis at this moment. Please try again later.";

async function fetchPrompt(prompt) {
  const res = await fetch(`${AI_API_URL}/prompt/${encodeURIComponent(prompt)}?model=openai&seed=42`);
  if (!res.ok) throw new Error("AI Service request failed");
  return res.text();
}

// Same prompt/behaviour as web getAIAnalysis (returns a friendly fallback string on error).
export const getAIAnalysis = async (studentsData) => {
  try {
    const prompt = `
      You are an expert spiritual life coach and counsellor.
      Analyze the following spiritual daily activities for these students and provide a structured, high-impact analysis for the counsellor.

      CRITICAL: Use the following MARKDOWN structure for your response:
      ### 🌐 Group Overview
      (Summary of collective discipline)

      ### 📊 Performance Summary Table
      | Student | Wakeup | Chanting | Reading | Hearing | Sleep |
      | :--- | :--- | :--- | :--- | :--- | :--- |
      (Insert data for each student)

      ### 👤 Individual Highlights
      - **[Student Name]:** (Specific insight based on their data)

      ### 💡 Actionable Advice
      - (Bullet point 1)
      - (Bullet point 2)

      Students Data:
      ${JSON.stringify(studentsData, null, 2)}

      Keep it clean, professional, and spiritual. Max 250 words.
    `;
    return await fetchPrompt(prompt);
  } catch (error) {
    console.error("Error in AI Analysis:", error);
    return FALLBACK;
  }
};

// Chat helper kept under its old name so existing screens keep working.
// `messages` = [{ role: 'user'|'ai'|'model'|'assistant', content: string }]
// Flattens the conversation into one prompt for the Pollinations text endpoint. Throws on failure.
export async function callGemini(messages) {
  const transcript = (messages || [])
    .map((m) => {
      const isAI = m.role === "model" || m.role === "ai" || m.role === "assistant";
      return `${isAI ? "Assistant" : "User"}: ${m.content}`;
    })
    .join("\n");
  const prompt = `${transcript}\nAssistant:`;
  const text = await fetchPrompt(prompt);
  if (!text) throw new Error("Empty response from AI");
  return text;
}

export const callAI = callGemini;

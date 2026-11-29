import { config } from "../config.js";
import { addMemories, isLearningAllowed } from "./memory.js";

const EXTRACT_PROMPT = `You extract durable facts about the user "Teke" from a short chat exchange.
Return ONLY valid JSON: {"facts":["..."]}
Rules:
- Include only stable preferences, projects, names, deadlines, or standing instructions Teke explicitly shared.
- Skip greetings, small talk, one-off questions, and assistant capabilities.
- Each fact is one short sentence (max 120 chars).
- If nothing worth remembering, return {"facts":[]}`;

/**
 * Post-turn memory extraction when learning mode is on.
 */
export async function extractAndStoreMemories(
  userContent,
  assistantContent,
  { learningMode, sessionId } = {}
) {
  if (!isLearningAllowed(learningMode)) return [];

  const user = String(userContent ?? "").trim().slice(0, 2000);
  const assistant = String(assistantContent ?? "").trim().slice(0, 2000);
  if (!user) return [];

  const body = {
    model: config.ollamaModel,
    stream: false,
    messages: [
      { role: "system", content: EXTRACT_PROMPT },
      {
        role: "user",
        content: `User:\n${user}\n\nAssistant:\n${assistant}`,
      },
    ],
  };

  let res;
  try {
    res = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return [];
  }

  if (!res.ok) return [];

  const data = await res.json().catch(() => ({}));
  const raw = data?.message?.content ?? "";
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return [];

  let parsed;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    return [];
  }

  const facts = Array.isArray(parsed.facts)
    ? parsed.facts.map((f) => String(f).trim()).filter(Boolean)
    : [];

  if (!facts.length) return [];
  return addMemories(facts, { sourceSessionId: sessionId });
}
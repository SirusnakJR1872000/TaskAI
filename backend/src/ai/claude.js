/**
 * @param {string} prompt
 * @param {{ system?: string; maxTokens?: number }} [opts]
 * @returns {Promise<string|null>} assistant text, or null if not configured / error
 */
export async function callClaude(prompt, opts = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;

  const system =
    opts.system ??
    "You are a concise assistant for a productivity app. Follow instructions exactly. When asked for JSON, respond with only a valid JSON object, no markdown fences.";

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-20241022",
        max_tokens: opts.maxTokens ?? 900,
        system,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("Anthropic API error:", res.status, err);
      return null;
    }

    const data = await res.json();
    const text = data?.content?.[0]?.text;
    return typeof text === "string" ? text.trim() : null;
  } catch (e) {
    console.error("Anthropic fetch failed:", e);
    return null;
  }
}

/** @param {string} text */
export function extractJsonObject(text) {
  if (!text) return null;
  const t = text.trim();
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch {
    return null;
  }
}

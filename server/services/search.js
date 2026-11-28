/**
 * Simple web search for the assistant (DuckDuckGo instant answer API).
 */
export async function isOnline() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch("https://duckduckgo.com/?q=test", {
      method: "HEAD",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

export async function webSearch(query) {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Search failed: ${res.status}`);
  }

  const data = await res.json();
  const parts = [];

  if (data.AbstractText) {
    parts.push(data.AbstractText);
  }
  if (data.Answer) {
    parts.push(data.Answer);
  }
  if (data.RelatedTopics?.length) {
    const snippets = data.RelatedTopics.filter((t) => t.Text)
      .slice(0, 3)
      .map((t) => t.Text);
    parts.push(...snippets);
  }

  const summary = parts.join(" ").trim();
  return summary || "No results found for that query.";
}
import { config } from "../config.js";

const PRIVATE_IPV4 =
  /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.)/;

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function htmlToText(html) {
  let stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");

  stripped = stripped.replace(/<(?:br|hr)\s*\/?>/gi, "\n");
  stripped = stripped.replace(/<\/(p|section|div|h[1-6]|li|tr)>/gi, "\n");
  stripped = stripped.replace(/<[^>]+>/g, " ");
  stripped = decodeEntities(stripped);
  stripped = stripped.replace(/[ \t]+\n/g, "\n");
  stripped = stripped.replace(/\n{3,}/g, "\n\n");
  stripped = stripped.replace(/[ \t]{2,}/g, " ");
  return stripped.trim();
}

function extractTitle(html) {
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return m ? decodeEntities(m[1].trim()) : "";
}

function isLocalHost(hostname) {
  const h = hostname.toLowerCase();
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "[::1]" ||
    h === "::1" ||
    h.endsWith(".localhost")
  );
}

/**
 * SSRF-safe URL check for server-side fetches.
 */
export function assertFetchableUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http and https URLs are allowed");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with credentials are not allowed");
  }

  const host = parsed.hostname;

  if (isLocalHost(host)) {
    if (!config.allowLocalPageFetch) {
      throw new Error("Local URLs are disabled (set ALLOW_LOCAL_PAGE_FETCH=true)");
    }
    return parsed;
  }

  if (PRIVATE_IPV4.test(host)) {
    throw new Error("Private network URLs are not allowed");
  }

  if (host === "0.0.0.0" || host.endsWith(".local")) {
    throw new Error("This host is not allowed");
  }

  return parsed;
}

async function readBodyWithLimit(res, maxBytes) {
  const reader = res.body?.getReader();
  if (!reader) {
    const buf = await res.arrayBuffer();
    if (buf.byteLength > maxBytes) {
      throw new Error("Page is too large");
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(buf);
  }

  const chunks = [];
  let total = 0;
  const decoder = new TextDecoder("utf-8", { fatal: false });

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Page is too large");
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return decoder.decode(merged);
}

/**
 * Fetch a public (or local dev) HTML page and return readable text for the LLM.
 */
export async function fetchPageContent(rawUrl) {
  const parsed = assertFetchableUrl(rawUrl);
  const url = parsed.toString();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.pageFetchTimeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "JARVIS-PageReader/1.0",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const contentType = res.headers.get("content-type") || "";
    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml")
    ) {
      throw new Error("URL did not return HTML");
    }

    const html = await readBodyWithLimit(res, config.pageMaxBytes);
    const title = extractTitle(html);
    let text = htmlToText(html);

    const maxChars = config.pageMaxTextChars;
    if (text.length > maxChars) {
      text = `${text.slice(0, maxChars)}\n\n[Content truncated for length…]`;
    }

    return {
      url,
      title: title || "(no title)",
      text: text || "(No readable text found on this page.)",
    };
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Request timed out");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Format page content for chat history. */
export function formatPageBlock({ url, title, text }) {
  return `[Web page content]\nURL: ${url}\nTitle: ${title}\n\n${text}`;
}
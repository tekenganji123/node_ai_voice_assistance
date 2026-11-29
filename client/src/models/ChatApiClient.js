/**
 * Streams assistant tokens via Server-Sent Events from POST /api/chat.
 * Optional AbortSignal stops the stream without surfacing an error (manual stop).
 */
export function streamChat(
  sessionId,
  message,
  { onToken, onSession, onDone, onError, onStatus, onTool },
  options = {}
) {
  const {
    signal,
    channel = "text",
    images = [],
    pageUrls = [],
    learningMode = false,
  } = options;

  return new Promise((resolve, reject) => {
    fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        message,
        channel,
        images: images.length ? images : undefined,
        pageUrls: pageUrls.length ? pageUrls : undefined,
        learningMode: learningMode === true,
      }),
      signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          if (
            res.status === 500 ||
            res.status === 502 ||
            res.status === 503
          ) {
            const proxyDown =
              !body ||
              /ECONNREFUSED|proxy error|connect/i.test(body);
            if (proxyDown) {
              throw new Error(
                "Backend is not running on port 3001. Run npm run dev from the project root (or npm run server in another terminal)."
              );
            }
          }
          throw new Error(
            body?.trim()
              ? `Chat failed (${res.status}): ${body.trim().slice(0, 180)}`
              : `Chat HTTP ${res.status}`
          );
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const parseBlock = async (block) => {
          let event = "message";
          let dataLine = "";
          for (const line of block.split("\n")) {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            if (line.startsWith("data:")) dataLine = line.slice(5).trim();
          }
          if (!dataLine) return;
          try {
            const data = JSON.parse(dataLine);
            if (event === "session") onSession?.(data.sessionId);
            if (event === "token") {
              await Promise.resolve(onToken?.(data.token));
            }
            if (event === "done") onDone?.(data.text);
            if (event === "error") onError?.(data.message);
            if (event === "status") onStatus?.(data);
            if (event === "tool") onTool?.(data);
          } catch {
            /* skip bad JSON */
          }
        };

        try {
          while (true) {
            if (signal?.aborted) {
              await reader.cancel();
              break;
            }
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const parts = buffer.split("\n\n");
            buffer = parts.pop() ?? "";
            for (const part of parts) await parseBlock(part);
          }

          if (!signal?.aborted && buffer.trim()) await parseBlock(buffer);
          resolve();
        } catch (readErr) {
          if (signal?.aborted || readErr.name === "AbortError") {
            resolve();
            return;
          }
          throw readErr;
        }
      })
      .catch((err) => {
        if (signal?.aborted || err.name === "AbortError") {
          resolve();
          return;
        }
        onError?.(err.message);
        reject(err);
      });
  });
}
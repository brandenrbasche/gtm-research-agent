// Reads a streamed response body that holds one JSON object per line,
// and calls onLine for each object as soon as its line is complete.
// Used by the run page to read GET /api/runs/:runId/stream.

export async function readJsonLines<T>(
  body: ReadableStream<Uint8Array>,
  onLine: (value: T) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = ""; // text received so far that does not yet end in a newline

  while (true) {
    const { done, value } = await reader.read();
    if (done) return;

    // stream: true keeps a character split across two chunks intact.
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // the last piece may be half a line; keep it

    for (const line of lines) {
      if (line.trim()) onLine(JSON.parse(line) as T);
    }
  }
}

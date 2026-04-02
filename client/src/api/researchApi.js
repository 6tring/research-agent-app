const API_URL = import.meta.env.VITE_API_URL || '/api';

// Starts a research pipeline and returns a ReadableStream of SSE events.
// Uses fetch + ReadableStream instead of EventSource (which only supports GET).
async function startResearch(topic, onEvent) {
  const res = await fetch(`${API_URL}/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic }),
  });
  if (!res.ok && !res.headers.get('content-type')?.includes('text/event-stream')) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }
  // configure manual SSE parser that will catch data sent through the emit messaging pipeline
  const reader = res.body.getReader(); // built in browser Streams API listens for chunks
  const decoder = new TextDecoder(); // built in browser API converts bytes back to strings
  let buffer = '';
  while (true) { // instantiates infinite loop until `done` breaks it
    // SSE stream parsing loop - stream reading (get next chunk, check for end)
    const { done, value } = await reader.read();
    if (done) break;
    // buffering (accumulate partial data, split into complete lines)
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    // event parsing (extract and deserialize SSE events)
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          const event = JSON.parse(line.slice(6));
          onEvent(event);
        } catch {
          // Skips malformed SSE lines.
        }
      }
    }
  }
}

// Fetches the list of recent research sessions.
// NOT YET USED — the backend endpoints (GET /research/sessions) are wired,
// but the UI has no session history panel. Ready to use once that is built.
async function fetchSessions() {
  const res = await fetch(`${API_URL}/research/sessions`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data;
}

// Fetches a single research session by ID.
// NOT YET USED — same as fetchSessions above; awaiting a session history UI.
async function fetchSession(id) {
  const res = await fetch(`${API_URL}/research/sessions/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data;
}

async function deleteSession(id) {
  const res = await fetch(`${API_URL}/research/sessions/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data;
}

export { startResearch, fetchSessions, fetchSession, deleteSession };

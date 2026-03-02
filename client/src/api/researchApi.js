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
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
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
async function fetchSessions() {
  const res = await fetch(`${API_URL}/research/sessions`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data;
}

// Fetches a single research session by ID.
async function fetchSession(id) {
  const res = await fetch(`${API_URL}/research/sessions/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data;
}

export { startResearch, fetchSessions, fetchSession };

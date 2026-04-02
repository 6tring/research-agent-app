// Gemini API repository — wraps Google's Generative AI SDK with rate limiting.
// NOTE: This is an external API client, not a database repository. It lives in
// the repositories/ directory under a broadened interpretation where "repository"
// abstracts any external data source. In strict layered architecture, this would
// be a "gateway" or "adapter" instead.
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ExternalApiError } from '../errors/index.js';

function createGeminiRepository() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY not set — Gemini calls will fail');
  }
  const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;
  const model = genAI?.getGenerativeModel({ model: 'gemini-2.5-flash' });

  // Simple rate limiter: enforces minimum delay between calls.
  // Gemini 2.5-flash allows 15 RPM on free tier (1 req per 4 seconds).
  const MIN_DELAY_MS = 4000;
  let lastCallTime = 0;

  async function waitForRateLimit() {
    const now = Date.now();
    const elapsed = now - lastCallTime;
    if (elapsed < MIN_DELAY_MS) {
      const waitMs = MIN_DELAY_MS - elapsed;
      console.log(`[Gemini] Rate limiter: waiting ${waitMs}ms before next call`);
      await new Promise(resolve => setTimeout(resolve, waitMs));
    }
    lastCallTime = Date.now();
  }

  // Retries a function on transient errors (503 only) with exponential backoff.
  // Does NOT retry on quota exhaustion (429 with "exceeded your current quota")
  // because those are daily limits that won't resolve with a short wait.
  const MAX_RETRIES = 3;
  const INITIAL_BACKOFF_MS = 5000;

  async function withRetry(fn) {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        return await fn();
      } catch (err) {
        const isQuotaExhausted = /exceeded your current quota|free_tier_requests/i.test(err.message);
        if (isQuotaExhausted) throw err;
        const isTransient = /503|Service Unavailable/i.test(err.message);
        if (!isTransient || attempt === MAX_RETRIES) throw err;
        const backoff = INITIAL_BACKOFF_MS * Math.pow(2, attempt - 1);
        console.log(`[Gemini] Transient error (attempt ${attempt}/${MAX_RETRIES}), retrying in ${backoff}ms...`);
        await new Promise(resolve => setTimeout(resolve, backoff));
      }
    }
  }

  // Generates JSON content from a prompt. Returns parsed JSON object.
  async function generateJson(prompt) {
    if (!model) {
      throw new ExternalApiError('Gemini', 'API key not configured');
    }
    console.log(`[Gemini] Sending JSON prompt (${prompt.length} chars)`);
    await waitForRateLimit();
    try {
      const result = await withRetry(() => model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      }));
      const text = result.response.text();
      console.log(`[Gemini] Received response (${text.length} chars)`);
      const parsed = JSON.parse(text);
      console.log('[Gemini] JSON parse successful');
      return parsed;
    } catch (err) {
      if (err instanceof SyntaxError) {
        console.error('[Gemini] JSON parse failed:', err.message);
        throw new ExternalApiError('Gemini', 'Response was not valid JSON');
      }
      console.error('[Gemini] API error:', err.message);
      throw new ExternalApiError('Gemini', err.message);
    }
  }

  // Generates a text response from a prompt. Returns raw string.
  async function generateText(prompt) {
    if (!model) {
      throw new ExternalApiError('Gemini', 'API key not configured');
    }
    await waitForRateLimit();
    try {
      const result = await withRetry(() => model.generateContent(prompt));
      return result.response.text();
    } catch (err) {
      console.error('[Gemini] API error:', err.message);
      throw new ExternalApiError('Gemini', err.message);
    }
  }

  return { generateJson, generateText };
}

export { createGeminiRepository };

// Wikipedia REST API repository — fetches page summaries and search results.
// NOTE: This is an external API client, not a database repository. It lives in
// the repositories/ directory under a broadened interpretation where "repository"
// abstracts any external data source. In strict layered architecture, this would
// be a "gateway" or "adapter" instead.
import { ExternalApiError } from '../errors/index.js';

const BASE_URL = 'https://en.wikipedia.org/api/rest_v1';
const SEARCH_URL = 'https://en.wikipedia.org/w/api.php';
const USER_AGENT = 'ResearchAgent/1.0 (research-agent-app; educational project)';

function createWikipediaRepository() {
  // Fetches a page summary by exact title.
  async function getPageSummary(title) {
    const encoded = encodeURIComponent(title.replace(/ /g, '_'));
    const res = await fetch(`${BASE_URL}/page/summary/${encoded}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new ExternalApiError('Wikipedia', `Status ${res.status} for "${title}"`);
    }
    const data = await res.json();
    return {
      title: data.title,
      extract: data.extract,
      url: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encoded}`,
      description: data.description || '',
    };
  }

  // Searches Wikipedia for pages matching a query, returns up to `limit` results.
  async function search(query, limit = 5) {
    const params = new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: String(limit),
      format: 'json',
      origin: '*',
    });
    const res = await fetch(`${SEARCH_URL}?${params}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) {
      throw new ExternalApiError('Wikipedia', `Search failed with status ${res.status}`);
    }
    const data = await res.json();
    return (data.query?.search || []).map(item => ({
      title: item.title,
      snippet: item.snippet.replace(/<[^>]*>/g, ''),
      pageId: item.pageid,
    }));
  }

  // Fetches summaries for multiple search results at once.
  async function fetchEvidence(query, maxResults = 3) {
    const searchResults = await search(query, maxResults);
    const summaries = await Promise.all(
      searchResults.map(result => getPageSummary(result.title))
    );
    return summaries.filter(Boolean);
  }

  return { getPageSummary, search, fetchEvidence };
}

export { createWikipediaRepository };

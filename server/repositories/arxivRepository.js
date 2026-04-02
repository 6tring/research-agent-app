// arXiv API repository — fetches academic papers by search query.
// The arXiv API returns Atom XML, parsed here with xml2js.
// NOTE: This is an external API client, not a database repository. It lives in
// the repositories/ directory under a broadened interpretation where "repository"
// abstracts any external data source. In strict layered architecture, this would
// be a "gateway" or "adapter" instead.
import { parseStringPromise } from 'xml2js';
import { ExternalApiError } from '../errors/index.js';

const BASE_URL = 'http://export.arxiv.org/api/query';

function createArxivRepository() {
  // Parses a single arXiv entry from the Atom XML feed into a plain object.
  function parseEntry(entry) {
    const id = Array.isArray(entry.id) ? entry.id[0] : entry.id;
    const absUrl = typeof id === 'string' ? id.trim() : '';
    return {
      title: (Array.isArray(entry.title) ? entry.title[0] : entry.title || '').trim().replace(/\s+/g, ' '),
      summary: (Array.isArray(entry.summary) ? entry.summary[0] : entry.summary || '').trim().replace(/\s+/g, ' '),
      url: absUrl,
      authors: (entry.author || []).map(a => {
        const name = a.name;
        return Array.isArray(name) ? name[0] : name || '';
      }),
      published: Array.isArray(entry.published) ? entry.published[0] : entry.published || '',
    };
  }

  // Searches arXiv for papers matching a query.
  async function search(query, maxResults = 3) {
    const params = new URLSearchParams({
      search_query: `all:${query}`,
      start: '0',
      max_results: String(maxResults),
      sortBy: 'relevance',
      sortOrder: 'descending',
    });
    const res = await fetch(`${BASE_URL}?${params}`);
    if (!res.ok) {
      throw new ExternalApiError('arXiv', `Status ${res.status}`);
    }
    const xml = await res.text();
    const parsed = await parseStringPromise(xml, { explicitArray: false });
    const feed = parsed.feed;
    if (!feed || !feed.entry) return [];
    const entries = Array.isArray(feed.entry) ? feed.entry : [feed.entry];
    return entries.map(parseEntry);
  }

  // Fetches evidence from arXiv for a given research query.
  async function fetchEvidence(query, maxResults = 3) {
    const papers = await search(query, maxResults);
    return papers.map(paper => ({
      title: paper.title,
      extract: paper.summary,
      url: paper.url,
      authors: paper.authors,
      published: paper.published,
    }));
  }

  return { search, fetchEvidence };
}

export { createArxivRepository };

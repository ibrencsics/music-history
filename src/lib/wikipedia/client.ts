import { fetchJson } from '../http';

export interface WikipediaSummaryJson {
  type?: string;
  title: string;
  description?: string;
  extract?: string;
  thumbnail?: { source: string; width: number; height: number };
  content_urls?: { desktop?: { page?: string } };
}

export interface WikipediaSummary {
  title: string;
  description?: string;
  extract: string;
  thumbnail?: string;
  url: string;
  disambiguation: boolean;
}

export const wikipediaUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

export function parseSummary(json: WikipediaSummaryJson): WikipediaSummary {
  return {
    title: json.title,
    description: json.description,
    extract: json.extract ?? '',
    thumbnail: json.thumbnail?.source,
    url: json.content_urls?.desktop?.page ?? wikipediaUrl(json.title),
    disambiguation: json.type === 'disambiguation',
  };
}

/** Lead section summary of an English Wikipedia page (REST API, CORS-enabled). */
export async function getSummary(title: string): Promise<WikipediaSummary> {
  const json = await fetchJson<WikipediaSummaryJson>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    { headers: { 'Api-User-Agent': 'music-history (https://github.com/ibrencsics/music-history)' } },
  );
  return parseSummary(json);
}

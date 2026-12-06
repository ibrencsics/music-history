import { decadesOf } from './periods';
import type { EntityKind, Family, MusicData } from './types';

export interface SearchEntry {
  kind: EntityKind;
  id: string;
  name: string;
  summary: string;
  /** Lower-cased text matched against queries (name, summary, related names). */
  text: string;
  decades: number[];
  families: Family[];
  countries: string[];
}

export interface SearchFilters {
  query?: string;
  kinds?: EntityKind[];
  family?: Family;
  decade?: number;
  country?: string;
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function buildSearchIndex(data: MusicData): SearchEntry[] {
  const genres = new Map(data.genres.map((g) => [g.id, g]));
  const artists = new Map(data.artists.map((a) => [a.id, a]));
  const familiesOf = (genreIds: string[]) => [
    ...new Set(genreIds.flatMap((id) => (genres.get(id) ? [genres.get(id)!.family] : []))),
  ];
  const namesOf = <T extends { name: string }>(map: Map<string, T>, ids: string[]) =>
    ids.flatMap((id) => (map.get(id) ? [map.get(id)!.name] : []));

  const entry = (e: Omit<SearchEntry, 'text'>, extra: string[]): SearchEntry => ({
    ...e,
    text: normalize([e.name, e.summary, ...extra].join(' ')),
  });

  return [
    ...data.genres.map((g) =>
      entry(
        {
          kind: 'genre',
          id: g.id,
          name: g.name,
          summary: g.summary,
          decades: decadesOf([g.period]),
          families: [g.family],
          countries: g.origin,
        },
        g.origin,
      ),
    ),
    ...data.artists.map((a) =>
      entry(
        {
          kind: 'artist',
          id: a.id,
          name: a.name,
          summary: a.summary,
          decades: decadesOf(a.active),
          families: familiesOf(a.genres),
          countries: [a.country],
        },
        [...namesOf(genres, a.genres), a.city ?? '', a.country],
      ),
    ),
    ...data.musicians.map((m) => {
      const bands = data.artists.filter((a) => a.members.some((x) => x.musician === m.id));
      return entry(
        {
          kind: 'musician',
          id: m.id,
          name: m.name,
          summary: m.summary,
          decades: decadesOf(
            bands.flatMap((b) => b.members.filter((x) => x.musician === m.id).map((x) => ({ start: x.start, end: x.end }))),
          ),
          families: familiesOf(bands.flatMap((b) => b.genres)),
          countries: [...new Set(bands.map((b) => b.country))],
        },
        [...bands.map((b) => b.name), ...m.instruments],
      );
    }),
    ...data.anecdotes.map((a) =>
      entry(
        {
          kind: 'anecdote',
          id: a.id,
          name: a.title,
          summary: '',
          decades: a.year === undefined ? [] : decadesOf([{ start: a.year, end: a.year }]),
          families: familiesOf([...a.genres, ...a.artists.flatMap((id) => artists.get(id)?.genres ?? [])]),
          countries: [],
        },
        [...namesOf(genres, a.genres), ...namesOf(artists, a.artists)],
      ),
    ),
  ];
}

const KIND_ORDER: EntityKind[] = ['genre', 'artist', 'musician', 'anecdote'];

/**
 * Filters entries and ranks them: exact name, name prefix, word prefix in name, then any
 * match in the text. All query words must match. Without a query, entries sort by kind/name.
 */
export function search(index: SearchEntry[], filters: SearchFilters): SearchEntry[] {
  const words = normalize(filters.query ?? '').split(/\s+/).filter(Boolean);
  const query = words.join(' ');

  const score = (entry: SearchEntry) => {
    if (!words.length) return 0;
    if (!words.every((w) => entry.text.includes(w))) return -1;
    const name = normalize(entry.name);
    if (name === query) return 4;
    if (name.startsWith(query)) return 3;
    if (words.every((w) => name.split(/[\s\-–/]+/).some((part) => part.startsWith(w)))) return 2;
    return 1;
  };

  return index
    .filter(
      (e) =>
        (!filters.kinds?.length || filters.kinds.includes(e.kind)) &&
        (!filters.family || e.families.includes(filters.family)) &&
        (filters.decade === undefined || e.decades.includes(filters.decade)) &&
        (!filters.country || e.countries.includes(filters.country)),
    )
    .map((e) => ({ e, s: score(e) }))
    .filter(({ s }) => s >= 0)
    .sort(
      (a, b) =>
        b.s - a.s ||
        KIND_ORDER.indexOf(a.e.kind) - KIND_ORDER.indexOf(b.e.kind) ||
        a.e.name.localeCompare(b.e.name),
    )
    .map(({ e }) => e);
}

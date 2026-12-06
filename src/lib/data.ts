import { getCollection } from 'astro:content';
import type { MusicData } from './graph/types';
import { validateData } from './graph/validate';
import { genreColors } from './viz/colors';

let cached: Promise<MusicData> | undefined;

/** Data plus the derived lookups most pages need. */
export async function loadSite() {
  const data = await loadMusicData();
  const colors = genreColors(data.genres);
  const artistCounts: Record<string, number> = {};
  data.artists.forEach((a) => a.genres.forEach((g) => (artistCounts[g] = (artistCounts[g] ?? 0) + 1)));
  return {
    data,
    colors,
    artistCounts,
    genres: new Map(data.genres.map((g) => [g.id, g])),
    artists: new Map(data.artists.map((a) => [a.id, a])),
    musicians: new Map(data.musicians.map((m) => [m.id, m])),
    artistColor: (id: string) => colors[data.artists.find((a) => a.id === id)?.genres[0] ?? ''] ?? '#888',
  };
}

/**
 * Loads all content collections into the plain data model, once per build. Fails the build on
 * dangling references or lineage cycles, so content mistakes surface immediately.
 */
export function loadMusicData(): Promise<MusicData> {
  cached ??= load();
  return cached;
}

const ids = (refs: { id: string }[]) => refs.map((r) => r.id);

async function load(): Promise<MusicData> {
  const [genres, artists, musicians, anecdotes] = await Promise.all([
    getCollection('genres'),
    getCollection('artists'),
    getCollection('musicians'),
    getCollection('anecdotes'),
  ]);

  const data: MusicData = {
    genres: genres.map(({ id, data: g }) => ({
      id,
      name: g.name,
      summary: g.summary,
      family: g.family,
      parents: ids(g.parents),
      derivedFrom: ids(g.derivedFrom),
      influencedBy: ids(g.influencedBy),
      period: g.period,
      origin: g.origin,
      wikipedia: g.wikipedia,
    })),
    artists: artists.map(({ id, data: a }) => ({
      id,
      name: a.name,
      summary: a.summary,
      kind: a.kind,
      genres: ids(a.genres),
      active: a.active,
      country: a.country,
      city: a.city,
      importance: a.importance,
      influencedBy: ids(a.influencedBy),
      members: a.members.map((m) => ({ musician: m.musician.id, roles: m.roles, start: m.start, end: m.end })),
      musicbrainzId: a.musicbrainzId,
      wikipedia: a.wikipedia,
    })),
    musicians: musicians.map(({ id, data: m }) => ({
      id,
      name: m.name,
      summary: m.summary,
      born: m.born,
      died: m.died,
      instruments: m.instruments,
      musicbrainzId: m.musicbrainzId,
      wikipedia: m.wikipedia,
    })),
    anecdotes: anecdotes.map(({ id, data: a }) => ({
      id,
      title: a.title,
      year: a.year,
      genres: ids(a.genres),
      artists: ids(a.artists),
      musicians: ids(a.musicians),
    })),
  };

  const problems = validateData(data);
  if (problems.length) throw new Error(`Content problems:\n- ${problems.join('\n- ')}`);
  return data;
}

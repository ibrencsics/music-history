import { firstYear } from './periods';
import type { Anecdote, Artist, EntityKind, Membership, MusicData } from './types';

const byImportance = (a: Artist, b: Artist) =>
  b.importance - a.importance || firstYear(a.active) - firstYear(b.active) || a.name.localeCompare(b.name);

/** Artists of a genre, most important first. `primaryOnly` keeps artists whose first genre it is. */
export function artistsOfGenre(data: MusicData, genreId: string, primaryOnly = false): Artist[] {
  return data.artists
    .filter((a) => (primaryOnly ? a.genres[0] === genreId : a.genres.includes(genreId)))
    .sort(byImportance);
}

export interface BandMembership extends Membership {
  artist: Artist;
}

/** Every band stint of a musician, chronologically. */
export function membershipsOf(data: MusicData, musicianId: string): BandMembership[] {
  return data.artists
    .flatMap((artist) =>
      artist.members.filter((m) => m.musician === musicianId).map((m) => ({ ...m, artist })),
    )
    .sort((a, b) => a.start - b.start);
}

/** Artists that list `artistId` as an influence. */
export const influencedArtists = (data: MusicData, artistId: string) =>
  data.artists.filter((a) => a.influencedBy.includes(artistId)).sort(byImportance);

const anecdoteRefs: Record<Exclude<EntityKind, 'anecdote'>, keyof Pick<Anecdote, 'genres' | 'artists' | 'musicians'>> = {
  genre: 'genres',
  artist: 'artists',
  musician: 'musicians',
};

/** Anecdotes linked to an entity, oldest first (undated ones last). */
export const anecdotesAbout = (data: MusicData, kind: Exclude<EntityKind, 'anecdote'>, id: string) =>
  data.anecdotes
    .filter((a) => a[anecdoteRefs[kind]].includes(id))
    .sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));

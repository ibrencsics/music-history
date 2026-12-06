/**
 * Plain, serializable data model used by the graph functions and React islands.
 * It mirrors the content collections but carries no Astro types, so it is easy to unit-test.
 */

export const FAMILIES = [
  'rock',
  'metal',
  'pop',
  'blues',
  'folk',
  'country',
  'soul',
  'jazz',
  'classical',
  'electronic',
  'hip-hop',
] as const;

export type Family = (typeof FAMILIES)[number];

export interface Period {
  start: number;
  end?: number;
}

export interface Genre {
  id: string;
  name: string;
  summary: string;
  family: Family;
  parents: string[];
  derivedFrom: string[];
  influencedBy: string[];
  period: Period;
  origin: string[];
  wikipedia?: string;
}

export interface Membership {
  musician: string;
  roles: string[];
  start: number;
  end?: number;
}

export interface Artist {
  id: string;
  name: string;
  summary: string;
  kind: 'band' | 'solo';
  genres: string[];
  active: Period[];
  country: string;
  city?: string;
  importance: number;
  influencedBy: string[];
  members: Membership[];
  musicbrainzId?: string;
  wikipedia?: string;
}

export interface Musician {
  id: string;
  name: string;
  summary: string;
  born?: number;
  died?: number;
  instruments: string[];
  musicbrainzId?: string;
  wikipedia?: string;
}

export interface Anecdote {
  id: string;
  title: string;
  year?: number;
  genres: string[];
  artists: string[];
  musicians: string[];
}

export interface MusicData {
  genres: Genre[];
  artists: Artist[];
  musicians: Musician[];
  anecdotes: Anecdote[];
}

export type EntityKind = 'genre' | 'artist' | 'musician' | 'anecdote';

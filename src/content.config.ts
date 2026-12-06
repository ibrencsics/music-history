import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { FAMILIES } from './lib/graph/types';

const year = z.number().int().min(1000).max(2100);

const period = z.object({ start: year, end: year.optional() });

const source = z.object({ title: z.string(), url: z.url() });

const common = {
  name: z.string(),
  /** One or two sentences; longer history and notes go in the Markdown body. */
  summary: z.string(),
  /** English Wikipedia page title, e.g. "Nirvana (band)". */
  wikipedia: z.string().optional(),
  sources: z.array(source).default([]),
};

const genres = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/genres' }),
  schema: z.object({
    ...common,
    family: z.enum(FAMILIES),
    /** Subgenre-of hierarchy; the first parent is used for trees. */
    parents: z.array(reference('genres')).default([]),
    /** Genres this one developed out of (lineage over time). */
    derivedFrom: z.array(reference('genres')).default([]),
    /** Looser stylistic influences. */
    influencedBy: z.array(reference('genres')).default([]),
    period,
    origin: z.array(z.string()).default([]),
  }),
});

const artists = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artists' }),
  schema: z.object({
    ...common,
    kind: z.enum(['band', 'solo']),
    /** First genre is the primary one. */
    genres: z.array(reference('genres')).min(1),
    active: z.array(period).min(1),
    country: z.string(),
    city: z.string().optional(),
    /** 1–5, how central the artist is to its genres; drives sizing and ordering. */
    importance: z.number().int().min(1).max(5).default(3),
    influencedBy: z.array(reference('artists')).default([]),
    members: z
      .array(
        z.object({
          musician: reference('musicians'),
          roles: z.array(z.string()).min(1),
          start: year,
          end: year.optional(),
        }),
      )
      .default([]),
    musicbrainzId: z.uuid().optional(),
  }),
});

const musicians = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/musicians' }),
  schema: z.object({
    ...common,
    born: year.optional(),
    died: year.optional(),
    instruments: z.array(z.string()).default([]),
    musicbrainzId: z.uuid().optional(),
  }),
});

const anecdotes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/anecdotes' }),
  schema: z.object({
    title: z.string(),
    year: year.optional(),
    genres: z.array(reference('genres')).default([]),
    artists: z.array(reference('artists')).default([]),
    musicians: z.array(reference('musicians')).default([]),
    sources: z.array(source).default([]),
  }),
});

export const collections = { genres, artists, musicians, anecdotes };

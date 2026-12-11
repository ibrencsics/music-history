import type { EntityKind } from './graph/types';

/** Prefixes a site-relative path with the configured base, for GitHub Pages project sites. */
export const href = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;

const SECTIONS: Record<EntityKind, string> = {
  genre: 'genres',
  artist: 'artists',
  musician: 'musicians',
  anecdote: 'anecdotes',
};

/** Detail page of an entity; anecdotes live on one page and are linked by anchor. */
export const entityHref = (kind: EntityKind, id: string, style: 'rock' | 'jazz' = 'rock') =>
  kind === 'anecdote' ? href(`${style}/anecdotes/#${id}`) : href(`${SECTIONS[kind]}/${id}/`);

export const genreHref = (id: string) => entityHref('genre', id);
export const artistHref = (id: string) => entityHref('artist', id);
export const musicianHref = (id: string) => entityHref('musician', id);

export interface NavItem {
  path: string;
  title: string;
  summary: string;
}

/** Main views, listed in the header and on the home page. */
export const views: NavItem[] = [
  { path: 'timeline/', title: 'Timeline', summary: 'Genres as lanes over the decades, with arrows showing what developed from what.' },
  { path: 'network/', title: 'Network', summary: 'Genres and artists as a force-directed graph of derivations and influences.' },
  { path: 'hierarchy/', title: 'Hierarchy', summary: 'The family tree of genres and subgenres as a sunburst or a tree.' },
  { path: 'genres/', title: 'Genres', summary: 'Every genre with its period, origins and key artists.' },
  { path: 'artists/', title: 'Artists', summary: 'Bands and solo artists by genre and decade.' },
  { path: 'musicians/', title: 'Musicians', summary: 'The people behind the bands and how they moved between them.' },
  { path: 'anecdotes/', title: 'Anecdotes', summary: 'Stories and moments from music history.' },
];

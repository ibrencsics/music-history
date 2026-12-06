import { lineageEdges, type LineageKind } from './lineage';
import { firstYear } from './periods';
import type { Family, MusicData } from './types';

export type NetworkLinkKind = LineageKind | 'plays' | 'artist-influence';

export interface NetworkNode {
  id: string;
  kind: 'genre' | 'artist';
  name: string;
  /** Year the genre emerged or the artist started. */
  year: number;
  family: Family;
  /** Genre: number of artists; artist: importance. */
  weight: number;
  /** The genre itself, or an artist's primary genre; used for colouring. */
  genre: string;
}

export interface NetworkLink {
  source: string;
  target: string;
  kind: NetworkLinkKind;
}

export interface Network {
  nodes: NetworkNode[];
  links: NetworkLink[];
}

/** Node ids are prefixed by kind, as genres and artists may share slugs. */
export const nodeId = (kind: NetworkNode['kind'], id: string) => `${kind}:${id}`;

/** Genres, artists and every link between them; the network view filters this client-side. */
export function buildNetwork(data: MusicData): Network {
  const genreFamily = new Map(data.genres.map((g) => [g.id, g.family]));
  const artistCount = new Map<string, number>();
  data.artists.forEach((a) => a.genres.forEach((g) => artistCount.set(g, (artistCount.get(g) ?? 0) + 1)));

  const nodes: NetworkNode[] = [
    ...data.genres.map((g) => ({
      id: nodeId('genre', g.id),
      kind: 'genre' as const,
      name: g.name,
      year: g.period.start,
      family: g.family,
      weight: artistCount.get(g.id) ?? 0,
      genre: g.id,
    })),
    ...data.artists.map((a) => ({
      id: nodeId('artist', a.id),
      kind: 'artist' as const,
      name: a.name,
      year: firstYear(a.active),
      family: genreFamily.get(a.genres[0]!) ?? 'rock',
      weight: a.importance,
      genre: a.genres[0]!,
    })),
  ];

  const ids = new Set(nodes.map((n) => n.id));
  const links: NetworkLink[] = [
    ...lineageEdges(data.genres).map((e) => ({
      source: nodeId('genre', e.source),
      target: nodeId('genre', e.target),
      kind: e.kind,
    })),
    ...data.artists.flatMap((a) =>
      a.genres.map((g) => ({ source: nodeId('artist', a.id), target: nodeId('genre', g), kind: 'plays' as const })),
    ),
    ...data.artists.flatMap((a) =>
      a.influencedBy.map((i) => ({
        source: nodeId('artist', i),
        target: nodeId('artist', a.id),
        kind: 'artist-influence' as const,
      })),
    ),
  ].filter((l) => ids.has(l.source) && ids.has(l.target));

  return { nodes, links };
}

/** Node ids within `depth` undirected hops of `id`, over the given links. */
export function neighbourhood(links: NetworkLink[], id: string, depth = 1): Set<string> {
  const adjacent = new Map<string, string[]>();
  for (const { source, target } of links) {
    adjacent.set(source, [...(adjacent.get(source) ?? []), target]);
    adjacent.set(target, [...(adjacent.get(target) ?? []), source]);
  }
  const result = new Set([id]);
  let frontier = [id];
  for (let i = 0; i < depth; i++) {
    frontier = frontier.flatMap((n) => adjacent.get(n) ?? []).filter((n) => !result.has(n));
    frontier.forEach((n) => result.add(n));
  }
  return result;
}

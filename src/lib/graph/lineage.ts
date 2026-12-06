import type { Genre } from './types';

export type LineageKind = 'parent' | 'derived' | 'influence';

export interface LineageEdge {
  source: string;
  target: string;
  kind: LineageKind;
}

/**
 * Directed edges from older to newer genres. A genre listed both as parent and as derivedFrom
 * yields a single `parent` edge; influences are only kept when no stronger edge exists.
 */
export function lineageEdges(genres: Genre[], includeInfluences = true): LineageEdge[] {
  const edges: LineageEdge[] = [];
  for (const genre of genres) {
    const seen = new Set<string>();
    const add = (source: string, kind: LineageKind) => {
      if (seen.has(source) || source === genre.id) return;
      seen.add(source);
      edges.push({ source, target: genre.id, kind });
    };
    genre.parents.forEach((id) => add(id, 'parent'));
    genre.derivedFrom.forEach((id) => add(id, 'derived'));
    if (includeInfluences) genre.influencedBy.forEach((id) => add(id, 'influence'));
  }
  return edges;
}

function walk(start: string, next: Map<string, string[]>): Set<string> {
  const visited = new Set<string>();
  const stack = [...(next.get(start) ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (visited.has(id) || id === start) continue;
    visited.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  return visited;
}

function adjacency(edges: LineageEdge[], reverse: boolean) {
  const map = new Map<string, string[]>();
  for (const edge of edges) {
    const [from, to] = reverse ? [edge.target, edge.source] : [edge.source, edge.target];
    map.set(from, [...(map.get(from) ?? []), to]);
  }
  return map;
}

/** All genres a genre developed from, transitively (parents and derivedFrom, not influences). */
export const ancestors = (edges: LineageEdge[], id: string) =>
  walk(id, adjacency(edges.filter((e) => e.kind !== 'influence'), true));

/** All genres that developed from a genre, transitively. */
export const descendants = (edges: LineageEdge[], id: string) =>
  walk(id, adjacency(edges.filter((e) => e.kind !== 'influence'), false));

/** Direct predecessors and successors of a genre, grouped by edge kind. */
export function genreNeighbours(genres: Genre[], id: string) {
  const edges = lineageEdges(genres);
  return {
    predecessors: edges.filter((e) => e.target === id),
    successors: edges.filter((e) => e.source === id),
  };
}

/** The single predecessor used to place a genre in timeline lanes: its main origin. */
export const primaryPredecessor = (genre: Genre) => genre.derivedFrom[0] ?? genre.parents[0];

export interface TreeNode {
  id: string;
  name: string;
  children: TreeNode[];
}

/**
 * Builds a forest along primary predecessors. Children are ordered by start year, except that the
 * largest branch comes last, so a depth-first walk reads like a history while keeping links short.
 * Genres whose predecessor is missing become roots.
 */
export function lineageForest(
  genres: Genre[],
  predecessor: (genre: Genre) => string | undefined = primaryPredecessor,
): TreeNode[] {
  const byId = new Map(genres.map((g) => [g.id, g]));
  const children = new Map<string, Genre[]>();
  const roots: Genre[] = [];
  for (const genre of genres) {
    const parent = predecessor(genre);
    if (parent && byId.has(parent) && parent !== genre.id) {
      children.set(parent, [...(children.get(parent) ?? []), genre]);
    } else {
      roots.push(genre);
    }
  }

  const byStart = (a: Genre, b: Genre) => a.period.start - b.period.start || a.name.localeCompare(b.name);
  const size = new Map<string, number>();
  const subtreeSize = (id: string, seen = new Set<string>()): number => {
    if (size.has(id)) return size.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const total = 1 + (children.get(id) ?? []).reduce((sum, c) => sum + subtreeSize(c.id, seen), 0);
    size.set(id, total);
    return total;
  };
  const placed = new Set<string>();
  const build = (genre: Genre): TreeNode => {
    placed.add(genre.id);
    const kids = (children.get(genre.id) ?? []).filter((c) => !placed.has(c.id)).sort(byStart);
    // The largest branch goes last, so late small branches are not pushed below it (shorter links).
    if (kids.length > 1) {
      const largest = kids.reduce((best, c) => (subtreeSize(c.id) > subtreeSize(best.id) ? c : best));
      if (kids.every((c) => c === largest || subtreeSize(c.id) < subtreeSize(largest.id))) {
        kids.splice(kids.indexOf(largest), 1);
        kids.push(largest);
      }
    }
    return { id: genre.id, name: genre.name, children: kids.map(build) };
  };

  const forest = roots.sort(byStart).map(build);
  // Genres only reachable through a predecessor cycle would otherwise disappear.
  for (const genre of [...genres].sort(byStart)) {
    if (!placed.has(genre.id)) forest.push(build(genre));
  }
  return forest;
}

/** Subgenre hierarchy (first parent only), the input for sunburst and tree views. */
export const hierarchyForest = (genres: Genre[]) => lineageForest(genres, (g) => g.parents[0]);

/** Lane index per genre for the timeline: a depth-first walk of the lineage forest. */
export function timelineLanes(genres: Genre[]): Map<string, number> {
  const lanes = new Map<string, number>();
  const visit = (node: TreeNode) => {
    lanes.set(node.id, lanes.size);
    node.children.forEach(visit);
  };
  lineageForest(genres).forEach(visit);
  return lanes;
}

/**
 * The top-level branch of a genre in the subgenre hierarchy: the ancestor directly below a
 * root (e.g. grunge → alternative rock). Roots and their direct children are their own branch.
 */
export function hierarchyBranch(genres: Genre[], id: string): string {
  const byId = new Map(genres.map((g) => [g.id, g]));
  const path = [id];
  const seen = new Set<string>();
  let current = id;
  while (!seen.has(current)) {
    seen.add(current);
    const parent = byId.get(current)?.parents[0];
    if (!parent || !byId.has(parent)) break;
    path.push(parent);
    current = parent;
  }
  return path.length >= 2 ? path[path.length - 2]! : id;
}

import { lineageEdges } from './lineage';
import type { MusicData } from './types';

/**
 * Consistency checks the schema cannot express. Returns human-readable problems; the data
 * loader fails the build on any of them, so broken links never reach the site.
 */
export function validateData(data: MusicData): string[] {
  const problems: string[] = [];
  const genres = new Set(data.genres.map((g) => g.id));
  const artists = new Set(data.artists.map((a) => a.id));
  const musicians = new Set(data.musicians.map((m) => m.id));

  const check = (owner: string, field: string, ids: string[], known: Set<string>) => {
    for (const id of ids) if (!known.has(id)) problems.push(`${owner}: unknown ${field} "${id}"`);
  };

  for (const g of data.genres) {
    const owner = `genres/${g.id}`;
    check(owner, 'parent', g.parents, genres);
    check(owner, 'derivedFrom', g.derivedFrom, genres);
    check(owner, 'influencedBy', g.influencedBy, genres);
    if (g.period.end !== undefined && g.period.end < g.period.start) problems.push(`${owner}: period ends before it starts`);
  }
  for (const a of data.artists) {
    const owner = `artists/${a.id}`;
    check(owner, 'genre', a.genres, genres);
    check(owner, 'influencedBy', a.influencedBy, artists);
    check(owner, 'member', a.members.map((m) => m.musician), musicians);
    for (const p of [...a.active, ...a.members]) {
      if (p.end !== undefined && p.end < p.start) problems.push(`${owner}: period ${p.start}–${p.end} ends before it starts`);
    }
  }
  for (const a of data.anecdotes) {
    const owner = `anecdotes/${a.id}`;
    check(owner, 'genre', a.genres, genres);
    check(owner, 'artist', a.artists, artists);
    check(owner, 'musician', a.musicians, musicians);
  }

  // Lineage must be acyclic, otherwise "developed from" stops meaning anything.
  const next = new Map<string, string[]>();
  for (const e of lineageEdges(data.genres, false)) next.set(e.source, [...(next.get(e.source) ?? []), e.target]);
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string, path: string[]) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') {
      problems.push(`genre lineage cycle: ${[...path.slice(path.indexOf(id)), id].join(' → ')}`);
      return;
    }
    state.set(id, 'visiting');
    for (const t of next.get(id) ?? []) visit(t, [...path, id]);
    state.set(id, 'done');
  };
  data.genres.forEach((g) => visit(g.id, []));

  return problems;
}

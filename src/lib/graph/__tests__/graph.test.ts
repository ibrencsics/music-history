import { describe, expect, it } from 'vitest';
import {
  ancestors,
  descendants,
  genreNeighbours,
  hierarchyBranch,
  hierarchyForest,
  lineageEdges,
  timelineLanes,
} from '../lineage';
import { buildNetwork, neighbourhood, nodeId } from '../network';
import { clipPeriod, decadesOf, formatPeriod } from '../periods';
import { anecdotesAbout, artistsOfGenre, membershipsOf } from '../relations';
import { buildSearchIndex, search } from '../search';
import { validateData } from '../validate';
import { fixture } from './fixture';

describe('clipping periods', () => {
  it('limits ongoing and partially visible periods to the displayed years', () => {
    expect(clipPeriod({ start: 1940 }, 1936, 1956)).toEqual({ start: 1940, end: 1956 });
    expect(clipPeriod({ start: 1900, end: 1940 }, 1936, 1956)).toEqual({ start: 1936, end: 1940 });
    expect(clipPeriod({ start: 1900, end: 2000 }, 1936, 1956)).toEqual({ start: 1936, end: 1956 });
  });

  it('omits periods outside the range but keeps periods touching its edge', () => {
    expect(clipPeriod({ start: 1900, end: 1935 }, 1936, 1956)).toBeUndefined();
    expect(clipPeriod({ start: 1957, end: 1960 }, 1936, 1956)).toBeUndefined();
    expect(clipPeriod({ start: 1956, end: 1960 }, 1936, 1956)).toEqual({ start: 1956, end: 1956 });
  });
});

describe('lineage', () => {
  const edges = lineageEdges(fixture.genres);

  it('merges a genre listed as parent and derivedFrom into one parent edge', () => {
    const toGrunge = edges.filter((e) => e.target === 'grunge');
    expect(toGrunge).toEqual([
      { source: 'alternative-rock', target: 'grunge', kind: 'parent' },
      { source: 'punk-rock', target: 'grunge', kind: 'derived' },
      { source: 'garage-rock', target: 'grunge', kind: 'influence' },
    ]);
  });

  it('walks ancestors and descendants without influence edges', () => {
    expect([...ancestors(edges, 'post-grunge')].sort()).toEqual(
      ['alternative-rock', 'blues', 'garage-rock', 'grunge', 'punk-rock', 'rock'],
    );
    expect([...descendants(edges, 'punk-rock')].sort()).toEqual(['alternative-rock', 'grunge', 'post-grunge']);
    expect(descendants(edges, 'garage-rock').has('grunge')).toBe(true);
  });

  it('lists direct predecessors and successors', () => {
    const { predecessors, successors } = genreNeighbours(fixture.genres, 'grunge');
    expect(predecessors.map((e) => e.source)).toEqual(['alternative-rock', 'punk-rock', 'garage-rock']);
    expect(successors.map((e) => e.target)).toEqual(['post-grunge']);
  });

  it('orders timeline lanes depth-first along main origins, children by start year', () => {
    const lanes = timelineLanes(fixture.genres);
    const order = [...lanes.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
    expect(order).toEqual(['blues', 'rock', 'garage-rock', 'punk-rock', 'alternative-rock', 'grunge', 'post-grunge']);
  });

  it('puts the largest branch last so late small branches stay close to their origin', () => {
    const genres = [
      ...fixture.genres,
      { ...fixture.genres[3]!, id: 'garage-revival', name: 'garage revival', parents: [], derivedFrom: ['garage-rock'], period: { start: 1997 } },
    ];
    const order = [...timelineLanes(genres).entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
    expect(order.indexOf('garage-revival')).toBe(order.indexOf('garage-rock') + 1);
    expect(order.at(-1)).toBe('post-grunge');
  });

  it('builds the subgenre hierarchy from first parents', () => {
    const forest = hierarchyForest(fixture.genres);
    expect(forest.map((n) => n.id)).toEqual(['blues', 'rock']);
    const rock = forest[1]!;
    expect(rock.children.map((n) => n.id)).toEqual(['garage-rock', 'punk-rock', 'alternative-rock']);
    expect(rock.children[2]!.children.map((n) => n.id)).toEqual(['grunge', 'post-grunge']);
  });

  it('keeps genres that sit on a predecessor cycle', () => {
    const cyclic = [
      { ...fixture.genres[0]!, id: 'a', derivedFrom: ['b'] },
      { ...fixture.genres[0]!, id: 'b', derivedFrom: ['a'] },
    ];
    expect(timelineLanes(cyclic).size).toBe(2);
  });

  it('finds the top-level hierarchy branch', () => {
    expect(hierarchyBranch(fixture.genres, 'post-grunge')).toBe('alternative-rock');
    expect(hierarchyBranch(fixture.genres, 'alternative-rock')).toBe('alternative-rock');
    expect(hierarchyBranch(fixture.genres, 'rock')).toBe('rock');
  });
});

describe('relations', () => {
  it('ranks artists of a genre by importance then start year, optionally primary genre only', () => {
    expect(artistsOfGenre(fixture, 'alternative-rock').map((a) => a.id)).toEqual(['soundgarden', 'pixies', 'foo-fighters']);
    expect(artistsOfGenre(fixture, 'alternative-rock', true).map((a) => a.id)).toEqual(['pixies']);
  });

  it('lists band stints of a musician chronologically', () => {
    expect(membershipsOf(fixture, 'dave-grohl').map((m) => [m.artist.id, m.start])).toEqual([
      ['nirvana', 1990],
      ['foo-fighters', 1994],
    ]);
  });

  it('sorts anecdotes by year with undated ones last', () => {
    expect(anecdotesAbout(fixture, 'genre', 'grunge').map((a) => a.id)).toEqual(['early', 'undated']);
    expect(anecdotesAbout(fixture, 'musician', 'kurt-cobain').map((a) => a.id)).toEqual(['smells']);
  });
});

describe('network', () => {
  const network = buildNetwork(fixture);

  it('prefixes ids by kind and weights genres by artist count', () => {
    const grunge = network.nodes.find((n) => n.id === 'genre:grunge');
    expect(grunge).toMatchObject({ kind: 'genre', weight: 2, year: 1986 });
    expect(network.links).toContainEqual({ source: 'artist:pixies', target: 'artist:nirvana', kind: 'artist-influence' });
  });

  it('collects neighbourhoods up to a depth', () => {
    const one = neighbourhood(network.links, nodeId('genre', 'post-grunge'));
    expect([...one].sort()).toEqual(['artist:foo-fighters', 'genre:alternative-rock', 'genre:grunge', 'genre:post-grunge']);
    expect(neighbourhood(network.links, 'genre:post-grunge', 2).has('artist:nirvana')).toBe(true);
  });
});

describe('periods', () => {
  it('formats and splits periods into decades', () => {
    expect(formatPeriod({ start: 1986, end: 1997 })).toBe('1986–1997');
    expect(formatPeriod({ start: 1994 })).toBe('1994–present');
    expect(decadesOf([{ start: 1986, end: 1997 }, { start: 2010, end: 2012 }])).toEqual([1980, 1990, 2010]);
  });
});

describe('search', () => {
  const index = buildSearchIndex(fixture);

  it('ranks name matches above text matches and requires every word', () => {
    expect(search(index, { query: 'grunge' }).map((e) => `${e.kind}:${e.id}`).slice(0, 2)).toEqual([
      'genre:grunge',
      'genre:post-grunge',
    ]);
    expect(search(index, { query: 'dave drums' }).map((e) => e.id)).toEqual(['dave-grohl']);
    expect(search(index, { query: 'nothing-like-this' })).toEqual([]);
  });

  it('indexes musicians by their bands and filters by kind, decade and country', () => {
    expect(search(index, { query: 'nirvana', kinds: ['musician'] }).map((e) => e.id)).toEqual(['dave-grohl', 'kurt-cobain']);
    expect(search(index, { kinds: ['genre'], decade: 1990 }).map((e) => e.id)).toEqual([
      'alternative-rock',
      'blues',
      'garage-rock',
      'grunge',
      'post-grunge',
      'punk-rock',
      'rock',
    ]);
    expect(search(index, { kinds: ['genre'], country: 'GB' }).map((e) => e.id)).toEqual(['punk-rock']);
  });
});

describe('validateData', () => {
  it('accepts consistent data', () => {
    expect(validateData(fixture)).toEqual([]);
  });

  it('reports unknown references and lineage cycles', () => {
    const broken = structuredClone(fixture);
    broken.genres[1]!.derivedFrom.push('post-grunge');
    broken.artists[0]!.members.push({ musician: 'nobody', roles: ['bass'], start: 1990 });
    const problems = validateData(broken);
    expect(problems).toContain('artists/nirvana: unknown member "nobody"');
    expect(problems.some((p) => p.startsWith('genre lineage cycle:') && p.includes('post-grunge'))).toBe(true);
  });
});

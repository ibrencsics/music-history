import { describe, expect, it } from 'vitest';
import { parseArtist, parseReleaseGroups, releaseCategory } from '../parse';
import artistJson from './artist.json';
import releaseGroupsJson from './release-groups.json';

describe('parseReleaseGroups', () => {
  it('categorises release groups and sorts them by date with undated last', () => {
    const releases = parseReleaseGroups(releaseGroupsJson['release-groups']);
    expect(releases.map((r) => [r.year, r.title, r.category])).toEqual([
      [1989, 'Bleach', 'studio'],
      [1989, 'Blew', 'ep'],
      [1991, 'Nevermind', 'studio'],
      [1992, "Hormoaning: Exclusive Australian '92 Tour EP", 'ep'],
      [1992, 'Incesticide', 'compilation'],
      [1993, 'In Utero', 'studio'],
      [1994, 'MTV Unplugged in New York', 'live'],
      [undefined, "Hormoaning: Exclusive Australian '92 Tour EP", 'ep'],
    ]);
  });

  it('treats compilation over live and unknown secondary types as other', () => {
    expect(releaseCategory('Album', ['Compilation', 'Live'])).toBe('compilation');
    expect(releaseCategory('Album', ['Soundtrack'])).toBe('other');
    expect(releaseCategory('Single')).toBe('other');
  });
});

describe('parseArtist', () => {
  const artist = parseArtist(artistJson);

  it('reads facts and the most used tags', () => {
    expect(artist).toMatchObject({ name: 'Nirvana', type: 'Group', country: 'US', beginArea: 'Aberdeen', begin: 1987, end: 1994 });
    expect(artist.tags[0]).toBe('alternative rock');
  });

  it('merges per-instrument relations into one member with roles and stints', () => {
    expect(artist.members.map((m) => [m.name, m.roles, m.periods])).toEqual([
      ['Krist Novoselic', ['accordion', 'other vocals'], [{ start: 1987, end: 1994 }]],
      ['Kurt Cobain', ['lead vocals'], [{ start: 1987, end: 1994 }]],
      ['Dave Grohl', ['background vocals', 'drums (drum set)'], [{ start: 1990, end: 1994 }]],
    ]);
  });
});

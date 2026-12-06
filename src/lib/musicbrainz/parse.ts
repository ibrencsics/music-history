/** Pure parsers for MusicBrainz JSON (https://musicbrainz.org/doc/MusicBrainz_API). */

export interface MbReleaseGroupJson {
  id: string;
  title: string;
  'first-release-date'?: string;
  'primary-type'?: string | null;
  'secondary-types'?: string[];
}

export interface MbReleaseGroupBrowseJson {
  'release-group-count': number;
  'release-group-offset': number;
  'release-groups': MbReleaseGroupJson[];
}

export type ReleaseCategory = 'studio' | 'ep' | 'live' | 'compilation' | 'other';

export interface Release {
  id: string;
  title: string;
  /** ISO date as published by MusicBrainz, possibly only a year or year-month. */
  date?: string;
  year?: number;
  category: ReleaseCategory;
}

export function releaseCategory(primary: string | null | undefined, secondary: string[] = []): ReleaseCategory {
  if (secondary.includes('Compilation')) return 'compilation';
  if (secondary.includes('Live')) return 'live';
  if (secondary.length) return 'other';
  if (primary === 'Album') return 'studio';
  if (primary === 'EP') return 'ep';
  return 'other';
}

/** Release groups sorted by date; undated ones go last. */
export function parseReleaseGroups(groups: MbReleaseGroupJson[]): Release[] {
  return groups
    .map((g) => {
      const date = g['first-release-date'] || undefined;
      return {
        id: g.id,
        title: g.title,
        date,
        year: date ? Number(date.slice(0, 4)) : undefined,
        category: releaseCategory(g['primary-type'], g['secondary-types']),
      };
    })
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.title.localeCompare(b.title));
}

interface MbRelationJson {
  type: string;
  direction: string;
  begin?: string | null;
  end?: string | null;
  ended?: boolean;
  attributes?: string[];
  artist?: { id: string; name: string; type?: string | null };
}

export interface MbArtistJson {
  id: string;
  name: string;
  type?: string | null;
  country?: string | null;
  disambiguation?: string;
  area?: { name: string } | null;
  'begin-area'?: { name: string } | null;
  'life-span'?: { begin?: string | null; end?: string | null; ended?: boolean };
  tags?: { name: string; count: number }[];
  relations?: MbRelationJson[];
}

export interface MbMember {
  id: string;
  name: string;
  roles: string[];
  periods: { start?: number; end?: number }[];
}

export interface MbArtist {
  id: string;
  name: string;
  type?: string;
  country?: string;
  area?: string;
  beginArea?: string;
  begin?: number;
  end?: number;
  tags: string[];
  members: MbMember[];
}

const yearOf = (date?: string | null) => (date ? Number(date.slice(0, 4)) : undefined);

/** Attributes that describe the membership rather than the instrument played. */
const NON_ROLES = new Set(['original', 'founder', 'minor']);

/**
 * MusicBrainz stores one "member of band" relation per instrument; this merges them per
 * person, collecting roles and distinct stints.
 */
export function parseMembers(relations: MbRelationJson[] = []): MbMember[] {
  const members = new Map<string, MbMember>();
  for (const rel of relations) {
    if (rel.type !== 'member of band' || rel.direction !== 'backward' || !rel.artist) continue;
    const member = members.get(rel.artist.id) ?? { id: rel.artist.id, name: rel.artist.name, roles: [], periods: [] };
    for (const attribute of rel.attributes ?? []) {
      if (!NON_ROLES.has(attribute) && !member.roles.includes(attribute)) member.roles.push(attribute);
    }
    const period = { start: yearOf(rel.begin), end: yearOf(rel.end) };
    if (!member.periods.some((p) => p.start === period.start && p.end === period.end)) member.periods.push(period);
    members.set(rel.artist.id, member);
  }
  return [...members.values()].sort(
    (a, b) => (Math.min(...a.periods.map((p) => p.start ?? Infinity)) - Math.min(...b.periods.map((p) => p.start ?? Infinity))) || a.name.localeCompare(b.name),
  );
}

export function parseArtist(json: MbArtistJson): MbArtist {
  return {
    id: json.id,
    name: json.name,
    type: json.type ?? undefined,
    country: json.country ?? undefined,
    area: json.area?.name,
    beginArea: json['begin-area']?.name,
    begin: yearOf(json['life-span']?.begin),
    end: yearOf(json['life-span']?.end),
    tags: [...(json.tags ?? [])]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 8)
      .map((t) => t.name),
    members: parseMembers(json.relations),
  };
}

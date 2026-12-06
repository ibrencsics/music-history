import { createThrottle, fetchJson } from '../http';
import {
  parseArtist,
  parseReleaseGroups,
  type MbArtist,
  type MbArtistJson,
  type MbReleaseGroupBrowseJson,
  type Release,
} from './parse';

const BASE = 'https://musicbrainz.org/ws/2';

/** MusicBrainz allows about one request per second per client. */
const throttle = createThrottle(1100);

const get = <T>(path: string) => fetchJson<T>(`${BASE}/${path}${path.includes('?') ? '&' : '?'}fmt=json`, { throttle });

/** Band/artist facts and members (from "member of band" relations). */
export async function getArtist(mbid: string): Promise<MbArtist> {
  return parseArtist(await get<MbArtistJson>(`artist/${mbid}?inc=artist-rels+tags`));
}

/**
 * Albums and EPs of an artist, restricted to MusicBrainz's "website default" release-group
 * status, which drops bootlegs and other unofficial releases.
 */
export async function getReleases(mbid: string, maxPages = 3): Promise<Release[]> {
  const groups: MbReleaseGroupBrowseJson['release-groups'] = [];
  for (let page = 0; page < maxPages; page++) {
    const json = await get<MbReleaseGroupBrowseJson>(
      `release-group?artist=${mbid}&type=album|ep&release-group-status=website-default&limit=100&offset=${page * 100}`,
    );
    groups.push(...json['release-groups']);
    if (groups.length >= json['release-group-count'] || !json['release-groups'].length) break;
  }
  return parseReleaseGroups(groups);
}

export const coverArtUrl = (releaseGroupId: string, size: 250 | 500 = 250) =>
  `https://coverartarchive.org/release-group/${releaseGroupId}/front-${size}`;

export const musicbrainzUrl = (kind: 'artist' | 'release-group', mbid: string) => `https://musicbrainz.org/${kind}/${mbid}`;

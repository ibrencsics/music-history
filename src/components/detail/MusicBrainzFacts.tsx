import { getArtist, musicbrainzUrl } from '@/lib/musicbrainz/client';
import { useAsync } from '@/lib/useAsync';
import PeriodChart from '../viz/PeriodChart';

export interface MusicBrainzFactsProps {
  mbid: string;
  color: string;
  /** Show MusicBrainz's member list (used when no members are curated). */
  showMembers: boolean;
}

/** Tags, origin and, optionally, members from MusicBrainz. */
export default function MusicBrainzFacts({ mbid, color, showMembers }: MusicBrainzFactsProps) {
  const state = useAsync(() => getArtist(mbid), mbid);

  if (state.status === 'loading') return <p className="muted small">Loading MusicBrainz data…</p>;
  if (state.status === 'error') return <p className="muted small">MusicBrainz data unavailable.</p>;

  const artist = state.value;
  const members = artist.members.filter((m) => m.periods.some((p) => p.start !== undefined));

  return (
    <section className="mb-facts">
      {artist.tags.length > 0 && (
        <>
          <h3 className="eyebrow">MusicBrainz tags</h3>
          <ul className="chips">
            {artist.tags.map((t) => (
              <li key={t}>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {showMembers && members.length > 0 && (
        <>
          <h3 className="eyebrow">Members (MusicBrainz)</h3>
          <PeriodChart
            rows={members.map((m) => ({
              id: m.id,
              label: m.name,
              href: musicbrainzUrl('artist', m.id),
              color,
              bars: m.periods
                .filter((p) => p.start !== undefined)
                .map((p) => ({ start: p.start!, end: p.end, label: m.roles.join(', ') })),
            }))}
            labelWidth={140}
          />
        </>
      )}
    </section>
  );
}

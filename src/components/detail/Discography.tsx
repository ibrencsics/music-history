import { scaleLinear } from 'd3-scale';
import { useMemo, useState } from 'react';
import { CURRENT_YEAR } from '@/lib/graph/periods';
import { coverArtUrl, getReleases, musicbrainzUrl } from '@/lib/musicbrainz/client';
import type { Release, ReleaseCategory } from '@/lib/musicbrainz/parse';
import { useAsync } from '@/lib/useAsync';
import { useElementWidth } from '@/lib/viz/useElementWidth';
import type { Period } from '@/lib/graph/types';

export interface DiscographyProps {
  mbid: string;
  active: Period[];
  color: string;
}

const CATEGORIES: { id: ReleaseCategory; label: string }[] = [
  { id: 'studio', label: 'Studio albums' },
  { id: 'ep', label: 'EPs' },
  { id: 'live', label: 'Live' },
  { id: 'compilation', label: 'Compilations' },
  { id: 'other', label: 'Other' },
];

/** Albums and EPs from MusicBrainz, as a timeline strip plus a cover grid. */
export default function Discography({ mbid, active, color }: DiscographyProps) {
  const state = useAsync(() => getReleases(mbid), mbid);
  const [shown, setShown] = useState<Set<ReleaseCategory>>(new Set(['studio', 'ep']));

  const releases = state.status === 'ready' ? state.value : [];
  const counts = useMemo(() => {
    const c = new Map<ReleaseCategory, number>();
    releases.forEach((r) => c.set(r.category, (c.get(r.category) ?? 0) + 1));
    return c;
  }, [releases]);
  const visible = releases.filter((r) => shown.has(r.category));

  const toggle = (id: ReleaseCategory) =>
    setShown((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="discography">
      {state.status === 'loading' && <p className="muted small">Loading discography from MusicBrainz…</p>}
      {state.status === 'error' && <p className="muted small">Could not load the discography from MusicBrainz ({state.error}).</p>}
      {state.status === 'ready' && (
        <>
          <div className="filter-row">
            {CATEGORIES.filter((c) => counts.get(c.id)).map((c) => (
              <label key={c.id} className="check">
                <input type="checkbox" checked={shown.has(c.id)} onChange={() => toggle(c.id)} />
                {c.label} <span className="muted">({counts.get(c.id)})</span>
              </label>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="muted small">No releases in the selected categories.</p>
          ) : (
            <>
              <ReleaseStrip releases={visible} active={active} color={color} />
              <ul className="cover-grid">
                {visible.map((r) => (
                  <li key={r.id}>
                    <a href={musicbrainzUrl('release-group', r.id)} title={`${r.title} on MusicBrainz`}>
                      <Cover id={r.id} title={r.title} />
                      <span className="cover-title">{r.title}</span>
                      <small>
                        {r.year ?? 'undated'} · {CATEGORIES.find((c) => c.id === r.category)?.label.replace(/s$/, '')}
                      </small>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="muted small">
            Source: <a href={musicbrainzUrl('artist', mbid)}>MusicBrainz</a>, covers from the Cover Art Archive.
          </p>
        </>
      )}
    </section>
  );
}

function Cover({ id, title }: { id: string; title: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="cover cover-missing" aria-hidden="true">
      ♪
    </span>
  ) : (
    <img className="cover" src={coverArtUrl(id)} alt={`Cover of ${title}`} loading="lazy" onError={() => setFailed(true)} />
  );
}

/** One dot per release along the years, on top of the artist's active periods. */
function ReleaseStrip({ releases, active, color }: { releases: Release[]; active: Period[]; color: string }) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ r: Release; x: number; y: number } | null>(null);
  const years = releases.flatMap((r) => (r.year ? [r.year] : []));
  const from = Math.min(...active.map((p) => p.start), ...years) - 1;
  const to = Math.max(...active.map((p) => p.end ?? CURRENT_YEAR), ...years) + 1;
  const x = scaleLinear().domain([from, to]).range([10, Math.max(width - 10, 20)]);
  const stack = new Map<number, number>();
  const dots = releases.flatMap((r) => {
    if (!r.year) return [];
    const level = stack.get(r.year) ?? 0;
    stack.set(r.year, level + 1);
    return [{ r, cx: x(r.year), cy: 34 - level * 9 }];
  });
  const height = 58;

  return (
    <div ref={ref} className="chart release-strip">
      {width > 0 && (
        <svg width={width} height={height}>
          {active.map((p, i) => (
            <rect key={i} x={x(p.start)} y={40} width={Math.max(x(p.end ?? CURRENT_YEAR) - x(p.start), 2)} height={4} rx={2} fill={color} opacity={0.5} />
          ))}
          <g className="chart-axis">
            {x.ticks(Math.max(2, Math.floor(width / 70))).filter(Number.isInteger).map((t) => (
              <text key={t} x={x(t)} y={56} textAnchor="middle">
                {t}
              </text>
            ))}
          </g>
          {dots.map(({ r, cx, cy }) => (
            <circle
              key={r.id}
              cx={cx}
              cy={cy}
              r={4}
              fill={r.category === 'studio' ? color : 'var(--bg)'}
              stroke={color}
              strokeWidth={1.5}
              onMouseEnter={() => setHover({ r, x: cx, y: cy })}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>
      )}
      {hover && (
        <div className="chart-tooltip" style={{ left: hover.x, top: hover.y - 8, transform: 'translate(-50%, -100%)' }}>
          <strong>{hover.r.title}</strong>
          <span>{hover.r.date ?? 'undated'}</span>
        </div>
      )}
    </div>
  );
}

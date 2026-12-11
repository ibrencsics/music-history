import { useEffect, useMemo, useState } from 'react';
import { search, type SearchEntry } from '@/lib/graph/search';
import type { EntityKind, Family } from '@/lib/graph/types';
import { entityHref } from '@/lib/links';

export interface SearchAppProps {
  index: SearchEntry[];
  /** Colour per `kind:id` key; artists use their primary genre's colour. */
  colors: Record<string, string>;
  style?: 'rock' | 'jazz';
}

const KINDS: { id: EntityKind; label: string }[] = [
  { id: 'genre', label: 'Genres' },
  { id: 'artist', label: 'Artists' },
  { id: 'musician', label: 'Musicians' },
  { id: 'anecdote', label: 'Anecdotes' },
];

const LIMIT = 200;

/** Client-side search over the build-time index, with filters mirrored in the URL. */
export default function SearchApp({ index, colors, style = 'rock' }: SearchAppProps) {
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<EntityKind[]>([]);
  const [family, setFamily] = useState<Family | ''>('');
  const [decade, setDecade] = useState<number | ''>('');
  const [country, setCountry] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get('q') ?? '');
    setKinds((params.get('kind')?.split(',').filter(Boolean) as EntityKind[]) ?? []);
    setFamily((params.get('family') as Family) ?? '');
    setDecade(params.get('decade') ? Number(params.get('decade')) : '');
    setCountry(params.get('country') ?? '');
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (kinds.length) params.set('kind', kinds.join(','));
    if (family) params.set('family', family);
    if (decade !== '') params.set('decade', String(decade));
    if (country) params.set('country', country);
    const qs = params.toString();
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, [ready, query, kinds, family, decade, country]);

  const families = useMemo(() => [...new Set(index.flatMap((e) => e.families))].sort(), [index]);
  const decades = useMemo(() => [...new Set(index.flatMap((e) => e.decades))].sort((a, b) => a - b), [index]);
  const countries = useMemo(() => [...new Set(index.flatMap((e) => e.countries))].sort(), [index]);

  const results = useMemo(
    () =>
      search(index, {
        query,
        kinds,
        family: family || undefined,
        decade: decade === '' ? undefined : decade,
        country: country || undefined,
      }),
    [index, query, kinds, family, decade, country],
  );

  const toggleKind = (kind: EntityKind) => setKinds((current) => (current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind]));
  const filtered = query || kinds.length || family || decade !== '' || country;

  return (
    <div className="search-app">
      <div className="search-controls">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Genre, band, musician, city, instrument…"
          aria-label="Search"
          autoFocus
        />
        <div className="filter-row">
          {KINDS.map((k) => (
            <label key={k.id} className="check">
              <input type="checkbox" checked={kinds.includes(k.id)} onChange={() => toggleKind(k.id)} />
              {k.label}
            </label>
          ))}
        </div>
        <div className="filter-row">
          <label>
            Family{' '}
            <select value={family} onChange={(e) => setFamily(e.target.value as Family | '')}>
              <option value="">any</option>
              {families.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <label>
            Decade{' '}
            <select value={decade} onChange={(e) => setDecade(e.target.value ? Number(e.target.value) : '')}>
              <option value="">any</option>
              {decades.map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
          </label>
          <label>
            Country / region{' '}
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">any</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setKinds([]);
                setFamily('');
                setDecade('');
                setCountry('');
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <p className="muted small">
        {results.length} result{results.length === 1 ? '' : 's'}
        {results.length > LIMIT ? `, showing the first ${LIMIT}` : ''}
      </p>
      <ul className="search-results">
        {results.slice(0, LIMIT).map((e) => (
          <li key={`${e.kind}:${e.id}`}>
            <span className={`kind-badge kind-${e.kind}`}>{e.kind}</span>
            <div>
              <a href={entityHref(e.kind, e.id, style)}>
                {colors[`${e.kind}:${e.id}`] && <span className="swatch" style={{ background: colors[`${e.kind}:${e.id}`] }} />}
                {e.name}
              </a>
              {e.summary && <p>{e.summary}</p>}
              <small className="muted">
                {[e.decades.length ? `${e.decades[0]}s${e.decades.length > 1 ? `–${e.decades.at(-1)}s` : ''}` : '', e.countries.join(', ')]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

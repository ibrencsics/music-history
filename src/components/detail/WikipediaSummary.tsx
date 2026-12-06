import { getSummary, wikipediaUrl } from '@/lib/wikipedia/client';
import { useAsync } from '@/lib/useAsync';

export interface WikipediaSummaryProps {
  title: string;
}

/** Lead paragraph and image from English Wikipedia, loaded live in the browser. */
export default function WikipediaSummary({ title }: WikipediaSummaryProps) {
  const state = useAsync(() => getSummary(title), title);

  return (
    <section className="live-box wikipedia">
      <h3 className="eyebrow">From Wikipedia</h3>
      {state.status === 'loading' && <p className="muted small">Loading summary…</p>}
      {state.status === 'error' && (
        <p className="muted small">
          Could not load the summary. <a href={wikipediaUrl(title)}>Open on Wikipedia</a>
        </p>
      )}
      {state.status === 'ready' && (
        <>
          {state.value.thumbnail && <img src={state.value.thumbnail} alt="" loading="lazy" />}
          {state.value.description && <p className="muted small">{state.value.description}</p>}
          <p className="small">{state.value.extract}</p>
          <a className="small" href={state.value.url}>
            Read more on Wikipedia →
          </a>
        </>
      )}
    </section>
  );
}

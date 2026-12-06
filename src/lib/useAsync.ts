import { useEffect, useState } from 'react';

export type Async<T> = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; value: T };

/** Runs a promise-returning loader on mount (and when `key` changes), tracking its state. */
export function useAsync<T>(load: () => Promise<T>, key: string): Async<T> {
  const [state, setState] = useState<Async<T>>({ status: 'loading' });
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    load().then(
      (value) => !cancelled && setState({ status: 'ready', value }),
      (error: unknown) => !cancelled && setState({ status: 'error', error: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state;
}

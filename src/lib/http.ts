/**
 * Small JSON fetch helper for the live data sources: de-duplicates concurrent requests,
 * caches results in memory and in sessionStorage, and can throttle a host (MusicBrainz asks
 * for at most one request per second).
 */

const memory = new Map<string, Promise<unknown>>();

function readSession(key: string): unknown {
  try {
    const raw = globalThis.sessionStorage?.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function writeSession(key: string, value: unknown) {
  try {
    globalThis.sessionStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable; the in-memory cache still applies.
  }
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    url: string,
  ) {
    super(`HTTP ${status} for ${url}`);
  }
}

/** Runs tasks one at a time with at least `intervalMs` between their starts. */
export function createThrottle(intervalMs: number) {
  let last = 0;
  let chain: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = chain.then(async () => {
      const wait = last + intervalMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      last = Date.now();
      return task();
    });
    chain = run.catch(() => undefined);
    return run;
  };
}

export interface FetchJsonOptions {
  headers?: Record<string, string>;
  throttle?: ReturnType<typeof createThrottle>;
  /** Retries for 429/503 responses, with a growing delay. */
  retries?: number;
}

export function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const cached = memory.get(url);
  if (cached) return cached as Promise<T>;
  const key = `music-history:${url}`;
  const stored = readSession(key);
  if (stored !== undefined) return Promise.resolve(stored as T);

  const { headers, throttle = (task) => task(), retries = 2 } = options;
  const attempt = async (left: number): Promise<T> => {
    const response = await throttle(() => fetch(url, { headers: { Accept: 'application/json', ...headers } }));
    if ((response.status === 503 || response.status === 429) && left > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1500 * (retries - left + 1)));
      return attempt(left - 1);
    }
    if (!response.ok) throw new HttpError(response.status, url);
    return (await response.json()) as T;
  };

  const request = attempt(retries).then(
    (value) => {
      writeSession(key, value);
      return value;
    },
    (error: unknown) => {
      memory.delete(url);
      throw error;
    },
  );
  memory.set(url, request);
  return request;
}

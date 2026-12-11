import type { MusicData } from '../graph/types';

/** Detail routes are shared, so Jazz ids must not collide with Rock/Metal ids. */
export function validateJazzIds(jazz: MusicData, rock: MusicData): string[] {
  const problems: string[] = [];
  for (const kind of ['genres', 'artists', 'musicians', 'anecdotes'] as const) {
    const rockIds = new Set(rock[kind].map((item) => item.id));
    for (const item of jazz[kind]) {
      if (!item.id.startsWith('jazz-')) problems.push(`${kind}/${item.id}: Jazz ids must start with "jazz-"`);
      if (rockIds.has(item.id)) problems.push(`${kind}/${item.id}: id already used by Rock/Metal`);
    }
  }
  return problems;
}

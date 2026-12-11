import type { MusicData } from '../graph/types';

export function rockOverview(data: MusicData, artistCounts: Record<string, number>) {
  const rockGenres = data.genres.filter((genre) => genre.family === 'rock');
  const busiest = [...data.genres].sort((a, b) => (artistCounts[b.id] ?? 0) - (artistCounts[a.id] ?? 0)).slice(0, 8);
  return { rockGenres, busiest };
}

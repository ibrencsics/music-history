import { interpolateSinebow } from 'd3-scale-chromatic';
import { timelineLanes } from '../graph/lineage';
import type { Family, Genre } from '../graph/types';

/**
 * Genre colours follow the timeline's lineage order: hue rotates along the depth-first walk,
 * so related genres get related colours in every view.
 */
export function genreColors(genres: Genre[]): Record<string, string> {
  const lanes = timelineLanes(genres);
  const count = Math.max(lanes.size, 1);
  const colors: Record<string, string> = {};
  for (const [id, lane] of lanes) colors[id] = interpolateSinebow(0.05 + (0.9 * lane) / count);
  return colors;
}

/** Fixed colours per genre family, for legends and family filters. */
export const FAMILY_COLORS: Record<Family, string> = {
  rock: '#d55e00',
  metal: '#333333',
  pop: '#cc79a7',
  blues: '#0072b2',
  folk: '#009e73',
  country: '#e69f00',
  soul: '#56b4e9',
  jazz: '#8172b3',
  classical: '#937860',
  electronic: '#17becf',
  'hip-hop': '#7f7f7f',
};

export const familyColor = (family: Family) => FAMILY_COLORS[family];

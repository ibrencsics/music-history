export const jazzPages = ['timeline', 'network', 'hierarchy', 'genres', 'artists', 'musicians', 'anecdotes', 'search'] as const;
export type JazzPage = 'home' | (typeof jazzPages)[number];

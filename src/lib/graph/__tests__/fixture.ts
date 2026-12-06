import type { Artist, Genre, MusicData } from '../types';

const genre = (id: string, start: number, extra: Partial<Genre> = {}): Genre => ({
  id,
  name: id.replace(/-/g, ' '),
  summary: '',
  family: 'rock',
  parents: [],
  derivedFrom: [],
  influencedBy: [],
  period: { start },
  origin: [],
  ...extra,
});

const artist = (id: string, genres: string[], start: number, extra: Partial<Artist> = {}): Artist => ({
  id,
  name: id.replace(/-/g, ' '),
  summary: '',
  kind: 'band',
  genres,
  active: [{ start }],
  country: 'US',
  importance: 3,
  influencedBy: [],
  members: [],
  ...extra,
});

/** A small slice of rock history: blues → rock → (punk, alternative → grunge → post-grunge). */
export const fixture: MusicData = {
  genres: [
    genre('blues', 1900, { family: 'blues', origin: ['US'] }),
    genre('rock', 1955, { derivedFrom: ['blues'] }),
    genre('punk-rock', 1974, { parents: ['rock'], derivedFrom: ['garage-rock'], origin: ['US', 'GB'] }),
    genre('garage-rock', 1962, { parents: ['rock'] }),
    genre('alternative-rock', 1980, { parents: ['rock'], derivedFrom: ['punk-rock'] }),
    genre('grunge', 1986, {
      parents: ['alternative-rock'],
      derivedFrom: ['punk-rock'],
      influencedBy: ['garage-rock'],
      period: { start: 1986, end: 1997 },
      origin: ['US'],
    }),
    genre('post-grunge', 1993, { parents: ['alternative-rock'], derivedFrom: ['grunge'] }),
  ],
  artists: [
    artist('nirvana', ['grunge'], 1987, {
      importance: 5,
      active: [{ start: 1987, end: 1994 }],
      influencedBy: ['pixies'],
      members: [
        { musician: 'dave-grohl', roles: ['drums'], start: 1990, end: 1994 },
        { musician: 'kurt-cobain', roles: ['vocals', 'guitar'], start: 1987, end: 1994 },
      ],
    }),
    artist('pixies', ['alternative-rock'], 1986, { importance: 4 }),
    artist('soundgarden', ['grunge', 'alternative-rock'], 1984, { importance: 4 }),
    artist('foo-fighters', ['post-grunge', 'alternative-rock'], 1994, {
      members: [{ musician: 'dave-grohl', roles: ['vocals', 'guitar'], start: 1994 }],
    }),
  ],
  musicians: [
    { id: 'dave-grohl', name: 'Dave Grohl', summary: '', instruments: ['drums', 'guitar'] },
    { id: 'kurt-cobain', name: 'Kurt Cobain', summary: '', instruments: ['guitar'] },
  ],
  anecdotes: [
    { id: 'smells', title: 'Teen spirit deodorant', year: 1991, genres: [], artists: ['nirvana'], musicians: ['kurt-cobain'] },
    { id: 'undated', title: 'Seattle rain', genres: ['grunge'], artists: [], musicians: [] },
    { id: 'early', title: 'Sub Pop singles club', year: 1988, genres: ['grunge'], artists: [], musicians: [] },
  ],
};

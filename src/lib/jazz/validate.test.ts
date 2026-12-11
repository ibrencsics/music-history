import { describe, expect, it } from 'vitest';
import { fixture } from '../graph/__tests__/fixture';
import type { MusicData } from '../graph/types';
import { validateJazzIds } from './validate';

const empty = (): MusicData => ({ genres: [], artists: [], musicians: [], anecdotes: [] });

describe('Jazz collection ids', () => {
  it('requires scoped ids and rejects collisions within the same entity kind', () => {
    const jazz = empty();
    jazz.genres.push({ ...fixture.genres[0]!, id: 'blues' });
    jazz.artists.push({ ...fixture.artists[0]!, id: 'jazz-player' });
    const rock = empty();
    rock.genres.push({ ...fixture.genres[0]!, id: 'blues' });
    rock.artists.push({ ...fixture.artists[0]!, id: 'jazz-player' });
    expect(validateJazzIds(jazz, rock)).toEqual([
      'genres/blues: Jazz ids must start with "jazz-"',
      'genres/blues: id already used by Rock/Metal',
      'artists/jazz-player: id already used by Rock/Metal',
    ]);
  });

  it('allows the same scoped id for different entity kinds', () => {
    const jazz = empty();
    jazz.musicians.push({ id: 'jazz-player', name: 'Player', summary: '', instruments: [] });
    const rock = empty();
    rock.artists.push({ ...fixture.artists[0]!, id: 'jazz-player' });
    expect(validateJazzIds(jazz, rock)).toEqual([]);
  });
});

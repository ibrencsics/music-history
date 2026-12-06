import { describe, expect, it } from 'vitest';
import { parseSummary, wikipediaUrl } from '../client';
import summaryJson from './summary.json';

describe('wikipedia', () => {
  it('parses a page summary', () => {
    const summary = parseSummary(summaryJson);
    expect(summary.title).toBe('Nirvana (band)');
    expect(summary.extract).toMatch(/^Nirvana was an American rock band/);
    expect(summary.thumbnail).toMatch(/^https:\/\/[a-z]+\.wikimedia\.org\/.*Nirvana_around_1992\.jpg/);
    expect(summary.url).toBe('https://en.wikipedia.org/wiki/Nirvana_(band)');
    expect(summary.disambiguation).toBe(false);
  });

  it('builds page URLs from titles', () => {
    expect(wikipediaUrl('Pearl Jam')).toBe('https://en.wikipedia.org/wiki/Pearl_Jam');
  });
});

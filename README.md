# music history

An interactive history of popular music, exploring **Rock/Metal** and **Jazz** separately: how genres developed from one another, who
shaped them, and how bands and musicians connect. Static site, no backend.

**[View the live site](https://ibrencsics.github.io/music-history/)**

- **Timeline**: genres as lanes over the decades, ordered by lineage, with derivation arrows. Hover a genre to
  trace its ancestors and descendants.
- **Network**: force-directed graph of genres and artists, optionally placed by year, with a "play history" slider.
- **Hierarchy**: zoomable sunburst or collapsible tree of genres and subgenres.
- **Genre, artist and musician pages**: lineage diagram, key artists over time, member timelines, discography with
  cover art, influences, anecdotes and Wikipedia summaries.
- **Search** across everything, filtered by kind, genre family, decade and country.

## Data

Curated content lives in [`src/content/`](src/content) as Markdown files with YAML front matter, one file per entity.
Rock/Metal and its historical roots live in [`src/content/rock/`](src/content/rock); Jazz has its own independent
collections in [`src/content/jazz/`](src/content/jazz). Each style contains the folders listed below, and Jazz
references point only to other Jazz entries.
Jazz ids must begin with `jazz-` and must not collide with a Rock/Metal id of the same entity kind, because detail
page routes are shared. The build checks these constraints.
The file name is the id used to link entities to each other. Schemas are in
[`src/content.config.ts`](src/content.config.ts).

Style-specific overview pages live in [`src/pages/rock/`](src/pages/rock) and [`src/pages/jazz/`](src/pages/jazz),
with supporting style-specific logic in [`src/lib/rock/`](src/lib/rock) and [`src/lib/jazz/`](src/lib/jazz).
Shared graph logic and entity detail pages remain outside the style folders. Rock/Metal overview URLs use `/rock/`.

| Folder       | Front matter                                                                                     | Body                 |
| ------------ | ------------------------------------------------------------------------------------------------ | -------------------- |
| `genres/`    | `name`, `family`, `summary`, `period {start, end?}`, `origin`, `parents`, `derivedFrom`, `influencedBy`, `wikipedia` | History              |
| `artists/`   | `name`, `kind` (band/solo), `summary`, `genres` (first = primary), `active`, `country`, `city`, `importance` (1–5), `influencedBy`, `members`, `musicbrainzId`, `wikipedia` | History, notes       |
| `musicians/` | `name`, `summary`, `born`, `died`, `instruments`, `wikipedia`                                    | Notes                |
| `anecdotes/` | `title`, `year`, `genres`, `artists`, `musicians`, `sources`                                     | The story            |

Genre relations:

- `parents`: subgenre-of hierarchy (the first parent places the genre in the hierarchy view).
- `derivedFrom`: genres it developed out of; the first one is its main origin and places it in the timeline.
- `influencedBy`: looser influences, drawn dotted and ignored for lineage.

Band memberships are recorded on the artist (`members: [{ musician, roles, start, end? }]`, one entry per stint);
musician pages derive their bands from them. The build fails on unknown ids or lineage cycles
([`src/lib/graph/validate.ts`](src/lib/graph/validate.ts)).

Blues, Pop, Techno and Classical are listed as forthcoming; their datasets and views have not yet been curated.
The Jazz collections, page routes and navigation provide a starting point for adding another independent major style.

### Live data

Like the Eurostat charts in `nonews`, the browser queries public, CORS-enabled APIs directly:

- [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API): discography (official albums and EPs), tags, and members
  when none are curated. Requests are throttled to one per second and cached in `sessionStorage`.
- [Wikipedia REST API](https://en.wikipedia.org/api/rest_v1/): page summaries for genres, artists and musicians.
- [Cover Art Archive](https://coverartarchive.org/): album covers.

## Development

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # unit tests
npm run check    # Astro type check
npm run build    # static site in dist/
```

Pushing to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`).

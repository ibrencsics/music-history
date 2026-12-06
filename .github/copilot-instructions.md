# music history

Static site visualising the history of popular music (v1: rock): genre lineage over time, the artists and musicians
of each genre, and curated anecdotes. No backend: curated data is Markdown in the repo; live details come from
CORS-enabled public APIs in the browser.

## Stack
- Astro 7 (static output) with React 19 islands
- D3 modules (`d3-scale`, `d3-shape`, `d3-force`, `d3-hierarchy`, `d3-zoom`, …) computing layouts; React renders SVG
- TypeScript (strict), Vitest for unit tests
- Deployed to GitHub Pages (`.github/workflows/deploy.yml`)

## Structure
- `src/content/{genres,artists,musicians,anecdotes}/*.md` – curated data; schemas in `src/content.config.ts`
- `src/lib/graph/` – plain data model (`types.ts`) and pure functions: lineage edges, ancestors/descendants, timeline
  lanes, hierarchy forest, network, relations, search index, validation. Unit-tested with `__tests__/fixture.ts`
- `src/lib/data.ts` – loads collections into the data model (fails the build on validation problems); `loadSite()`
  adds colours and lookups
- `src/lib/musicbrainz/`, `src/lib/wikipedia/` – live API clients; parsers are pure and tested with trimmed real responses
- `src/lib/http.ts` – cached, de-duplicated, throttled JSON fetch
- `src/components/views/` – overview islands (timeline, network, hierarchy)
- `src/components/detail/` – live-data islands on detail pages; `src/components/viz/` – reusable charts
- `src/pages/` – overview pages and `genres|artists|musicians/[id].astro` detail pages

## Conventions
- Keep data logic in `src/lib/graph` as pure functions over `MusicData`; islands receive plain serializable props.
- Genre colours come from `genreColors()` (hue follows timeline lineage order) so every view agrees.
- Build internal links with `href()`/`entityHref()` from `src/lib/links.ts` so the GitHub Pages base path works.
- Respect MusicBrainz's 1 request/second limit: always go through `src/lib/musicbrainz/client.ts`.

## Commands
- `npm run dev` – dev server
- `npm test` – unit tests
- `npm run check && npx tsc --noEmit` – type checks
- `npm run build` – static build into `dist/`

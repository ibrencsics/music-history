import { scaleLinear } from 'd3-scale';
import { select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { lineageEdges, primaryPredecessor, timelineLanes } from '@/lib/graph/lineage';
import { CURRENT_YEAR, formatPeriod, periodEnd } from '@/lib/graph/periods';
import type { Family, Genre } from '@/lib/graph/types';
import { genreHref } from '@/lib/links';
import { useElementWidth } from '@/lib/viz/useElementWidth';
import Figure from '../viz/Figure';

export interface GenreTimelineProps {
  genres: Genre[];
  colors: Record<string, string>;
  artistCounts: Record<string, number>;
  /** Initially visible years. */
  initialDomain?: [number, number];
}

const LANE = 22;
const BAR = 10;
const MARGIN = { top: 28, right: 16, bottom: 28, left: 8 };
const FULL_DOMAIN: [number, number] = [1890, CURRENT_YEAR + 2];
const CHAR_WIDTH = 6.4;

export default function GenreTimeline({ genres, colors, artistCounts, initialDomain = [1938, CURRENT_YEAR + 2] }: GenreTimelineProps) {
  const families = useMemo(() => [...new Set(genres.map((g) => g.family))].sort() as Family[], [genres]);
  const [hiddenFamilies, setHiddenFamilies] = useState<Set<Family>>(new Set());
  const [showInfluences, setShowInfluences] = useState(false);
  const [allEdges, setAllEdges] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const visible = useMemo(() => genres.filter((g) => !hiddenFamilies.has(g.family)), [genres, hiddenFamilies]);
  const lanes = useMemo(() => timelineLanes(visible), [visible]);
  const byId = useMemo(() => new Map(visible.map((g) => [g.id, g])), [visible]);
  const edges = useMemo(() => lineageEdges(visible).filter((e) => byId.has(e.source)), [visible, byId]);

  const height = MARGIN.top + lanes.size * LANE + MARGIN.bottom;
  const innerWidth = Math.max(width - MARGIN.left - MARGIN.right, 100);

  // The base scale maps the initial domain onto the width; zooming rescales it.
  const baseX = useMemo(() => scaleLinear().domain(initialDomain).range([0, innerWidth]), [initialDomain, innerWidth]);
  const x = useMemo(() => transform.rescaleX(baseX), [transform, baseX]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !width) return;
    const behavior = d3Zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.6, 16])
      .translateExtent([
        [baseX(FULL_DOMAIN[0]), 0],
        [baseX(FULL_DOMAIN[1]), height],
      ])
      .extent([
        [0, 0],
        [innerWidth, height],
      ])
      // Plain wheel scrolls the page; zoom needs Ctrl/⌘ (or a pinch, which browsers report as Ctrl+wheel).
      .filter((event: Event) => (event.type === 'wheel' ? (event as WheelEvent).ctrlKey || (event as WheelEvent).metaKey : !(event as MouseEvent).button))
      .on('zoom', (event: { transform: ZoomTransform }) => setTransform(event.transform));
    zoomRef.current = behavior;
    select(svg).call(behavior);
    return () => {
      select(svg).on('.zoom', null);
    };
  }, [width, innerWidth, height, baseX]);

  const zoomBy = (factor: number) => svgRef.current && zoomRef.current && select(svgRef.current).call(zoomRef.current.scaleBy, factor);
  const resetZoom = () => svgRef.current && zoomRef.current && select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);

  const focus = hovered ?? pinned;
  const highlighted = useMemo(() => {
    if (!focus) return null;
    const connected = new Set([focus]);
    edges.forEach((e) => {
      if (e.kind === 'influence' && !showInfluences) return;
      if (e.source === focus) connected.add(e.target);
      if (e.target === focus) connected.add(e.source);
    });
    return connected;
  }, [focus, edges, showInfluences]);

  const laneY = (id: string) => MARGIN.top + (lanes.get(id) ?? 0) * LANE + LANE / 2;
  const ticks = x.ticks(Math.max(2, Math.floor(innerWidth / 70)));
  const focused = focus ? byId.get(focus) : undefined;

  const toggleFamily = (family: Family) =>
    setHiddenFamilies((current) => {
      const next = new Set(current);
      if (next.has(family)) next.delete(family);
      else next.add(family);
      return next;
    });

  const controls = (
    <div className="controls controls-grid">
      <fieldset className="controls-fieldset">
        <legend>Genre families</legend>
        {families.map((family) => (
          <label key={family} className="check">
            <input type="checkbox" checked={!hiddenFamilies.has(family)} onChange={() => toggleFamily(family)} />
            {family}
          </label>
        ))}
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={showInfluences} onChange={(e) => setShowInfluences(e.target.checked)} />
        Show looser influences
      </label>
      <label className="check">
        <input type="checkbox" checked={allEdges} onChange={(e) => setAllEdges(e.target.checked)} />
        Show all derivations (not only main origins)
      </label>
      <div className="button-row">
        <button type="button" onClick={() => zoomBy(1.5)} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={() => zoomBy(1 / 1.5)} aria-label="Zoom out">
          −
        </button>
        <button type="button" onClick={resetZoom}>
          Reset
        </button>
      </div>
      {focused ? (
        <div className="focus-card">
          <strong>{focused.name}</strong>
          <span className="muted">
            {formatPeriod(focused.period)} · {artistCounts[focused.id] ?? 0} artists
          </span>
          <p>{focused.summary}</p>
          <a href={genreHref(focused.id)}>Open genre →</a>
        </div>
      ) : (
        <p className="muted small">Hover a genre to trace where it came from and what it led to. Click to pin it.</p>
      )}
    </div>
  );

  return (
    <Figure
      title="Genre timeline"
      controls={controls}
      caption={
        <p>
          Each lane is a genre, drawn from its emergence to the end of its main era; genres that are still active fade
          out towards the present and end in an arrow. Lanes follow lineage: each genre sits below the one it mainly
          developed from, linked by a curve. Hover a genre to see all its derivations. Drag to pan; Ctrl/⌘ + scroll or the
          buttons to zoom.
        </p>
      }
    >
      <div ref={ref} className="chart timeline-chart">
        {width > 0 && (
          <svg ref={svgRef} width={width} height={height} className="zoomable" onClick={() => setPinned(null)}>
            <defs>
              <clipPath id="timeline-clip">
                <rect x={0} y={0} width={innerWidth} height={height} />
              </clipPath>
              <marker id="timeline-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="context-stroke" />
              </marker>
            </defs>
            <g transform={`translate(${MARGIN.left},0)`}>
              <g className="chart-grid">
                {ticks.map((t) => (
                  <line key={t} x1={x(t)} x2={x(t)} y1={MARGIN.top - 6} y2={height - MARGIN.bottom + 6} />
                ))}
              </g>
              <g className="chart-axis">
                {ticks.map((t) => (
                  <g key={t}>
                    <text x={x(t)} y={MARGIN.top - 12} textAnchor="middle">
                      {t}
                    </text>
                    <text x={x(t)} y={height - MARGIN.bottom + 20} textAnchor="middle">
                      {t}
                    </text>
                  </g>
                ))}
              </g>
              <g clipPath="url(#timeline-clip)">
                <g className="timeline-edges">
                  {edges
                    .filter((e) => {
                      if (e.kind === 'influence' && !showInfluences) return false;
                      // Without a focus, only main origins are drawn; the lane order already implies them.
                      if (highlighted) return e.source === focus || e.target === focus;
                      return allEdges || primaryPredecessor(byId.get(e.target)!) === e.source;
                    })
                    .map((e) => {
                      const source = byId.get(e.source)!;
                      const target = byId.get(e.target)!;
                      const x1 = x(Math.max(target.period.start, source.period.start));
                      const y0 = laneY(source.id);
                      const y1 = laneY(target.id);
                      const bend = Math.min(40, Math.abs(y1 - y0) / 2 + 8);
                      const active = !highlighted || e.source === focus || e.target === focus;
                      return (
                        <path
                          key={`${e.source}-${e.target}`}
                          d={`M${x1 - bend},${y0} C${x1 - bend / 3},${y0} ${x1 - bend},${y1} ${x1 - 1},${y1}`}
                          className={`timeline-edge edge-${e.kind}`}
                          stroke={e.kind === 'influence' ? undefined : colors[source.id]}
                          markerEnd="url(#timeline-arrow)"
                          opacity={active ? (highlighted ? 0.95 : 0.5) : 0.06}
                        />
                      );
                    })}
                </g>
                {visible.map((g) => {
                  const y = laneY(g.id);
                  const x0 = x(g.period.start);
                  const x1 = x(periodEnd(g.period));
                  const dim = highlighted && !highlighted.has(g.id);
                  const ongoing = g.period.end === undefined;
                  const label = g.name;
                  const labelWidth = label.length * CHAR_WIDTH;
                  const labelLeft = x0 - 6 - labelWidth >= 0;
                  return (
                    <g
                      key={g.id}
                      className="timeline-genre"
                      opacity={dim ? 0.15 : 1}
                      onMouseEnter={() => setHovered(g.id)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (pinned === g.id) window.location.href = genreHref(g.id);
                        else setPinned(g.id);
                      }}
                    >
                      <rect x={0} y={y - LANE / 2} width={innerWidth} height={LANE} fill="transparent" />
                      {ongoing && (
                        <defs>
                          <linearGradient id={`fade-${g.id}`} gradientUnits="userSpaceOnUse" x1={x0} x2={x1} y1={0} y2={0}>
                            <stop offset={0} stopColor={colors[g.id]} />
                            <stop offset={Math.min(1, Math.max(0, (x(g.period.start + 15) - x0) / Math.max(x1 - x0, 1)))} stopColor={colors[g.id]} />
                            <stop offset={1} stopColor={colors[g.id]} stopOpacity={0.25} />
                          </linearGradient>
                        </defs>
                      )}
                      <rect
                        x={x0}
                        y={y - BAR / 2}
                        width={Math.max(x1 - x0, 2)}
                        height={BAR}
                        rx={BAR / 2}
                        fill={ongoing ? `url(#fade-${g.id})` : colors[g.id]}
                      />
                      {ongoing && <path d={`M${x1},${y - BAR / 2 - 2} L${x1 + 8},${y} L${x1},${y + BAR / 2 + 2} z`} fill={colors[g.id]} fillOpacity={0.35} />}
                      <text
                        className="timeline-label"
                        x={labelLeft ? x0 - 6 : Math.max(x0, 0) + 6}
                        y={y + 4}
                        textAnchor={labelLeft ? 'end' : 'start'}
                        fontWeight={focus === g.id ? 700 : 500}
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
        )}
      </div>
    </Figure>
  );
}

import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { scaleLinear } from 'd3-scale';
import { select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { neighbourhood, type Network, type NetworkLinkKind, type NetworkNode } from '@/lib/graph/network';
import { CURRENT_YEAR } from '@/lib/graph/periods';
import { entityHref } from '@/lib/links';
import { useElementWidth } from '@/lib/viz/useElementWidth';
import Figure from '../viz/Figure';

export interface GenreNetworkProps {
  network: Network;
  colors: Record<string, string>;
  startYear?: number;
  replayYear?: number;
}

type SimNode = NetworkNode & SimulationNodeDatum;
type SimLink = SimulationLinkDatum<SimNode> & { kind: NetworkLinkKind };

const HEIGHT = 760;
const MIN_YEAR = 1900;

const LINK_KINDS: { kind: NetworkLinkKind; label: string }[] = [
  { kind: 'parent', label: 'Subgenre of' },
  { kind: 'derived', label: 'Developed from' },
  { kind: 'influence', label: 'Influenced by (genres)' },
  { kind: 'plays', label: 'Artist plays genre' },
  { kind: 'artist-influence', label: 'Artist influenced artist' },
];

const radius = (n: NetworkNode) => (n.kind === 'genre' ? 5 + Math.sqrt(n.weight) * 2.2 : 2.5 + n.weight * 0.9);

export default function GenreNetwork({ network, colors, startYear = MIN_YEAR + 30, replayYear = 1950 }: GenreNetworkProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simRef = useRef<Simulation<SimNode, SimLink> | null>(null);

  const [showArtists, setShowArtists] = useState(false);
  const [minImportance, setMinImportance] = useState(4);
  const [kinds, setKinds] = useState<Set<NetworkLinkKind>>(new Set(['parent', 'derived', 'plays', 'artist-influence']));
  const [timeAnchored, setTimeAnchored] = useState(true);
  const [year, setYear] = useState(CURRENT_YEAR);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
  const [, setFrame] = useState(0);

  const nodes = useMemo<SimNode[]>(
    () =>
      network.nodes
        .filter((n) => n.kind === 'genre' || (showArtists && n.weight >= minImportance))
        .map((n) => ({ ...n })),
    [network, showArtists, minImportance],
  );
  const nodeIds = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const links = useMemo(
    () => network.links.filter((l) => kinds.has(l.kind) && nodeIds.has(l.source) && nodeIds.has(l.target)),
    [network, kinds, nodeIds],
  );

  const timeX = useMemo(() => scaleLinear().domain([startYear, CURRENT_YEAR]).range([60, Math.max(width, 400) - 60]).clamp(true), [width, startYear]);

  // (Re)start the simulation when the node or link set changes; positions update on each tick.
  useEffect(() => {
    if (!width) return;
    const simLinks: SimLink[] = links.map((l) => ({ source: l.source, target: l.target, kind: l.kind }));
    const simulation = forceSimulation<SimNode>(nodes)
      .force(
        'link',
        forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance((l) => (l.kind === 'plays' ? 28 : 46))
          .strength((l) => (l.kind === 'influence' || l.kind === 'artist-influence' ? 0.03 : timeAnchored ? 0.15 : 0.35)),
      )
      .force('charge', forceManyBody<SimNode>().strength((d) => (d.kind === 'genre' ? -240 : -50)))
      .force('collide', forceCollide<SimNode>((d) => radius(d) + (d.kind === 'genre' ? 8 : 3)))
      .force('x', timeAnchored ? forceX<SimNode>((d) => timeX(d.year)).strength(0.8) : forceX<SimNode>(width / 2).strength(0.04))
      .force('y', forceY<SimNode>(HEIGHT / 2).strength(timeAnchored ? 0.035 : 0.05));
    let raf = 0;
    simulation.on('tick', () => {
      // Keep nodes inside the canvas vertically; horizontal overflow is reachable by panning.
      for (const n of nodes) n.y = Math.max(28, Math.min(HEIGHT - 12, n.y ?? HEIGHT / 2));
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), setFrame((f) => f + 1)));
    });
    simRef.current = simulation;
    return () => {
      simulation.stop();
      cancelAnimationFrame(raf);
    };
  }, [nodes, links, timeAnchored, timeX, width]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !width) return;
    const behavior = d3Zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 6])
      .filter((event: Event) => (event.type === 'wheel' ? (event as WheelEvent).ctrlKey || (event as WheelEvent).metaKey : !(event as MouseEvent).button))
      .on('zoom', (event: { transform: ZoomTransform }) => setTransform(event.transform));
    zoomRef.current = behavior;
    select(svg).call(behavior);
    return () => {
      select(svg).on('.zoom', null);
    };
  }, [width]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setYear((y) => {
        if (y >= CURRENT_YEAR) {
          setPlaying(false);
          return CURRENT_YEAR;
        }
        return y + 1;
      });
    }, 120);
    return () => clearInterval(timer);
  }, [playing]);

  const focus = hovered ?? selected;
  const highlighted = useMemo(() => (focus ? neighbourhood(links, focus) : null), [focus, links]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode = selected ? network.nodes.find((n) => n.id === selected) : undefined;
  const selectedNeighbours = useMemo(() => {
    if (!selected) return [];
    return [...neighbourhood(links, selected)].filter((id) => id !== selected).flatMap((id) => (byId.get(id) ? [byId.get(id)!] : []));
  }, [selected, links, byId]);

  // Dragging pins a node at the pointer; positions are converted out of the zoom transform.
  const dragging = useRef<SimNode | null>(null);
  const onPointerDown = (event: React.PointerEvent, node: SimNode) => {
    event.stopPropagation();
    dragging.current = node;
    (event.target as Element).setPointerCapture(event.pointerId);
    simRef.current?.alphaTarget(0.2).restart();
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const node = dragging.current;
    const svg = svgRef.current;
    if (!node || !svg) return;
    const rect = svg.getBoundingClientRect();
    const [px, py] = transform.invert([event.clientX - rect.left, event.clientY - rect.top]);
    node.fx = px;
    node.fy = py;
  };
  const onPointerUp = () => {
    const node = dragging.current;
    if (!node) return;
    node.fx = null;
    node.fy = null;
    dragging.current = null;
    simRef.current?.alphaTarget(0);
  };

  const toggleKind = (kind: NetworkLinkKind) =>
    setKinds((current) => {
      const next = new Set(current);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });

  const yearTicks = timeAnchored ? timeX.ticks(8) : [];

  const controls = (
    <div className="controls controls-grid">
      <label>
        <span className="controls-name">
          History up to <output>{year}</output>
        </span>
        <input type="range" min={startYear} max={CURRENT_YEAR} value={year} onChange={(e) => setYear(Number(e.target.value))} />
      </label>
      <div className="button-row">
        <button
          type="button"
          onClick={() => {
            if (!playing && year >= CURRENT_YEAR) setYear(replayYear);
            setPlaying(!playing);
          }}
        >
          {playing ? 'Pause' : 'Play history'}
        </button>
        <button type="button" onClick={() => svgRef.current && zoomRef.current && select(svgRef.current).call(zoomRef.current.transform, zoomIdentity)}>
          Reset view
        </button>
      </div>
      <label className="check">
        <input type="checkbox" checked={timeAnchored} onChange={(e) => setTimeAnchored(e.target.checked)} />
        Place by year (left → right)
      </label>
      <label className="check">
        <input type="checkbox" checked={showArtists} onChange={(e) => setShowArtists(e.target.checked)} />
        Show artists
      </label>
      {showArtists && (
        <label>
          <span className="controls-name">
            Minimum artist importance <output>{minImportance}</output>
          </span>
          <input type="range" min={1} max={5} value={minImportance} onChange={(e) => setMinImportance(Number(e.target.value))} />
        </label>
      )}
      <fieldset className="controls-fieldset">
        <legend>Links</legend>
        {LINK_KINDS.map(({ kind, label }) => (
          <label key={kind} className="check">
            <input type="checkbox" checked={kinds.has(kind)} onChange={() => toggleKind(kind)} />
            <span className={`legend-line link-${kind}`} />
            {label}
          </label>
        ))}
      </fieldset>
      {selectedNode ? (
        <div className="focus-card">
          <strong>{selectedNode.name}</strong>
          <span className="muted">
            {selectedNode.kind} · {selectedNode.year}
          </span>
          <a href={entityHref(selectedNode.kind, selectedNode.id.split(':')[1]!)}>Open page →</a>
          {selectedNeighbours.length > 0 && (
            <ul className="chips">
              {selectedNeighbours.slice(0, 24).map((n) => (
                <li key={n.id}>
                  <a href="#" onClick={(e) => (e.preventDefault(), setSelected(n.id))}>
                    <span className="swatch" style={{ background: colors[n.genre] }} />
                    {n.name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="muted small">Click a node to focus on its neighbourhood. Drag nodes to untangle; drag the background to pan.</p>
      )}
    </div>
  );

  return (
    <Figure
      title="Influence network"
      controls={controls}
      caption={
        <p>
          Circles are genres, sized by how many artists play them; small dots are artists. With “place by year”, a node's horizontal
          position follows when the genre emerged or the artist started. Ctrl/⌘ + scroll to zoom.
        </p>
      }
    >
      <div ref={ref} className="chart network-chart">
        {width > 0 && (
          <svg
            ref={svgRef}
            width={width}
            height={HEIGHT}
            className="zoomable"
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={() => setSelected(null)}
          >
            <defs>
              <marker id="network-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="context-stroke" />
              </marker>
            </defs>
            {yearTicks.map((t) => (
              <g key={t} className="network-year">
                <line x1={transform.applyX(timeX(t))} x2={transform.applyX(timeX(t))} y1={20} y2={HEIGHT} />
                <text x={transform.applyX(timeX(t))} y={14} textAnchor="middle">
                  {t}
                </text>
              </g>
            ))}
            <g transform={transform.toString()}>
              <g className="network-links">
                {links.map((l) => {
                  const s = byId.get(l.source);
                  const t = byId.get(l.target);
                  if (!s || !t || s.x === undefined || t.x === undefined) return null;
                  const inYear = s.year <= year && t.year <= year;
                  const active = !highlighted || (highlighted.has(s.id) && highlighted.has(t.id));
                  const directed = l.kind !== 'plays';
                  return (
                    <line
                      key={`${l.source}>${l.target}:${l.kind}`}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      className={`network-link link-${l.kind}`}
                      stroke={l.kind === 'parent' || l.kind === 'derived' ? colors[s.genre] : undefined}
                      markerEnd={directed ? 'url(#network-arrow)' : undefined}
                      opacity={!inYear ? 0 : active ? (highlighted ? 0.9 : 0.45) : 0.05}
                    />
                  );
                })}
              </g>
              <g className="network-nodes">
                {nodes.map((n) => {
                  if (n.x === undefined || n.y === undefined) return null;
                  const inYear = n.year <= year;
                  const active = !highlighted || highlighted.has(n.id);
                  const r = radius(n);
                  const showLabel = n.kind === 'genre' || n.weight >= 5 || (highlighted?.has(n.id) ?? false);
                  return (
                    <g
                      key={n.id}
                      className={`network-node node-${n.kind}`}
                      transform={`translate(${n.x},${n.y})`}
                      opacity={!inYear ? 0.04 : active ? 1 : 0.12}
                      onPointerDown={(e) => onPointerDown(e, n)}
                      onMouseEnter={() => setHovered(n.id)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(n.id);
                      }}
                      onDoubleClick={() => (window.location.href = entityHref(n.kind, n.id.split(':')[1]!))}
                    >
                      <circle r={r} fill={colors[n.genre]} />
                      {showLabel && inYear && (
                        <text className="network-label" x={r + 3} y={4} fontWeight={n.kind === 'genre' ? 600 : 400}>
                          {n.name}
                        </text>
                      )}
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

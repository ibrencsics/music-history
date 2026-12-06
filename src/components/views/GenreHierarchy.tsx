import { hierarchy, partition, tree, type HierarchyNode, type HierarchyRectangularNode } from 'd3-hierarchy';
import { arc as d3Arc, linkHorizontal } from 'd3-shape';
import { useMemo, useState } from 'react';
import type { TreeNode } from '@/lib/graph/lineage';
import { genreHref } from '@/lib/links';
import { useElementWidth } from '@/lib/viz/useElementWidth';
import Figure from '../viz/Figure';

export interface GenreHierarchyProps {
  forest: TreeNode[];
  colors: Record<string, string>;
  artistCounts: Record<string, number>;
}

const ROOT_ID = '__root';
const ROOT_COLOR = '#888';

type Mode = 'sunburst' | 'tree';

export default function GenreHierarchy({ forest, colors, artistCounts }: GenreHierarchyProps) {
  const [mode, setMode] = useState<Mode>('sunburst');
  const root = useMemo<TreeNode>(() => ({ id: ROOT_ID, name: 'All music', children: forest }), [forest]);
  const color = (id: string) => colors[id] ?? ROOT_COLOR;

  const controls = (
    <div className="controls controls-grid">
      <fieldset className="controls-fieldset">
        <legend>Layout</legend>
        {(['sunburst', 'tree'] as Mode[]).map((m) => (
          <label key={m} className="check">
            <input type="radio" name="hierarchy-mode" checked={mode === m} onChange={() => setMode(m)} />
            {m === 'sunburst' ? 'Sunburst (zoomable)' : 'Tree (collapsible)'}
          </label>
        ))}
      </fieldset>
      <p className="muted small">
        {mode === 'sunburst'
          ? 'Click a segment to zoom into that branch, and the centre to zoom out. Segment size reflects the number of subgenres and artists.'
          : 'Click a dot to collapse or expand a branch; click a name to open the genre.'}
      </p>
    </div>
  );

  return (
    <Figure
      title="Genre hierarchy"
      controls={controls}
      caption={<p>The subgenre hierarchy uses each genre's first parent. Roots are the broad families (rock, blues, folk, metal…).</p>}
    >
      {mode === 'sunburst' ? (
        <Sunburst root={root} color={color} artistCounts={artistCounts} />
      ) : (
        <CollapsibleTree root={root} color={color} />
      )}
    </Figure>
  );
}

function Sunburst({ root, color, artistCounts }: { root: TreeNode; color: (id: string) => string; artistCounts: Record<string, number> }) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const size = Math.min(Math.max(width, 320), 760);
  const radius = size / 2;
  const [focusId, setFocusId] = useState(ROOT_ID);
  const [hovered, setHovered] = useState<HierarchyRectangularNode<TreeNode> | null>(null);

  const layout = useMemo(() => {
    const h = hierarchy(root)
      .sum((d) => (d.id === ROOT_ID ? 0 : 1 + (artistCounts[d.id] ?? 0) * 0.5))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return partition<TreeNode>().size([2 * Math.PI, h.height + 1])(h);
  }, [root, artistCounts]);

  const focus = layout.descendants().find((d) => d.data.id === focusId) ?? layout;
  const RINGS = 3;
  const ringWidth = radius / (RINGS + 1);

  // Coordinates relative to the focused node: it fills the full circle and sits in the centre.
  const rel = (d: HierarchyRectangularNode<TreeNode>) => ({
    x0: Math.max(0, Math.min(1, (d.x0 - focus.x0) / (focus.x1 - focus.x0))) * 2 * Math.PI,
    x1: Math.max(0, Math.min(1, (d.x1 - focus.x0) / (focus.x1 - focus.x0))) * 2 * Math.PI,
    y0: d.y0 - focus.depth,
    y1: d.y1 - focus.depth,
  });

  const arcGen = d3Arc<{ x0: number; x1: number; y0: number; y1: number }>()
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x1)
    .padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.004))
    .padRadius(radius * 1.5)
    .innerRadius((d) => d.y0 * ringWidth)
    .outerRadius((d) => Math.max(d.y0 * ringWidth, d.y1 * ringWidth - 1.5));

  const visible = focus
    .descendants()
    .slice(1)
    .map((d) => ({ d, r: rel(d) }))
    .filter(({ r }) => r.y1 <= RINGS + 1 && r.x1 - r.x0 > 0.001);

  const path = (d: HierarchyRectangularNode<TreeNode>) =>
    d
      .ancestors()
      .reverse()
      .slice(1)
      .map((a) => a.data.name)
      .join(' › ');

  return (
    <div ref={ref} className="chart sunburst-chart">
      {width > 0 && (
        <svg width={width} height={size} viewBox={`${-width / 2} ${-size / 2} ${width} ${size}`}>
          {visible.map(({ d, r }) => {
            const angle = (((r.x0 + r.x1) / 2) * 180) / Math.PI;
            const radial = ((r.y0 + r.y1) / 2) * ringWidth;
            const labelFits = (r.x1 - r.x0) * radial > 14 && r.y0 >= 1;
            const hasChildren = Boolean(d.children?.length);
            return (
              <g key={d.data.id}>
                <path
                  d={arcGen(r) ?? undefined}
                  fill={color(d.data.id)}
                  fillOpacity={hovered && !hovered.ancestors().includes(d) && !d.ancestors().includes(hovered) ? 0.35 : hasChildren ? 0.9 : 0.65}
                  className="sunburst-arc"
                  onMouseEnter={() => setHovered(d)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => (hasChildren ? setFocusId(d.data.id) : (window.location.href = genreHref(d.data.id)))}
                >
                  <title>{`${path(d)}\n${artistCounts[d.data.id] ?? 0} artists${hasChildren ? ` · ${d.descendants().length - 1} subgenres` : ''}`}</title>
                </path>
                {labelFits && (
                  <text
                    className="sunburst-label"
                    transform={`rotate(${angle - 90}) translate(${radial},0) rotate(${angle < 180 ? 0 : 180})`}
                    textAnchor="middle"
                    dy="0.32em"
                  >
                    {truncate(d.data.name, Math.floor(ringWidth / 6.2))}
                  </text>
                )}
              </g>
            );
          })}
          <g className="sunburst-centre" onClick={() => setFocusId(focus.parent?.data.id ?? ROOT_ID)}>
            <circle r={ringWidth - 2} />
            <text textAnchor="middle" dy="-0.2em" className="sunburst-centre-title">
              {truncate(hovered?.data.name ?? focus.data.name, 18)}
            </text>
            <text textAnchor="middle" dy="1.2em" className="sunburst-centre-sub">
              {focus.data.id !== ROOT_ID ? '↑ zoom out' : `${layout.descendants().length - 1} genres`}
            </text>
          </g>
          {focus.data.id !== ROOT_ID && (
            <a href={genreHref(focus.data.id)}>
              <text textAnchor="middle" y={size / 2 - 8} className="sunburst-open">
                Open {focus.data.name} →
              </text>
            </a>
          )}
        </svg>
      )}
    </div>
  );
}

const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(n - 1, 1))}…` : s);

function CollapsibleTree({ root, color }: { root: TreeNode; color: (id: string) => string }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const ROW = 18;
  const COLUMN = 170;

  const layout = useMemo(() => {
    const h: HierarchyNode<TreeNode> = hierarchy(root, (d) => (collapsed.has(d.id) ? [] : d.children));
    return tree<TreeNode>().nodeSize([ROW, COLUMN])(h);
  }, [root, collapsed]);

  const nodes = layout.descendants();
  const minX = Math.min(...nodes.map((n) => n.x));
  const maxX = Math.max(...nodes.map((n) => n.x));
  const maxY = Math.max(...nodes.map((n) => n.y));
  const height = maxX - minX + ROW * 2;
  const width = maxY + COLUMN + 110;
  const link = linkHorizontal<{ source: [number, number]; target: [number, number] }, [number, number]>()
    .source((d) => d.source)
    .target((d) => d.target);

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="chart tree-chart">
      <svg width={width} height={height}>
        <g transform={`translate(90,${-minX + ROW})`}>
          {layout.links().map((l) => (
            <path
              key={`${l.source.data.id}-${l.target.data.id}`}
              className="tree-link"
              d={link({ source: [l.source.y, l.source.x], target: [l.target.y, l.target.x] }) ?? undefined}
              stroke={color(l.target.data.id)}
            />
          ))}
          {nodes.map((n) => {
            const hasChildren = n.data.children.length > 0;
            const isCollapsed = collapsed.has(n.data.id);
            return (
              <g key={n.data.id} transform={`translate(${n.y},${n.x})`} className="tree-node">
                <circle
                  r={hasChildren ? 5 : 3.5}
                  fill={isCollapsed ? color(n.data.id) : 'var(--bg)'}
                  stroke={color(n.data.id)}
                  strokeWidth={2}
                  onClick={() => hasChildren && toggle(n.data.id)}
                  style={{ cursor: hasChildren ? 'pointer' : 'default' }}
                >
                  {hasChildren && <title>{isCollapsed ? 'Expand' : 'Collapse'}</title>}
                </circle>
                {n.data.id === ROOT_ID ? (
                  <text x={-8} dy="0.32em" textAnchor="end" className="tree-label">
                    {n.data.name}
                  </text>
                ) : (
                  <a href={genreHref(n.data.id)}>
                    <text x={8} dy="0.32em" className="tree-label">
                      {n.data.name}
                      {isCollapsed ? ` (+${countDescendants(n.data)})` : ''}
                    </text>
                  </a>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

const countDescendants = (node: TreeNode): number => node.children.reduce((sum, c) => sum + 1 + countDescendants(c), 0);

import { useElementWidth } from '@/lib/viz/useElementWidth';
import type { LineageKind } from '@/lib/graph/lineage';

export interface LineageItem {
  id: string;
  name: string;
  href: string;
  color: string;
  year: number;
  kind: LineageKind;
}

export interface MiniLineageProps {
  center: Omit<LineageItem, 'kind'>;
  predecessors: LineageItem[];
  successors: LineageItem[];
}

const ROW = 26;
const NODE_H = 20;

const KIND_LABEL: Record<LineageKind, string> = {
  parent: 'subgenre of',
  derived: 'developed from',
  influence: 'influenced by',
};

/** Three-column diagram: where a genre came from, the genre, and what it led to. */
export default function MiniLineage({ center, predecessors, successors }: MiniLineageProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const rows = Math.max(predecessors.length, successors.length, 1);
  const height = rows * ROW + 28;
  const col = Math.min(200, (width - 40) / 3);
  const xs = [0, (width - col) / 2, width - col];
  const midY = 20 + (rows * ROW) / 2;
  const yOf = (i: number, n: number) => 20 + (rows * ROW - n * ROW) / 2 + i * ROW + ROW / 2;

  const node = (item: Omit<LineageItem, 'kind'> & { kind?: LineageKind }, x: number, y: number, align: 'left' | 'right' | 'center') => (
    <a href={item.href} key={`${align}-${item.id}`}>
      <g className={`lineage-node${align === 'center' ? ' center' : ''}`} transform={`translate(${x},${y - NODE_H / 2})`}>
        <rect width={col} height={NODE_H} rx={NODE_H / 2} stroke={item.color} />
        <circle cx={10} cy={NODE_H / 2} r={4} fill={item.color} />
        <text x={20} y={NODE_H / 2 + 4}>
          {item.name.length > col / 7 ? `${item.name.slice(0, Math.floor(col / 7) - 1)}…` : item.name}
          <tspan className="lineage-year"> {item.year}</tspan>
        </text>
        {item.kind && <title>{`${item.name} (${item.year}) — ${KIND_LABEL[item.kind]}`}</title>}
      </g>
    </a>
  );

  const curve = (x0: number, y0: number, x1: number, y1: number) => {
    const mx = (x0 + x1) / 2;
    return `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  };

  return (
    <div ref={ref} className="chart lineage-chart">
      {width > 0 && (
        <svg width={width} height={height}>
          <text className="lineage-heading" x={xs[0]} y={10}>
            Came from
          </text>
          <text className="lineage-heading" x={xs[2]! + col} y={10} textAnchor="end">
            Led to
          </text>
          {predecessors.map((p, i) => (
            <path
              key={`pl-${p.id}`}
              d={curve(xs[0]! + col, yOf(i, predecessors.length), xs[1]!, midY)}
              className={`lineage-link edge-${p.kind}`}
              stroke={p.kind === 'influence' ? undefined : p.color}
            />
          ))}
          {successors.map((s, i) => (
            <path
              key={`sl-${s.id}`}
              d={curve(xs[1]! + col, midY, xs[2]!, yOf(i, successors.length))}
              className={`lineage-link edge-${s.kind}`}
              stroke={s.kind === 'influence' ? undefined : center.color}
            />
          ))}
          {predecessors.map((p, i) => node(p, xs[0]!, yOf(i, predecessors.length), 'left'))}
          {node(center, xs[1]!, midY, 'center')}
          {successors.map((s, i) => node(s, xs[2]!, yOf(i, successors.length), 'right'))}
          {predecessors.length === 0 && (
            <text className="muted-text" x={xs[0]} y={midY + 4}>
              (a root genre)
            </text>
          )}
          {successors.length === 0 && (
            <text className="muted-text" x={xs[2]! + col} y={midY + 4} textAnchor="end">
              (no successors recorded yet)
            </text>
          )}
        </svg>
      )}
    </div>
  );
}

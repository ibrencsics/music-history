import { scaleLinear } from 'd3-scale';
import { useState } from 'react';
import { CURRENT_YEAR, formatPeriod } from '@/lib/graph/periods';
import { useElementWidth } from '@/lib/viz/useElementWidth';

export interface PeriodBar {
  start: number;
  end?: number;
  /** Shown in the tooltip, e.g. a band member's roles. */
  label?: string;
}

export interface PeriodRow {
  id: string;
  label: string;
  href?: string;
  color: string;
  bars: PeriodBar[];
  note?: string;
}

export interface PeriodChartProps {
  rows: PeriodRow[];
  /** Years to show; defaults to the span of all bars, padded. */
  domain?: [number, number];
  /** Marks a span in the background, e.g. a genre's main era. */
  highlight?: { start: number; end?: number; label: string };
  labelWidth?: number;
}

const ROW = 24;
const BAR = 12;
const TOP = 22;
const BOTTOM = 8;

/** Gantt-style chart of periods per row: band members over time, a genre's artists, a musician's bands. */
export default function PeriodChart({ rows, domain, highlight, labelWidth = 170 }: PeriodChartProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ row: PeriodRow; bar: PeriodBar; x: number; y: number } | null>(null);

  const starts = rows.flatMap((r) => r.bars.map((b) => b.start));
  const ends = rows.flatMap((r) => r.bars.map((b) => b.end ?? CURRENT_YEAR));
  const [from, to] = domain ?? [Math.min(...starts) - 1, Math.max(...ends) + 1];
  const label = Math.min(labelWidth, width * 0.4);
  const x = scaleLinear()
    .domain([from, to])
    .range([label + 8, Math.max(width - 12, label + 60)]);
  const height = TOP + rows.length * ROW + BOTTOM;
  const ticks = x.ticks(Math.max(2, Math.floor((width - label) / 60))).filter(Number.isInteger);

  return (
    <div ref={ref} className="chart period-chart">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Timeline of periods">
          {highlight && (
            <g className="period-highlight">
              <rect x={x(highlight.start)} y={TOP - 4} width={Math.max(x(highlight.end ?? CURRENT_YEAR) - x(highlight.start), 1)} height={rows.length * ROW + 4} />
              <text x={x(highlight.start) + 4} y={TOP + rows.length * ROW + BOTTOM - 1}>
                {highlight.label}
              </text>
            </g>
          )}
          <g className="chart-grid">
            {ticks.map((t) => (
              <line key={t} x1={x(t)} x2={x(t)} y1={TOP - 4} y2={TOP + rows.length * ROW} />
            ))}
          </g>
          <g className="chart-axis">
            {ticks.map((t) => (
              <text key={t} x={x(t)} y={12} textAnchor="middle">
                {t}
              </text>
            ))}
          </g>
          {rows.map((row, i) => {
            const y = TOP + i * ROW + ROW / 2;
            const text = (
              <text x={label} y={y + 4} textAnchor="end" className="period-label">
                {row.label.length > label / 6.5 ? `${row.label.slice(0, Math.floor(label / 6.5) - 1)}…` : row.label}
              </text>
            );
            return (
              <g key={`${row.id}-${i}`}>
                {row.href ? <a href={row.href}>{text}</a> : text}
                {row.bars.map((bar, j) => {
                  const x0 = x(bar.start);
                  const x1 = x(bar.end ?? CURRENT_YEAR);
                  return (
                    <rect
                      key={j}
                      x={x0}
                      y={y - BAR / 2}
                      width={Math.max(x1 - x0, 4)}
                      height={BAR}
                      rx={3}
                      fill={row.color}
                      className={bar.end === undefined ? 'period-bar ongoing' : 'period-bar'}
                      onMouseEnter={() => setHover({ row, bar, x: (x0 + x1) / 2, y: y - BAR })}
                      onMouseLeave={() => setHover(null)}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      )}
      {hover && (
        <div className="chart-tooltip" style={{ left: hover.x, top: hover.y, transform: 'translate(-50%, -100%)' }}>
          <strong>{hover.row.label}</strong>
          <span>{formatPeriod(hover.bar)}</span>
          {hover.bar.label && <em>{hover.bar.label}</em>}
        </div>
      )}
    </div>
  );
}

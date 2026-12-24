import { formatDayMonth } from "@/lib/domain/stats-overview";
import { formatNumber } from "@/lib/domain/units";
import { t } from "@/lib/i18n";

const HEIGHT = 180;

interface ChartPoint {
  date: Date;
  value: number;
}

/** A line of the chart */
export interface ChartSeries {
  points: readonly ChartPoint[];
  /** What the line goes through if it's more than the points, e.g. until today */
  line?: readonly ChartPoint[];
  /** A CSS color */
  color: string;
  dashed?: boolean;
  /** Whose values they are, if there are several lines */
  name?: string;
}

/** The line chart of a progress (ProgressLineChart.swift) in the app color: a point per time the exercise was done */
export function ProgressChart({ points, label }: { points: readonly ChartPoint[]; label: string }) {
  return <LineChart series={[{ points, color: "var(--app-color)" }]} label={label} />;
}

/**
 * A line chart with a scale that doesn't start at 0, with one or more lines. The lines are an SVG stretched over the
 * area, the points and labels are HTML, so they keep their shape at any width.
 */
export function LineChart({ series, label }: { series: readonly ChartSeries[]; label: string }) {
  const lines = series.map(({ points, line = points }) => line);
  const all = lines.flat();
  if (all.length === 0) {
    return (
      <p className="flex items-center justify-center text-subheadline text-secondary-label" style={{ height: HEIGHT }}>
        {t`No values in this period.`}
      </p>
    );
  }

  const values = all.map((point) => point.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  // some room above and below the points, also for a single value
  const padding = max > min ? (max - min) * 0.15 : Math.max(Math.abs(max) * 0.1, 1);
  min = Math.max(0, min - padding);
  max += padding;
  const ticks = [max, (min + max) / 2, min];

  const times = all.map((point) => point.date.getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  // In percent of the area. A single point or a single day sits in the middle.
  const x = (date: Date) => (last > first ? ((date.getTime() - first) / (last - first)) * 100 : 50);
  const y = (value: number) => (1 - (value - min) / (max - min)) * 100;
  const dotSize = series.some(({ points }) => points.length > 30) ? 5 : 8;

  return (
    // time runs from left to right in every language
    <figure aria-label={label} dir="ltr" className="flex flex-col gap-1">
      <div className="flex gap-2" style={{ height: HEIGHT }}>
        <div className="relative min-w-0 flex-1">
          {ticks.map((tick) => (
            <span key={tick} className="absolute inset-x-0 border-t border-dashed border-separator" style={{ top: `${y(tick)}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            {lines.map((line, index) => (
              <polyline
                key={index}
                points={line.map((point) => `${x(point.date)},${y(point.value)}`).join(" ")}
                fill="none"
                stroke={series[index].color}
                strokeWidth={2}
                strokeDasharray={series[index].dashed ? "4 5" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {series.map(({ points, color, name }, line) =>
            points.map((point, index) => (
              <span
                key={`${line}-${index}`}
                title={`${name ? `${name}, ` : ""}${formatDayMonth(point.date)}: ${formatNumber(point.value, 1)}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ left: `${x(point.date)}%`, top: `${y(point.value)}%`, width: dotSize, height: dotSize, background: color }}
              />
            )),
          )}
        </div>
        {/* the scale on the right, like Swift Charts */}
        <div className="relative w-9 shrink-0 text-[11px] text-secondary-label tabular-nums" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>
              {formatTick(tick)}
            </span>
          ))}
        </div>
      </div>
      <div className="mr-11 flex justify-between text-[11px] text-secondary-label" aria-hidden>
        <span>{formatDayMonth(new Date(first))}</span>
        {last > first && <span>{formatDayMonth(new Date(last))}</span>}
      </div>
    </figure>
  );
}

/** Short enough for the scale, also for large totals: "7.5", "850", "12.5k" or "1.2M" */
function formatTick(value: number): string {
  if (value >= 1_000_000) return `${formatNumber(value / 1_000_000, 1)}M`;
  if (value >= 10_000) return `${formatNumber(value / 1000, value >= 100_000 ? 0 : 1)}k`;
  return formatNumber(value, value < 10 ? 1 : 0);
}

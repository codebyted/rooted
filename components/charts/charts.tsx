"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export interface Datum {
  label: string;
  value: number;
  /** Longer label for the tooltip and table (defaults to label). */
  detail?: string;
}

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };
const GRID = "var(--border)";

function ChartTooltip({
  active,
  payload,
  unit,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
  unit: string;
}) {
  if (!active || !payload?.length) return null;
  const datum = payload[0].payload as Datum | undefined;
  if (!datum) return null;
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 text-sm shadow-lift">
      <p className="text-xs text-muted-foreground">{datum.detail ?? datum.label}</p>
      <p className="font-semibold tabular-nums">
        {datum.value.toLocaleString()} {unit}
      </p>
    </div>
  );
}

/** Accessible data table that travels with every chart. */
function DataTable({ data, unit, caption }: { data: Datum[]; unit: string; caption: string }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">View as table</summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="py-1.5 font-medium">Period</th>
            <th scope="col" className="py-1.5 text-right font-medium capitalize">{unit}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label} className="border-b border-border/60">
              <td className="py-1.5">{d.detail ?? d.label}</td>
              <td className="py-1.5 text-right tabular-nums">{d.value.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Single-series column chart (magnitude per period). One colour, so no legend. */
export function ColumnChart({
  data,
  unit,
  caption,
  height = 220,
  color = "var(--forest)",
}: {
  data: Datum[];
  unit: string;
  caption: string;
  height?: number;
  color?: string;
}) {
  return (
    <figure>
      <div style={{ height }} role="img" aria-label={caption}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
            <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={8} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} />
            <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(props) => <ChartTooltip active={props.active} payload={props.payload} unit={unit} />} />
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} unit={unit} caption={caption} />
    </figure>
  );
}

/** Single-series trend (change over time): 2px line over a 10% wash. */
export function TrendChart({
  data,
  unit,
  caption,
  height = 220,
  color = "var(--forest)",
}: {
  data: Datum[];
  unit: string;
  caption: string;
  height?: number;
  color?: string;
}) {
  return (
    <figure>
      <div style={{ height }} role="img" aria-label={caption}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
            <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={12} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              content={(props) => <ChartTooltip active={props.active} payload={props.payload} unit={unit} />}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill={color}
              fillOpacity={0.1}
              dot={false}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2, fill: color }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} unit={unit} caption={caption} />
    </figure>
  );
}

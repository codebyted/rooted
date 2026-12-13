import { addDaysISO, formatDay, weekStartOf, type ISODate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Sequential single-hue ramp (light to dark sage/forest) for activity intensity. */
const RAMP = ["bg-muted", "bg-sage-soft", "bg-sage/60", "bg-sage", "bg-forest"];

/**
 * GitHub-style calendar of the last N weeks (Monday-start columns). `values` maps a
 * date to an intensity 0..1; the ramp has five steps.
 */
export function ActivityHeatmap({
  values,
  today,
  weeks = 12,
  label,
}: {
  values: Record<ISODate, number>;
  today: ISODate;
  weeks?: number;
  label: string;
}) {
  const firstMonday = addDaysISO(weekStartOf(today), -7 * (weeks - 1));
  const columns = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDaysISO(firstMonday, w * 7 + d)),
  );
  const step = (v: number) => (v <= 0 ? 0 : v < 0.34 ? 1 : v < 0.67 ? 2 : v < 1 ? 3 : 4);

  return (
    <figure aria-label={label} role="group" className="overflow-x-auto">
      <div className="flex gap-1">
        <div className="mr-1 grid grid-rows-7 gap-1 text-[0.65rem] text-muted-foreground" aria-hidden="true">
          {["M", "", "W", "", "F", "", "S"].map((d, i) => (
            <span key={i} className="flex h-3.5 items-center sm:h-4">{d}</span>
          ))}
        </div>
        {columns.map((days) => (
          <div key={days[0]} className="grid grid-rows-7 gap-1">
            {days.map((day) => {
              const future = day > today;
              const value = values[day] ?? 0;
              const pct = Math.round(Math.min(value, 1) * 100);
              return (
                <span
                  key={day}
                  title={future ? undefined : `${formatDay(day)}: ${pct}% of habits`}
                  className={cn(
                    "size-3.5 rounded-[4px] sm:size-4",
                    future ? "bg-transparent" : RAMP[step(value)],
                    day === today && "ring-2 ring-earth/60 ring-offset-1 ring-offset-card",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
      <figcaption className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span>Less</span>
        {RAMP.map((c) => (
          <span key={c} className={cn("size-3 rounded-[3px]", c)} aria-hidden="true" />
        ))}
        <span>More</span>
      </figcaption>
    </figure>
  );
}

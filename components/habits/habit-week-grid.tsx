"use client";

import { useOptimistic, useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { NamedIcon } from "@/components/shared/icon";
import { setHabitProgress } from "@/app/actions/habits";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";

interface GridHabit {
  id: string;
  name: string;
  icon: string;
  dailyTarget: number;
  counts: Record<string, number>;
}

/** The last seven days. Members may fill in a missed day up to six days back. */
export function HabitWeekGrid({ habits, days, today }: { habits: GridHabit[]; days: string[]; today: string }) {
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-sm">
        <caption className="sr-only">Habit completion for the last seven days</caption>
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="px-4 py-3 text-left font-medium text-muted-foreground">Habit</th>
            {days.map((day) => (
              <th key={day} scope="col" className={cn("px-1 py-3 text-center text-xs font-medium", day === today ? "text-forest" : "text-muted-foreground")}>
                <span className="block">{formatDay(day, "EEE")}</span>
                <span className="block text-[0.7rem] font-normal">{formatDay(day, "d")}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {habits.map((habit) => (
            <tr key={habit.id} className="border-b border-border/60 last:border-0">
              <th scope="row" className="px-4 py-2 text-left font-normal">
                <span className="flex items-center gap-2">
                  <NamedIcon name={habit.icon} className="size-4 shrink-0 text-sage" />
                  <span className="truncate">{habit.name}</span>
                </span>
              </th>
              {days.map((day) => (
                <td key={day} className="px-1 py-2 text-center">
                  <GridCell habit={habit} day={day} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GridCell({ habit, day }: { habit: GridHabit; day: string }) {
  const [, startTransition] = useTransition();
  const [count, setCount] = useOptimistic(habit.counts[day] ?? 0);
  const done = count >= habit.dailyTarget;
  const partial = count > 0 && !done;

  const toggle = () =>
    startTransition(async () => {
      const next = done ? 0 : habit.dailyTarget;
      setCount(next);
      const result = await setHabitProgress(habit.id, day, next);
      if (!result.ok) toast.error(result.error);
    });

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done ? true : partial ? "mixed" : false}
      aria-label={`${habit.name}, ${formatDay(day, "EEEE d MMMM")}`}
      onClick={toggle}
      className={cn(
        "mx-auto grid size-9 place-items-center rounded-lg border transition-colors",
        done
          ? "border-forest bg-forest text-ivory"
          : partial
            ? "border-sage bg-sage-soft text-forest"
            : "border-input bg-card text-transparent hover:border-sage",
      )}
    >
      {done ? <Check className="size-4" aria-hidden="true" /> : partial ? <span className="text-[0.7rem] font-semibold">{count}</span> : <Check className="size-4" aria-hidden="true" />}
    </button>
  );
}

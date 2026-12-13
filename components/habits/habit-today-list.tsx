"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { NamedIcon } from "@/components/shared/icon";
import { setHabitProgress } from "@/app/actions/habits";
import { cn } from "@/lib/utils";

export interface TodayHabit {
  id: string;
  name: string;
  icon: string;
  dailyTarget: number;
  count: number;
  streak: number;
}

export function HabitTodayList({ habits, date, compact = false }: { habits: TodayHabit[]; date: string; compact?: boolean }) {
  if (habits.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-taupe/70 p-5 text-center text-sm text-muted-foreground">
        No active habits.{" "}
        <Link href="/habits" className="font-medium text-forest underline underline-offset-4">
          Set up your rhythms
        </Link>
      </p>
    );
  }
  return (
    <ul className={cn("grid gap-2", !compact && "sm:grid-cols-2")}>
      {habits.map((habit) => (
        <li key={habit.id}>
          <HabitRow habit={habit} date={date} />
        </li>
      ))}
    </ul>
  );
}

function HabitRow({ habit, date }: { habit: TodayHabit; date: string }) {
  const [, startTransition] = useTransition();
  const [count, setOptimisticCount] = useOptimistic(habit.count);
  const done = count >= habit.dailyTarget;

  const save = (next: number) => {
    const clamped = Math.max(0, Math.min(next, 20));
    startTransition(async () => {
      setOptimisticCount(clamped);
      const result = await setHabitProgress(habit.id, date, clamped);
      if (!result.ok) toast.error(result.error);
      else if (result.data.completed && clamped === habit.dailyTarget) toast.success(`${habit.name} complete for today`);
    });
  };

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border p-3 transition-colors",
        done ? "border-sage/50 bg-sage-soft/70" : "border-border bg-card",
      )}
    >
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", done ? "bg-forest text-ivory" : "bg-muted text-forest")}>
        <NamedIcon name={habit.icon} className="size-[1.15rem]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.92rem] font-medium">{habit.name}</p>
        <p className="text-xs text-muted-foreground">
          {habit.dailyTarget > 1 ? `${count} of ${habit.dailyTarget} today` : done ? "Done today" : "Not yet today"}
          {habit.streak > 1 ? ` · ${habit.streak}-day streak` : ""}
        </p>
      </div>
      {habit.dailyTarget > 1 ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => save(count - 1)}
            disabled={count === 0}
            aria-label={`Decrease ${habit.name}`}
            className="grid size-10 place-items-center rounded-xl border border-input bg-card text-foreground disabled:opacity-40"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">
            {count}
          </span>
          <button
            type="button"
            onClick={() => save(count + 1)}
            disabled={count >= 20}
            aria-label={`Increase ${habit.name}`}
            className={cn(
              "grid size-10 place-items-center rounded-xl border",
              done ? "border-forest bg-forest text-ivory" : "border-input bg-card text-foreground",
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${habit.name} done today`}
          onClick={() => save(done ? 0 : habit.dailyTarget)}
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full border-2 transition-colors",
            done ? "border-forest bg-forest text-ivory" : "border-taupe bg-card text-transparent hover:border-sage",
          )}
        >
          <Check className="size-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

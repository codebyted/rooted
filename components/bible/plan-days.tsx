"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { setPlanDayComplete } from "@/app/actions/bible";
import { cn } from "@/lib/utils";

export interface PlanDayView {
  id: string;
  dayNumber: number;
  title: string;
  reference: string;
  href: string;
  prompt: string;
  done: boolean;
}

export function PlanDays({ days, canTrack, nextDayId }: { days: PlanDayView[]; canTrack: boolean; nextDayId: string | null }) {
  return (
    <ol className="space-y-2">
      {days.map((day) => (
        <PlanDayRow key={day.id} day={day} canTrack={canTrack} isNext={day.id === nextDayId} />
      ))}
    </ol>
  );
}

function PlanDayRow({ day, canTrack, isNext }: { day: PlanDayView; canTrack: boolean; isNext: boolean }) {
  const [, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(day.done);

  const toggle = () =>
    startTransition(async () => {
      setDone(!done);
      const result = await setPlanDayComplete(day.id, !done);
      if (!result.ok) toast.error(result.error);
      else if (result.message) toast.success(result.message);
    });

  return (
    <li className={cn("surface flex gap-4 p-4", isNext && "ring-2 ring-sage/60")}>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Day ${day.dayNumber} ${done ? "complete" : "not complete"}`}
        disabled={!canTrack}
        onClick={toggle}
        className={cn(
          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          done ? "border-forest bg-forest text-ivory" : "border-taupe bg-card text-transparent hover:border-sage",
        )}
      >
        <Check className="size-4" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-earth uppercase">
          Day {day.dayNumber}
          {isNext ? <span className="ml-2 text-forest normal-case">· Up next</span> : null}
        </p>
        <p className={cn("font-medium", done && "text-muted-foreground")}>{day.title}</p>
        <Link href={day.href} className="text-sm font-medium text-sage hover:text-forest hover:underline">
          {day.reference}
        </Link>
        {day.prompt ? <p className="mt-1.5 text-sm text-muted-foreground italic">{day.prompt}</p> : null}
      </div>
    </li>
  );
}

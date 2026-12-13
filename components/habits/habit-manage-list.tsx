"use client";

import { useTransition } from "react";
import { ArrowDown, ArrowUp, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { NamedIcon } from "@/components/shared/icon";
import { HabitFormDialog } from "@/components/habits/habit-form-dialog";
import { deleteHabit, moveHabit, setHabitActive } from "@/app/actions/habits";
import { formatTime } from "@/lib/dates";
import type { ActionResult } from "@/lib/actions";

interface ManagedHabit {
  id: string;
  definitionKey: string | null;
  name: string;
  description: string;
  icon: string;
  dailyTarget: number;
  weeklyGoal: number;
  reminderTime: string | null;
  isActive: boolean;
}

export function HabitManageList({ habits }: { habits: ManagedHabit[] }) {
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) toast.error(result.error);
      else if (result.message) toast.success(result.message);
    });

  return (
    <ul className="surface divide-y divide-border">
      {habits.map((habit, index) => (
        <li key={habit.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-forest">
              <NamedIcon name={habit.icon} className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {habit.name}
                {!habit.isActive ? <Badge variant="secondary">Paused</Badge> : null}
                {habit.definitionKey ? <Badge variant="outline">Built-in</Badge> : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {habit.dailyTarget > 1 ? `${habit.dailyTarget}× a day` : "Once a day"} · goal {habit.weeklyGoal} days a week
                {habit.reminderTime ? ` · reminder ${formatTime(habit.reminderTime)}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={`Move ${habit.name} up`} disabled={pending || index === 0} onClick={() => run(() => moveHabit(habit.id, "up"))}>
              <ArrowUp className="size-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={`Move ${habit.name} down`} disabled={pending || index === habits.length - 1} onClick={() => run(() => moveHabit(habit.id, "down"))}>
              <ArrowDown className="size-4" aria-hidden="true" />
            </Button>
            <HabitFormDialog
              habitId={habit.id}
              builtIn={Boolean(habit.definitionKey)}
              initial={{
                name: habit.name,
                description: habit.description,
                icon: habit.icon,
                dailyTarget: habit.dailyTarget,
                weeklyGoal: habit.weeklyGoal,
                reminderTime: formatTime(habit.reminderTime),
              }}
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${habit.name}`}>
                  <Pencil className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={habit.isActive ? `Pause ${habit.name}` : `Resume ${habit.name}`}
              disabled={pending}
              onClick={() => run(() => setHabitActive(habit.id, !habit.isActive))}
            >
              {habit.isActive ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            </Button>
            {!habit.definitionKey ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${habit.name}`} disabled={pending}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete “{habit.name}”?</AlertDialogTitle>
                    <AlertDialogDescription>This removes the habit and its history. Pause it instead if you might return to it.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep it</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => run(() => deleteHabit(habit.id))}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

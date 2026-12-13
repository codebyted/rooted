"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Field, fieldAria } from "@/components/shared/field";
import { NamedIcon } from "@/components/shared/icon";
import { HABIT_ICON_CHOICES } from "@/lib/constants";
import { habitSchema } from "@/lib/validation";
import { createHabit, updateHabit } from "@/app/actions/habits";
import { cn } from "@/lib/utils";

export interface HabitFormValues {
  name: string;
  description: string;
  icon: string;
  dailyTarget: number;
  weeklyGoal: number;
  reminderTime: string;
}

const EMPTY: HabitFormValues = { name: "", description: "", icon: "sparkles", dailyTarget: 1, weeklyGoal: 7, reminderTime: "" };

export function HabitFormDialog({
  habitId,
  initial,
  trigger,
  builtIn = false,
}: {
  habitId?: string;
  initial?: HabitFormValues;
  trigger: React.ReactNode;
  builtIn?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const form = useForm({ resolver: zodResolver(habitSchema), defaultValues: initial ?? EMPTY });
  const { errors } = form.formState;
  const icon = useWatch({ control: form.control, name: "icon" });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = habitId ? await updateHabit(habitId, values) : await createHabit(values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      if (!habitId) form.reset(EMPTY);
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset(initial ?? EMPTY);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{habitId ? "Edit habit" : "New habit"}</DialogTitle>
          <DialogDescription>
            {builtIn ? "Adjust this built-in rhythm to suit you." : "Create a rhythm that helps you grow. Keep it small and doable."}
          </DialogDescription>
        </DialogHeader>
        <form id="habit-form" onSubmit={onSubmit} noValidate className="space-y-4">
          <Field id="habit-name" label="Name" error={errors.name?.message}>
            <Input maxLength={80} {...fieldAria("habit-name", errors.name?.message)} {...form.register("name")} />
          </Field>
          <Field id="habit-description" label="Description" optional error={errors.description?.message}>
            <Textarea className="min-h-16" maxLength={300} {...fieldAria("habit-description", errors.description?.message)} {...form.register("description")} />
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Icon</legend>
            <div className="flex flex-wrap gap-2">
              {HABIT_ICON_CHOICES.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name.replace(/-/g, " ")}
                  aria-pressed={icon === name}
                  onClick={() => form.setValue("icon", name, { shouldDirty: true })}
                  className={cn(
                    "grid size-10 place-items-center rounded-xl border transition-colors",
                    icon === name ? "border-forest bg-forest text-ivory" : "border-input bg-card text-forest hover:bg-sage-soft",
                  )}
                >
                  <NamedIcon name={name} className="size-4" />
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-4">
            <Field id="habit-target" label="Times per day" error={errors.dailyTarget?.message}>
              <Input type="number" min={1} max={20} inputMode="numeric" {...fieldAria("habit-target", errors.dailyTarget?.message)} {...form.register("dailyTarget")} />
            </Field>
            <Field id="habit-weekly" label="Days per week" error={errors.weeklyGoal?.message}>
              <Input type="number" min={1} max={7} inputMode="numeric" {...fieldAria("habit-weekly", errors.weeklyGoal?.message)} {...form.register("weeklyGoal")} />
            </Field>
          </div>
          <Field id="habit-reminder" label="Reminder time" optional hint="We'll send an in-app reminder if it isn't done yet." error={errors.reminderTime?.message}>
            <Input type="time" {...fieldAria("habit-reminder", errors.reminderTime?.message, true)} {...form.register("reminderTime")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="habit-form" disabled={pending}>
            {pending ? "Saving…" : habitId ? "Save changes" : "Add habit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

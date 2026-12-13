"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Field, fieldAria } from "@/components/shared/field";
import { PRAYER_CATEGORIES, type PrayerCategory } from "@/lib/constants";
import { prayerSchema, type PrayerInput } from "@/lib/validation";
import { createPrayerRequest, updatePrayerRequest } from "@/app/actions/prayer";
import { cn } from "@/lib/utils";

const EMPTY: PrayerInput = { title: "", details: "", category: "general" as PrayerCategory, visibility: "private", remind: false };

export function PrayerFormDialog({
  requestId,
  initial,
  trigger,
  hasGroup,
}: {
  requestId?: string;
  initial?: PrayerInput;
  trigger: React.ReactNode;
  hasGroup: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const form = useForm({ resolver: zodResolver(prayerSchema), defaultValues: initial ?? EMPTY });
  const { errors } = form.formState;
  const visibility = useWatch({ control: form.control, name: "visibility" });
  const category = useWatch({ control: form.control, name: "category" });
  const remind = useWatch({ control: form.control, name: "remind" });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = requestId ? await updatePrayerRequest(requestId, values) : await createPrayerRequest(values);
      if (!result.ok) return void toast.error(result.error);
      toast.success(result.message);
      setOpen(false);
    }),
  );

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) form.reset(initial ?? EMPTY); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{requestId ? "Edit prayer request" : "New prayer request"}</DialogTitle>
          <DialogDescription>“Do not be anxious about anything, but in everything, by prayer and petition, with thanksgiving, present your requests to God.” Philippians 4:6</DialogDescription>
        </DialogHeader>
        <form id="prayer-form" onSubmit={onSubmit} noValidate className="space-y-4">
          <Field id="prayer-title" label="What would you like prayer for?" error={errors.title?.message}>
            <Input maxLength={160} {...fieldAria("prayer-title", errors.title?.message)} {...form.register("title")} />
          </Field>
          <Field id="prayer-details" label="Details" optional error={errors.details?.message}>
            <Textarea maxLength={4000} {...fieldAria("prayer-details", errors.details?.message)} {...form.register("details")} />
          </Field>
          <Field id="prayer-category" label="Category">
            <Select value={category} onValueChange={(v) => form.setValue("category", v as PrayerCategory, { shouldDirty: true })}>
              <SelectTrigger id="prayer-category" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PRAYER_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Who can see this?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([
                { value: "private", icon: Lock, label: "Only me", text: "Between you and God" },
                { value: "group", icon: Users, label: "My group", text: hasGroup ? "Members can pray with you" : "Join a group first" },
              ] as const).map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={visibility === o.value}
                  disabled={o.value === "group" && !hasGroup}
                  onClick={() => form.setValue("visibility", o.value, { shouldDirty: true })}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    visibility === o.value ? "border-forest bg-sage-soft" : "border-input bg-card hover:bg-muted",
                  )}
                >
                  <o.icon className="mt-0.5 size-4 text-forest" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-medium">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
            <label htmlFor="prayer-remind" className="text-sm">
              <span className="block font-medium">Remind me to pray</span>
              <span className="block text-xs text-muted-foreground">At your daily prayer time</span>
            </label>
            <Switch id="prayer-remind" checked={remind} onCheckedChange={(v) => form.setValue("remind", v, { shouldDirty: true })} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="submit" form="prayer-form" disabled={pending}>{pending ? "Saving…" : requestId ? "Save" : "Add request"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Field, fieldAria } from "@/components/shared/field";
import { TimezoneSelect } from "@/components/shared/timezone-select";
import { NativeSelect } from "@/components/admin/native-select";
import { createGroup, updateGroup } from "@/app/actions/admin";
import { ISO_WEEKDAYS } from "@/lib/dates";

export interface GroupFormValues {
  name: string;
  description: string;
  meetingDay: number | null;
  meetingTime: string;
  timezone: string;
  location: string;
  capacity: number | null;
}

export function GroupFormDialog({
  groupId,
  initial,
  trigger,
}: {
  groupId?: string;
  initial?: Partial<GroupFormValues>;
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [values, setValues] = useState<GroupFormValues>({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    meetingDay: initial?.meetingDay ?? null,
    meetingTime: (initial?.meetingTime ?? "").slice(0, 5),
    timezone: initial?.timezone ?? (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC"),
    location: initial?.location ?? "",
    capacity: initial?.capacity ?? 12,
  });
  const set = <K extends keyof GroupFormValues>(key: K, value: GroupFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = groupId ? await updateGroup(groupId, values) : await createGroup(values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      setErrors({});
      toast.success(result.message);
      setOpen(false);
      if (!groupId && result.data && typeof result.data === "object" && "id" in result.data) {
        router.push(`/admin/groups/${result.data.id}`);
      } else {
        router.refresh();
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{groupId ? "Edit group" : "New group"}</DialogTitle>
            <DialogDescription>
              {groupId ? "Members see these details on their community page." : "New members are placed in the smallest group with room."}
            </DialogDescription>
          </DialogHeader>
          <Field id="group-name" label="Name" error={errors.name}>
            <Input {...fieldAria("group-name", errors.name)} value={values.name} maxLength={80} onChange={(e) => set("name", e.target.value)} required />
          </Field>
          <Field id="group-description" label="Description" optional error={errors.description}>
            <Textarea {...fieldAria("group-description", errors.description)} value={values.description} maxLength={1000} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="group-day" label="Meeting day" optional>
              <NativeSelect
                id="group-day"
                className="w-full"
                value={values.meetingDay === null ? "" : String(values.meetingDay)}
                onChange={(e) => set("meetingDay", e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Not set</option>
                {ISO_WEEKDAYS.map((d, i) => (
                  <option key={d} value={i + 1}>{d}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="group-time" label="Time" optional error={errors.meetingTime}>
              <Input {...fieldAria("group-time", errors.meetingTime)} type="time" value={values.meetingTime} onChange={(e) => set("meetingTime", e.target.value)} />
            </Field>
          </div>
          <Field id="group-tz" label="Timezone">
            <TimezoneSelect id="group-tz" value={values.timezone} onChange={(tz) => set("timezone", tz)} />
          </Field>
          <Field id="group-location" label="Location or link" optional error={errors.location}>
            <Input {...fieldAria("group-location", errors.location)} value={values.location} maxLength={200} onChange={(e) => set("location", e.target.value)} />
          </Field>
          <Field id="group-capacity" label="Capacity" optional hint="Leave empty for no limit. Automatic placement skips full groups." error={errors.capacity}>
            <Input
              {...fieldAria("group-capacity", errors.capacity, true)}
              type="number"
              inputMode="numeric"
              min={2}
              max={500}
              value={values.capacity ?? ""}
              onChange={(e) => set("capacity", e.target.value ? Number(e.target.value) : null)}
            />
          </Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : groupId ? "Save" : "Create group"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

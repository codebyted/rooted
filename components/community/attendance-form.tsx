"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { recordAttendance } from "@/app/actions/community";
import type { AttendanceStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "excused", label: "Excused" },
];

export function AttendanceForm({
  sessionId,
  members,
  initial,
}: {
  sessionId: string;
  members: { id: string; fullName: string; avatarUrl: string | null }[];
  initial: Record<string, AttendanceStatus>;
}) {
  const [values, setValues] = useState<Record<string, AttendanceStatus>>(initial);
  const [pending, startTransition] = useTransition();
  const marked = Object.keys(values).length;

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {members.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <UserAvatar name={m.fullName} src={m.avatarUrl} className="size-8" />
              <span className="truncate text-sm font-medium">{m.fullName}</span>
            </div>
            <div role="radiogroup" aria-label={`Attendance for ${m.fullName}`} className="flex gap-1">
              {OPTIONS.map((o) => {
                const selected = values[m.id] === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setValues((v) => ({ ...v, [m.id]: o.value }))}
                    className={cn(
                      "h-9 rounded-lg border px-3 text-xs font-medium transition-colors",
                      selected
                        ? o.value === "present"
                          ? "border-forest bg-forest text-ivory"
                          : "border-earth bg-earth-soft text-earth"
                        : "border-input bg-card text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setValues(Object.fromEntries(members.map((m) => [m.id, "present" as const])))}>
            Mark everyone present
          </Button>
        </div>
        <Button
          disabled={pending || marked === 0}
          onClick={() =>
            startTransition(async () => {
              const result = await recordAttendance(sessionId, Object.entries(values).map(([userId, status]) => ({ userId, status })));
              if (result.ok) toast.success(result.message);
              else toast.error(result.error);
            })
          }
        >
          {pending ? "Saving…" : `Save attendance (${marked}/${members.length})`}
        </Button>
      </div>
    </div>
  );
}

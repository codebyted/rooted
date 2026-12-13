"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { NOTIFICATION_CATEGORIES } from "@/lib/constants";
import { setNotificationChannel, type NotificationChannel } from "@/app/actions/notifications";

export interface ChannelPreference {
  enabled: boolean;
  email: boolean;
  push: boolean;
}

/**
 * One row per kind of notification. The switch decides whether it is sent at all
 * (it always appears in the app); the boxes add email and push where available.
 */
export function NotificationSettings({
  preferences,
  emailAvailable,
  pushAvailable,
}: {
  preferences: Record<string, ChannelPreference>;
  emailAvailable: boolean;
  pushAvailable: boolean;
}) {
  const [, startTransition] = useTransition();
  const [state, setState] = useOptimistic(preferences);

  const change = (category: string, channel: NotificationChannel, value: boolean) =>
    startTransition(async () => {
      const current = state[category] ?? { enabled: true, email: false, push: true };
      const key = channel === "in_app" ? "enabled" : channel;
      setState({ ...state, [category]: { ...current, [key]: value } });
      const result = await setNotificationChannel(category, channel, value);
      if (!result.ok) toast.error(result.error);
    });

  return (
    <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
      {NOTIFICATION_CATEGORIES.map((c) => {
        const pref = state[c.value] ?? { enabled: true, email: false, push: true };
        return (
          <li key={c.value} className="space-y-2.5 px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor={`np-${c.value}`} className="min-w-0 cursor-pointer">
                <span className="block text-sm font-medium">{c.label}</span>
                <span className="block text-xs text-muted-foreground">{c.description}</span>
              </label>
              <Switch id={`np-${c.value}`} checked={pref.enabled} onCheckedChange={(v) => change(c.value, "in_app", v)} />
            </div>
            {pref.enabled && (emailAvailable || pushAvailable) ? (
              <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
                <legend className="sr-only">Also send {c.label.toLowerCase()} by</legend>
                {emailAvailable ? (
                  <ChannelBox id={`np-${c.value}-email`} label="Email" checked={pref.email} onChange={(v) => change(c.value, "email", v)} />
                ) : null}
                {pushAvailable ? (
                  <ChannelBox id={`np-${c.value}-push`} label="Push" checked={pref.push} onChange={(v) => change(c.value, "push", v)} />
                ) : null}
              </fieldset>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function ChannelBox({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <label htmlFor={id} className="cursor-pointer text-sm text-muted-foreground">
        {label}
      </label>
    </div>
  );
}

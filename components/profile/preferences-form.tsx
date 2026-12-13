"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChoiceChips } from "@/components/shared/choice-chips";
import { TimezoneSelect } from "@/components/shared/timezone-select";
import { SPIRITUAL_GOALS, STUDY_INTERESTS } from "@/lib/constants";
import { updatePreferences } from "@/app/actions/profile";

export interface PreferencesValue {
  timezone: string;
  readingTime: string;
  prayerTime: string;
  preferredTranslation: string;
  leaderboardOptIn: boolean;
  interests: string[];
  goals: string[];
}

export function PreferencesForm({ initial, translations }: { initial: PreferencesValue; translations: { id: string; name: string }[] }) {
  const [v, setV] = useState(initial);
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<PreferencesValue>) => setV((x) => ({ ...x, ...patch }));
  const interestOptions = [...new Set([...STUDY_INTERESTS, ...initial.interests])];
  const goalOptions = [...new Set([...SPIRITUAL_GOALS, ...initial.goals])];

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await updatePreferences(v);
          if (result.ok) toast.success(result.message);
          else toast.error(result.error);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="pref-tz">Timezone</Label>
          <TimezoneSelect id="pref-tz" value={v.timezone} onChange={(timezone) => set({ timezone })} />
          <p className="text-xs text-muted-foreground">Your days, streaks and reminders follow this timezone.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="pref-read">Bible reading reminder</Label>
          <Input id="pref-read" type="time" value={v.readingTime} onChange={(e) => set({ readingTime: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pref-pray">Prayer reminder</Label>
          <Input id="pref-pray" type="time" value={v.prayerTime} onChange={(e) => set({ prayerTime: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pref-tr">Preferred translation</Label>
          <Select value={v.preferredTranslation} onValueChange={(preferredTranslation) => set({ preferredTranslation })}>
            <SelectTrigger id="pref-tr" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {translations.map((t) => <SelectItem key={t.id} value={t.id}>{t.id} · {t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
        <Label htmlFor="pref-lb" className="block text-sm">
          <span className="block font-medium">Appear on my group&apos;s encouragement board</span>
          <span className="block text-xs font-normal text-muted-foreground">Shares your name and participation points with your group only.</span>
        </Label>
        <Switch id="pref-lb" checked={v.leaderboardOptIn} onCheckedChange={(leaderboardOptIn) => set({ leaderboardOptIn })} />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Study interests</p>
        <ChoiceChips label="Study interests" options={interestOptions} value={v.interests} onChange={(interests) => set({ interests })} max={20} />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Spiritual goals</p>
        <ChoiceChips label="Spiritual goals" options={goalOptions} value={v.goals} onChange={(goals) => set({ goals })} max={12} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save preferences"}</Button>
      </div>
    </form>
  );
}

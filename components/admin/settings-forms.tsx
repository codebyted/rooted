"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { setAppSetting, updatePointRule } from "@/app/actions/admin";

export function SettingToggle({
  settingKey,
  label,
  description,
  initial,
}: {
  settingKey: "leaderboards_enabled" | "auto_allocation_enabled";
  label: string;
  description: string;
  initial: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const id = `setting-${settingKey}`;
  return (
    <div className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div>
        <Label htmlFor={id} className="font-medium">{label}</Label>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch
        id={id}
        checked={value}
        disabled={pending}
        onCheckedChange={(checked) => {
          setValue(checked);
          startTransition(async () => {
            const result = await setAppSetting(settingKey, checked);
            if (result.ok) {
              toast.success(result.message);
              router.refresh();
            } else {
              setValue(!checked);
              toast.error(result.error);
            }
          });
        }}
      />
    </div>
  );
}

export function PointRuleRow({
  ruleKey,
  label,
  description,
  points,
  isActive,
}: {
  ruleKey: string;
  label: string;
  description: string;
  points: number;
  isActive: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(String(points));
  const [active, setActive] = useState(isActive);
  const [pending, startTransition] = useTransition();
  const dirty = Number(value) !== points || active !== isActive;
  const id = `rule-${ruleKey}`;

  const save = () =>
    startTransition(async () => {
      const result = await updatePointRule({ key: ruleKey, points: value, isActive: active });
      if (result.ok) {
        toast.success(result.message);
        router.refresh();
      } else toast.error(result.error);
    });

  return (
    <li className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto] sm:items-center">
      <div>
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex items-center gap-3">
        <Label htmlFor={`${id}-points`} className="sr-only">Points for {label}</Label>
        <Input
          id={`${id}-points`}
          type="number"
          inputMode="numeric"
          min={0}
          max={1000}
          className="h-10 w-20 text-right tabular-nums"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <span className="text-sm text-muted-foreground">pts</span>
        <Switch id={`${id}-active`} checked={active} onCheckedChange={setActive} aria-label={`${label} earns points`} />
        <Button size="sm" variant="outline" disabled={!dirty || pending} onClick={save}>Save</Button>
      </div>
    </li>
  );
}

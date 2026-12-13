"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { setLeaderboardOptIn } from "@/app/actions/progress";

export function LeaderboardToggle({ optedIn }: { optedIn: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-muted/50 p-3">
      <Label htmlFor="lb-optin" className="block text-sm">
        <span className="block font-medium">Show me on my group&apos;s board</span>
        <span className="block text-xs font-normal text-muted-foreground">Only your group sees your name and points. Off by default.</span>
      </Label>
      <Switch
        id="lb-optin"
        checked={optedIn}
        disabled={pending}
        onCheckedChange={(checked) =>
          startTransition(async () => {
            const result = await setLeaderboardOptIn(checked);
            if (result.ok) toast.success(result.message);
            else toast.error(result.error);
          })
        }
      />
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { setLeadershipAvailability } from "@/app/actions/profile";

export function LeadershipAvailability({ optedOut, unavailableUntil, adminExcluded }: { optedOut: boolean; unavailableUntil: string | null; adminExcluded: boolean }) {
  const [out, setOut] = useState(optedOut);
  const [until, setUntil] = useState(unavailableUntil ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-4">
      {adminExcluded ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">An administrator has paused leadership invitations for your account.</p>
      ) : null}
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="lead-optout" className="block">
          <span className="block text-sm font-medium">Pause leadership invitations</span>
          <span className="block text-xs font-normal text-muted-foreground">You won&apos;t be invited to lead until you switch this off.</span>
        </Label>
        <Switch id="lead-optout" checked={out} onCheckedChange={setOut} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lead-until">Away until (optional)</Label>
        <Input id="lead-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="max-w-xs" />
        <p className="text-xs text-muted-foreground">Travelling or in a busy season? We&apos;ll skip you until this date.</p>
      </div>
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await setLeadershipAvailability(out, until || null);
            if (result.ok) toast.success(result.message);
            else toast.error(result.error);
          })
        }
      >
        Save availability
      </Button>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Crown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { respondLeadership } from "@/app/actions/community";
import { formatDay } from "@/lib/dates";

export function LeadershipInvite({
  assignmentId,
  weekStart,
  status,
  groupName,
}: {
  assignmentId: string;
  weekStart: string;
  status: "scheduled" | "accepted";
  groupName: string;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  const respond = (response: "accept" | "decline" | "replacement") =>
    startTransition(async () => {
      const result = await respondLeadership(assignmentId, response, reason);
      if (result.ok) {
        toast.success(result.message);
        setOpen(false);
      } else toast.error(result.error);
    });

  return (
    <section className="surface flex flex-col gap-4 border-earth/30 bg-earth-soft/60 p-5 sm:flex-row sm:items-center">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-earth text-ivory">
        <Crown className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-heading text-lg font-semibold">
          {status === "scheduled" ? "You're invited to lead this week" : "You're leading this week"}
        </p>
        <p className="text-sm text-muted-foreground">
          {groupName} · week of {formatDay(weekStart, "d MMMM")}.{" "}
          {status === "scheduled" ? "Will you guide the study?" : "Prepare the session from your community page."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {status === "scheduled" ? (
          <Button onClick={() => respond("accept")} disabled={pending}>
            Accept
          </Button>
        ) : null}
        <Button variant="outline" onClick={() => setOpen(true)} disabled={pending}>
          {status === "scheduled" ? "Not this week" : "Step back"}
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Step back from this week?</DialogTitle>
            <DialogDescription>
              That&apos;s completely fine. We&apos;ll invite another member from your group. A short note helps your group leader.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="decline-reason">Reason (optional)</Label>
            <Textarea id="decline-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Travelling, unwell, busy week…" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => respond("replacement")} disabled={pending}>
              Find a replacement
            </Button>
            <Button variant="destructive" onClick={() => respond("decline")} disabled={pending}>
              Decline
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

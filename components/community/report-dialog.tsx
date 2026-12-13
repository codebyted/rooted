"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { reportContent } from "@/app/actions/community";
import type { ReportTarget } from "@/lib/constants";

export function ReportDialog({
  target,
  targetId,
  open,
  onOpenChange,
}: {
  target: ReportTarget;
  targetId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const submit = () =>
    startTransition(async () => {
      const result = await reportContent(target, targetId, { reason });
      if (result.ok) {
        toast.success(result.message);
        setReason("");
        onOpenChange(false);
      } else toast.error(result.error);
    });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this</DialogTitle>
          <DialogDescription>Your group leader will review it privately. The author won&apos;t see who reported it.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor={`report-${targetId}`}>What&apos;s the concern?</Label>
          <Textarea id={`report-${targetId}`} value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={pending || reason.trim().length < 3}>
            {pending ? "Sending…" : "Send report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

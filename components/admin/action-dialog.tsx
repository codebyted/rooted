"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/actions";

/**
 * Confirmation dialog for administrator actions. Optionally asks for a reason, which
 * is stored in the audit log by the database function the action calls.
 */
export function ActionDialog<T>({
  trigger,
  title,
  description,
  confirmLabel,
  destructive = false,
  reason,
  children,
  canConfirm = true,
  onConfirm,
  onDone,
}: {
  trigger: React.ReactNode;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** Ask for a reason. "required" needs at least 3 characters. */
  reason?: "optional" | "required";
  children?: React.ReactNode;
  canConfirm?: boolean;
  onConfirm: (reason: string) => Promise<ActionResult<T>>;
  onDone?: (data: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const reasonOk = reason !== "required" || text.trim().length >= 3;

  const confirm = () =>
    startTransition(async () => {
      const result = await onConfirm(text.trim());
      if (result.ok) {
        toast.success(result.message ?? "Done.");
        setOpen(false);
        setText("");
        onDone?.(result.data);
      } else {
        toast.error(result.error);
      }
    });

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        {reason ? (
          <div className="space-y-2">
            <Label htmlFor="admin-action-reason">
              Reason{reason === "optional" ? <span className="ml-1 font-normal text-muted-foreground">(optional)</span> : null}
            </Label>
            <Textarea
              id="admin-action-reason"
              value={text}
              maxLength={500}
              onChange={(e) => setText(e.target.value)}
              placeholder="Recorded in the audit log"
            />
          </div>
        ) : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={confirm} disabled={pending || !reasonOk || !canConfirm}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

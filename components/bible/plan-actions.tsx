"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { managePlan } from "@/app/actions/bible";

type Status = "active" | "paused" | "completed" | null;

export function PlanActions({ planId, status }: { planId: string; status: Status }) {
  const [pending, startTransition] = useTransition();
  const run = (action: "start" | "pause" | "resume" | "restart" | "leave") =>
    startTransition(async () => {
      const result = await managePlan(planId, action);
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });

  if (!status) {
    return (
      <Button size="lg" onClick={() => run("start")} disabled={pending}>
        Start this plan
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {status === "active" ? (
        <Button variant="outline" onClick={() => run("pause")} disabled={pending}>Pause</Button>
      ) : null}
      {status === "paused" ? <Button onClick={() => run("resume")} disabled={pending}>Resume</Button> : null}
      <Confirm
        trigger={<Button variant="outline" disabled={pending}>Restart</Button>}
        title="Restart this plan?"
        text="Your progress will be cleared and you'll begin again at day one."
        action="Restart"
        onConfirm={() => run("restart")}
      />
      <Confirm
        trigger={<Button variant="ghost" disabled={pending}>Leave plan</Button>}
        title="Leave this plan?"
        text="Your progress on this plan will be removed. Points you've earned are kept."
        action="Leave plan"
        onConfirm={() => run("leave")}
      />
    </div>
  );
}

function Confirm({ trigger, title, text, action, onConfirm }: { trigger: React.ReactNode; title: string; text: string; action: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

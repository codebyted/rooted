"use client";

import { useState, useTransition } from "react";
import { CircleCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { completeSession } from "@/app/actions/community";

export function CompleteSession({ sessionId, initialSummary, completed }: { sessionId: string; initialSummary: string; completed: boolean }) {
  const [summary, setSummary] = useState(initialSummary);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-3">
      <Label htmlFor="summary">Session summary</Label>
      <Textarea id="summary" className="min-h-28" maxLength={10000} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What did the group discuss? Any prayer points to carry forward?" />
      <div className="flex justify-end">
        <Button
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await completeSession(sessionId, summary);
              if (result.ok) toast.success(result.message);
              else toast.error(result.error);
            })
          }
        >
          <CircleCheck className="size-4" aria-hidden="true" />
          {completed ? "Update summary" : "Mark session complete"}
        </Button>
      </div>
    </div>
  );
}

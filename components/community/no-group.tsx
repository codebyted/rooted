"use client";

import { useTransition } from "react";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { requestGroupPlacement } from "@/app/actions/profile";

export function NoGroup({ autoAllocation }: { autoAllocation: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <EmptyState
      icon={Users}
      title="You're not in a group yet"
      description={
        autoAllocation
          ? "Groups are small communities that study and pray together each week. We'll place you in the group with the most room."
          : "An administrator will place you in a small group soon. You'll get a notification when it happens."
      }
      action={
        autoAllocation ? (
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await requestGroupPlacement();
                if (result.ok) toast.success(result.message);
                else toast.error(result.error);
              })
            }
          >
            {pending ? "Finding a group…" : "Join a group"}
          </Button>
        ) : undefined
      }
    />
  );
}

"use client";

import { useRouter } from "next/navigation";
import { Plus, Scale, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/admin/action-dialog";
import { GroupFormDialog } from "@/components/admin/group-form-dialog";
import { allocateUnassigned, rebalanceGroups } from "@/app/actions/admin";

export function GroupTools({ unassigned }: { unassigned: number }) {
  const router = useRouter();
  return (
    <>
      <GroupFormDialog trigger={<Button><Plus className="size-4" aria-hidden="true" />New group</Button>} />
      <ActionDialog
        trigger={
          <Button variant="outline" disabled={unassigned === 0}>
            <UserPlus className="size-4" aria-hidden="true" />
            Place unassigned{unassigned ? ` (${unassigned})` : ""}
          </Button>
        }
        title="Place members without a group?"
        description="Each onboarded, active member without a group joins the smallest group that has room. They'll be notified."
        confirmLabel="Place members"
        onConfirm={() => allocateUnassigned()}
        onDone={() => router.refresh()}
      />
      <ActionDialog
        trigger={<Button variant="outline"><Scale className="size-4" aria-hidden="true" />Rebalance</Button>}
        title="Rebalance groups?"
        description="Members are moved from the largest groups to the smallest until sizes differ by at most one. Group leaders and members with an upcoming leadership week stay where they are. The most recently joined members move first. Everyone moved is notified."
        confirmLabel="Rebalance"
        onConfirm={() => rebalanceGroups()}
        onDone={() => router.refresh()}
      />
    </>
  );
}

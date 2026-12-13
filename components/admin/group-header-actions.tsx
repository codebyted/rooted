"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ActionDialog } from "@/components/admin/action-dialog";
import { GroupFormDialog, type GroupFormValues } from "@/components/admin/group-form-dialog";
import { archiveGroup, setGroupLeader } from "@/app/actions/admin";

export function GroupHeaderActions({
  groupId,
  name,
  memberCount,
  initial,
}: {
  groupId: string;
  name: string;
  memberCount: number;
  initial: GroupFormValues;
}) {
  const router = useRouter();
  const [reallocate, setReallocate] = useState(true);
  return (
    <>
      <GroupFormDialog groupId={groupId} initial={initial} trigger={<Button variant="outline"><Pencil className="size-4" aria-hidden="true" />Edit</Button>} />
      <ActionDialog
        trigger={<Button variant="ghost"><Archive className="size-4" aria-hidden="true" />Archive</Button>}
        title={`Archive ${name}?`}
        description="The group closes: upcoming leadership weeks are cancelled and group prayer requests become private. Posts and history are kept. This can't be undone from the app."
        confirmLabel="Archive group"
        destructive
        onConfirm={() => archiveGroup(groupId, reallocate)}
        onDone={() => router.push("/admin/groups")}
      >
        {memberCount > 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-border p-3">
            <Checkbox id="reallocate" checked={reallocate} onCheckedChange={(v) => setReallocate(v === true)} className="mt-0.5" />
            <Label htmlFor="reallocate" className="block font-normal leading-snug">
              Place its {memberCount} member{memberCount === 1 ? "" : "s"} in other groups
              <span className="block text-xs text-muted-foreground">Otherwise they&apos;ll be without a group until you place them.</span>
            </Label>
          </div>
        ) : null}
      </ActionDialog>
    </>
  );
}

export function ClearLeaderButton({ groupId }: { groupId: string }) {
  const router = useRouter();
  return (
    <ActionDialog
      trigger={<Button variant="ghost" size="sm">Clear</Button>}
      title="Remove the group leader?"
      description="The group will have no ongoing leader until you choose one. Weekly study leaders are not affected."
      confirmLabel="Remove leader"
      onConfirm={() => setGroupLeader(groupId, null)}
      onDone={() => router.refresh()}
    />
  );
}

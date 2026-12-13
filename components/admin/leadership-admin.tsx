"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ActionDialog } from "@/components/admin/action-dialog";
import { NativeSelect } from "@/components/admin/native-select";
import { overrideLeader, runLeadershipRotation } from "@/app/actions/admin";
import { formatDay } from "@/lib/dates";

export function OverrideLeaderButton({
  groupId,
  groupName,
  weekStart,
  currentUserId,
  members,
}: {
  groupId: string;
  groupName: string;
  weekStart: string;
  currentUserId: string | null;
  members: { id: string; fullName: string }[];
}) {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const choices = members.filter((m) => m.id !== currentUserId);
  return (
    <ActionDialog
      trigger={
        <Button variant="ghost" size="sm" disabled={choices.length === 0}>
          <UserCog className="size-4" aria-hidden="true" />
          {currentUserId ? "Reassign" : "Assign"}
        </Button>
      }
      title={`${currentUserId ? "Reassign" : "Assign"} the week of ${formatDay(weekStart, "d MMMM")}`}
      description={`${groupName}. ${currentUserId ? "The current leader is thanked and notified. " : ""}The new leader is notified. Overrides are recorded with your reason.`}
      confirmLabel="Save"
      reason="required"
      canConfirm={Boolean(userId)}
      onConfirm={(reason) => overrideLeader(groupId, weekStart, userId, reason)}
      onDone={() => {
        setUserId("");
        router.refresh();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor={`override-${groupId}-${weekStart}`}>Leader</Label>
        <NativeSelect id={`override-${groupId}-${weekStart}`} className="w-full" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Choose a member</option>
          {choices.map((m) => (
            <option key={m.id} value={m.id}>{m.fullName}</option>
          ))}
        </NativeSelect>
      </div>
    </ActionDialog>
  );
}

export function RunRotationButton() {
  const router = useRouter();
  return (
    <ActionDialog
      trigger={<Button variant="outline"><RefreshCw className="size-4" aria-hidden="true" />Run rotation now</Button>}
      title="Run the leadership rotation?"
      description="Every active group without a leader for this week or next gets one: the eligible member who has led least recently. Existing assignments are not changed. It also runs automatically every hour, using each group's timezone."
      confirmLabel="Run rotation"
      onConfirm={() => runLeadershipRotation()}
      onDone={() => router.refresh()}
    />
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, ArrowRightLeft, RotateCcw, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { ActionDialog } from "@/components/admin/action-dialog";
import { NativeSelect } from "@/components/admin/native-select";
import {
  moveMember, removeMember, setLeadershipExclusion, setUserRole, setUserStatus,
} from "@/app/actions/admin";

interface Props {
  userId: string;
  name: string;
  isSelf: boolean;
  status: "active" | "suspended";
  roles: string[];
  onboarded: boolean;
  group: { id: string; name: string } | null;
  groups: { id: string; name: string }[];
  excluded: boolean;
  exclusionNote: string | null;
}

export function UserAdminPanel(props: Props) {
  const router = useRouter();
  const refresh = () => router.refresh();
  const [pending, startTransition] = useTransition();
  const [targetGroup, setTargetGroup] = useState("");
  const [note, setNote] = useState(props.exclusionNote ?? "");
  const isAdmin = props.roles.includes("admin");
  const isLeader = props.roles.includes("group_leader");
  const otherGroups = props.groups.filter((g) => g.id !== props.group?.id);

  const toggle = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) {
        toast.success(result.message ?? "Saved.");
        refresh();
      } else toast.error(result.error ?? "Something went wrong.");
    });

  return (
    <div className="space-y-4">
      <section className="surface space-y-4 p-5">
        <h2 className="text-lg font-semibold">Group placement</h2>
        <p className="text-sm text-muted-foreground">
          {props.group ? <>Currently in <span className="font-medium text-foreground">{props.group.name}</span>.</> : props.onboarded ? "Not in a group." : "They haven't finished onboarding yet, so they aren't placed in a group."}
        </p>
        <div className="flex flex-wrap gap-2">
          <ActionDialog
            trigger={
              <Button variant="outline" disabled={otherGroups.length === 0 || props.status !== "active"}>
                <ArrowRightLeft className="size-4" aria-hidden="true" />
                {props.group ? "Move to another group" : "Place in a group"}
              </Button>
            }
            title={props.group ? `Move ${props.name}` : `Place ${props.name} in a group`}
            description="They'll be notified and will see their new group right away. Group posts they wrote stay with the old group."
            confirmLabel="Move"
            reason="optional"
            canConfirm={Boolean(targetGroup)}
            onConfirm={(reason) => moveMember(props.userId, targetGroup, reason)}
            onDone={() => {
              setTargetGroup("");
              refresh();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="move-group">New group</Label>
              <NativeSelect id="move-group" value={targetGroup} onChange={(e) => setTargetGroup(e.target.value)} className="w-full">
                <option value="">Choose a group</option>
                {otherGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </NativeSelect>
            </div>
          </ActionDialog>
          {props.group ? (
            <ActionDialog
              trigger={
                <Button variant="ghost">
                  <UserMinus className="size-4" aria-hidden="true" />
                  Remove from group
                </Button>
              }
              title={`Remove ${props.name} from ${props.group.name}?`}
              description="Their upcoming leadership weeks are reassigned and their group prayer requests become private. They won't be placed in another group automatically."
              confirmLabel="Remove"
              destructive
              reason="optional"
              onConfirm={(reason) => removeMember(props.userId, reason)}
              onDone={refresh}
            />
          ) : null}
        </div>
      </section>

      <section className="surface space-y-4 p-5">
        <h2 className="text-lg font-semibold">Roles</h2>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="role-leader" className="font-medium">Group leader</Label>
            <p className="text-sm text-muted-foreground">Usually set by choosing the leader on a group&apos;s page.</p>
          </div>
          <Switch
            id="role-leader"
            checked={isLeader}
            disabled={pending}
            onCheckedChange={(checked) => toggle(() => setUserRole(props.userId, "group_leader", checked))}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="role-admin" className="font-medium">Administrator</Label>
            <p className="text-sm text-muted-foreground">
              {props.isSelf ? "You can't remove your own administrator role." : "Full access to administration. Never includes private journals or prayers."}
            </p>
          </div>
          <Switch
            id="role-admin"
            checked={isAdmin}
            disabled={pending || props.isSelf}
            onCheckedChange={(checked) => toggle(() => setUserRole(props.userId, "admin", checked))}
          />
        </div>
      </section>

      <section className="surface space-y-4 p-5">
        <h2 className="text-lg font-semibold">Leadership rotation</h2>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="exclude-rotation" className="font-medium">Leave out of the rotation</Label>
            <p className="text-sm text-muted-foreground">They won&apos;t be invited to lead weekly studies.</p>
          </div>
          <Switch
            id="exclude-rotation"
            checked={props.excluded}
            disabled={pending}
            onCheckedChange={(checked) => toggle(() => setLeadershipExclusion(props.userId, checked, note))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="exclusion-note">Private note for administrators</Label>
          <div className="flex gap-2">
            <Input id="exclusion-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. New believer, revisit in March" />
            <Button
              variant="outline"
              disabled={pending || note === (props.exclusionNote ?? "")}
              onClick={() => toggle(() => setLeadershipExclusion(props.userId, props.excluded, note))}
            >
              Save
            </Button>
          </div>
        </div>
      </section>

      {!props.isSelf ? (
        <section className="surface space-y-3 p-5">
          <h2 className="text-lg font-semibold">Account</h2>
          {props.status === "active" ? (
            <>
              <p className="text-sm text-muted-foreground">
                Suspending blocks sign-in immediately, removes them from group leadership and reassigns their upcoming weeks. Their data is kept.
              </p>
              <ActionDialog
                trigger={
                  <Button variant="destructive">
                    <Ban className="size-4" aria-hidden="true" />
                    Suspend account
                  </Button>
                }
                title={`Suspend ${props.name}?`}
                description="They will be signed out and unable to sign in until you restore the account."
                confirmLabel="Suspend"
                destructive
                reason="required"
                onConfirm={(reason) => setUserStatus(props.userId, "suspended", reason)}
                onDone={refresh}
              />
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">This account is suspended. Restoring it lets them sign in again.</p>
              <ActionDialog
                trigger={
                  <Button>
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Restore account
                  </Button>
                }
                title={`Restore ${props.name}?`}
                description="They'll be able to sign in again. They may need to be placed back in a group."
                confirmLabel="Restore"
                reason="optional"
                onConfirm={(reason) => setUserStatus(props.userId, "active", reason)}
                onDone={refresh}
              />
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRightLeft, Crown, MoreHorizontal, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/shared/user-avatar";
import { NativeSelect } from "@/components/admin/native-select";
import { moveMember, setGroupLeader } from "@/app/actions/admin";
import { formatShortDate } from "@/lib/dates";

interface Member {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  joinedAt: string;
}

export function GroupMembersAdmin({
  groupId,
  leaderId,
  members,
  otherGroups,
  editable,
}: {
  groupId: string;
  leaderId: string | null;
  members: Member[];
  otherGroups: { id: string; name: string }[];
  editable: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [moving, setMoving] = useState<Member | null>(null);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) {
        toast.success(result.message ?? "Saved.");
        after?.();
        router.refresh();
      } else toast.error(result.error ?? "Something went wrong.");
    });

  return (
    <>
      <ul className="divide-y divide-border">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 py-3">
            <UserAvatar name={m.fullName} src={m.avatarUrl} className="size-9" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-sm font-medium">
                {m.fullName}
                {m.id === leaderId ? <Badge variant="secondary"><Crown className="size-3" aria-hidden="true" />Leader</Badge> : null}
              </p>
              <p className="text-xs text-muted-foreground">Joined {formatShortDate(m.joinedAt)}</p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${m.fullName}`} disabled={pending}>
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/admin/users/${m.id}`}><UserRound className="size-4" aria-hidden="true" />View member</Link>
                </DropdownMenuItem>
                {editable && m.id !== leaderId ? (
                  <DropdownMenuItem onSelect={() => run(() => setGroupLeader(groupId, m.id))}>
                    <Crown className="size-4" aria-hidden="true" />Make group leader
                  </DropdownMenuItem>
                ) : null}
                {editable && otherGroups.length > 0 ? (
                  <DropdownMenuItem
                    onSelect={() => {
                      setTarget("");
                      setReason("");
                      setMoving(m);
                    }}
                  >
                    <ArrowRightLeft className="size-4" aria-hidden="true" />Move to another group
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>

      <Dialog open={moving !== null} onOpenChange={(open) => !open && !pending && setMoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move {moving?.fullName}</DialogTitle>
            <DialogDescription>
              {moving?.id === leaderId ? "They lead this group now, so the group will need a new leader. " : ""}
              They&apos;ll be notified and see their new group right away.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="move-target">New group</Label>
            <NativeSelect id="move-target" className="w-full" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose a group</option>
              {otherGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor="move-reason">Reason <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="move-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="Recorded in the audit log" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setMoving(null)} disabled={pending}>Cancel</Button>
            <Button
              disabled={pending || !target || !moving}
              onClick={() => moving && run(() => moveMember(moving.id, target, reason), () => setMoving(null))}
            >
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

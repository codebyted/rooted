import type { Metadata } from "next";
import { Crown } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getGroupMembers } from "@/lib/data/group";
import { formatShortDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Group members" };

export default async function MembersPage() {
  const viewer = await requireMember();
  const group = viewer.group!;
  const supabase = await createClient();
  const members = await getGroupMembers(supabase, group.id);
  return (
    <div>
      <PageHeader title="Members" description={`${members.length} people growing together in ${group.name}.`} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => (
          <li key={m.id} className="surface flex gap-3 p-4">
            <UserAvatar name={m.fullName} src={m.avatarUrl} className="size-12" />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-medium">
                {m.fullName}
                {m.id === viewer.id ? <span className="text-xs font-normal text-muted-foreground">(you)</span> : null}
                {m.id === group.leaderId ? <Crown className="size-3.5 text-earth" aria-label="Group leader" /> : null}
              </p>
              <p className="text-xs text-muted-foreground">Joined {formatShortDate(m.joinedAt)}</p>
              {m.bio ? <p className="mt-1.5 line-clamp-3 text-sm text-foreground/85">{m.bio}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

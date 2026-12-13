import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { NativeSelect } from "@/components/admin/native-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/server";
import { getActiveGroups } from "@/lib/data/admin";
import { ROLE_LABEL, type AppRole } from "@/lib/constants";
import { formatShortDate, timeAgo } from "@/lib/dates";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Members" };

const PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const params = await searchParams;
  const q = one(params.q).trim().slice(0, 100);
  const status = ["active", "suspended"].includes(one(params.status)) ? (one(params.status) as "active" | "suspended") : "";
  const role = ["member", "group_leader", "admin"].includes(one(params.role)) ? (one(params.role) as AppRole) : "";
  const groupParam = one(params.group);
  const unassigned = groupParam === "none";
  const group = UUID.test(groupParam) ? groupParam : "";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);

  const supabase = await createClient();
  const [groups, { data: rows, error }] = await Promise.all([
    getActiveGroups(supabase),
    supabase.rpc("admin_list_users", {
      p_search: q || undefined,
      p_status: status || undefined,
      p_role: role || undefined,
      p_group: group || undefined,
      p_unassigned: unassigned,
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    }),
  ]);
  const users = rows ?? [];
  const total = Number(users[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (n: number) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (status) sp.set("status", status);
    if (role) sp.set("role", role);
    if (groupParam) sp.set("group", groupParam);
    if (n > 1) sp.set("page", String(n));
    const s = sp.toString();
    return s ? `/admin/users?${s}` : "/admin/users";
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Administration" title="Members" description="Find people, review participation, manage roles and group placement." />

      <form method="get" role="search" className="surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto]">
        <label className="relative block">
          <span className="sr-only">Search by name or email</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={q} placeholder="Search name or email" className="pl-10" />
        </label>
        <NativeSelect name="status" defaultValue={status} aria-label="Account status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </NativeSelect>
        <NativeSelect name="role" defaultValue={role} aria-label="Role">
          <option value="">Any role</option>
          <option value="group_leader">Group leaders</option>
          <option value="admin">Administrators</option>
        </NativeSelect>
        <NativeSelect name="group" defaultValue={groupParam} aria-label="Group">
          <option value="">Any group</option>
          <option value="none">Without a group</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </NativeSelect>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1 lg:flex-none">Filter</Button>
          {q || status || role || groupParam ? (
            <Button asChild variant="ghost">
              <Link href="/admin/users">Clear</Link>
            </Button>
          ) : null}
        </div>
      </form>

      {error ? (
        <p role="alert" className="text-sm text-destructive">We couldn&apos;t load members. Refresh the page to try again.</p>
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No members found" description="Try a different search or clear the filters." />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">{plural(total, "member")}</p>
          <div className="surface overflow-x-auto">
            <table className="w-full min-w-3xl text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">Member</th>
                  <th scope="col" className="px-4 py-3 font-medium">Group</th>
                  <th scope="col" className="px-4 py-3 font-medium">Roles</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Points</th>
                  <th scope="col" className="px-4 py-3 font-medium">Last active</th>
                  <th scope="col" className="px-4 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 rounded-lg focus-visible:outline-2">
                        <UserAvatar name={u.full_name || u.email} src={u.avatar_url} className="size-9" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium hover:underline">{u.full_name || "Unnamed member"}</span>
                          <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                        </span>
                        {u.status === "suspended" ? <Badge variant="destructive">Suspended</Badge> : null}
                        {!u.onboarding_completed ? <Badge variant="outline">Not onboarded</Badge> : null}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{u.group_name ?? <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap gap-1">
                        {u.roles.filter((r) => r !== "member").map((r) => (
                          <Badge key={r} variant="secondary">{ROLE_LABEL[r]}</Badge>
                        ))}
                        {u.roles.every((r) => r === "member") ? <span className="text-muted-foreground">Member</span> : null}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{Number(u.points_total).toLocaleString()}</td>
                    <td className="px-4 py-3 text-muted-foreground">{u.last_active_at ? timeAgo(u.last_active_at) : "Never"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatShortDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 ? (
            <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
              <Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : undefined}>
                <Link href={pageHref(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined}>
                  <ChevronLeft className="size-4" aria-hidden="true" /> Previous
                </Link>
              </Button>
              <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
              <Button asChild variant="outline" size="sm" className={page >= pages ? "pointer-events-none opacity-50" : undefined}>
                <Link href={pageHref(page + 1)} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined}>
                  Next <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}

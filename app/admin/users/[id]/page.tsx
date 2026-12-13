import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Lock, Medal, Sprout, Users } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { UserAvatar } from "@/components/shared/user-avatar";
import { UserAdminPanel } from "@/components/admin/user-admin-panel";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getActiveGroups, getAdminUserOverview } from "@/lib/data/admin";
import { LEADERSHIP_STATUS_LABEL, POINT_RULE_LABELS, ROLE_LABEL, type AppRole, type LeadershipStatus } from "@/lib/constants";
import { formatDay, formatShortDate, timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Member" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHOD_LABEL: Record<string, string> = {
  auto: "Automatic",
  manual: "Moved by an administrator",
  rebalance: "Rebalanced",
  rotation: "Rotation",
  replacement: "Replacement",
  override: "Override",
};

export default async function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireAdmin();
  const supabase = await createClient();
  const [user, groups] = await Promise.all([getAdminUserOverview(supabase, id), getActiveGroups(supabase)]);
  if (!user) notFound();

  const totalPoints = user.points_by_activity.reduce((sum, p) => sum + Number(p.points), 0);

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All members
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <UserAvatar name={user.full_name || user.email || "Member"} src={user.avatar_url} className="size-16 text-lg" />
        <PageHeader
          className="mb-0 flex-1 sm:mb-0"
          title={user.full_name || "Unnamed member"}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <span>{user.email}</span>
              {user.status === "suspended" ? <Badge variant="destructive">Suspended</Badge> : null}
              {(user.roles as AppRole[]).filter((r) => r !== "member").map((r) => (
                <Badge key={r} variant="secondary">{ROLE_LABEL[r] ?? r}</Badge>
              ))}
              {!user.email_confirmed_at ? <Badge variant="outline">Email not confirmed</Badge> : null}
            </span>
          }
        />
      </div>

      <p className="flex items-start gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0 text-sage" aria-hidden="true" />
        Journal entries, study notes and private prayer requests belong to the member alone. They are not available to administrators.
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section aria-label="Participation" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Points" value={totalPoints.toLocaleString()} icon={Medal} />
            <StatCard label="Studies done" value={user.studies_completed} icon={BookOpen} />
            <StatCard label="Habit days" value={user.habit_days_30d} hint="Last 30 days" icon={Sprout} />
            <StatCard label="Sessions attended" value={user.sessions_attended} icon={Users} />
          </section>

          <section className="surface p-5">
            <SectionHeading title="Details" />
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Joined</dt><dd className="font-medium">{formatShortDate(user.created_at)}</dd></div>
              <div><dt className="text-muted-foreground">Last active</dt><dd className="font-medium">{user.last_active_at ? timeAgo(user.last_active_at) : "Never"}</dd></div>
              <div><dt className="text-muted-foreground">Onboarding</dt><dd className="font-medium">{user.onboarding_completed_at ? `Completed ${formatShortDate(user.onboarding_completed_at)}` : "Not finished"}</dd></div>
              <div><dt className="text-muted-foreground">Group</dt><dd className="font-medium">{user.group ? <Link className="hover:underline" href={`/admin/groups/${user.group.id}`}>{user.group.name}</Link> : "None"}</dd></div>
              <div><dt className="text-muted-foreground">Achievements</dt><dd className="font-medium">{user.achievements}</dd></div>
              <div>
                <dt className="text-muted-foreground">Leadership</dt>
                <dd className="font-medium">
                  {user.eligibility?.admin_excluded ? "Left out by an administrator" : user.eligibility?.opted_out ? "Opted out" : user.eligibility?.unavailable_until ? `Unavailable until ${formatDay(user.eligibility.unavailable_until, "d MMM")}` : "Available"}
                </dd>
              </div>
            </dl>
            {user.bio ? <p className="mt-4 border-t border-border pt-4 text-sm">{user.bio}</p> : null}
          </section>

          <section className="surface p-5">
            <SectionHeading title="Points by activity" description="All time" />
            {user.points_by_activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No points yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th scope="col" className="py-2 font-medium">Activity</th>
                    <th scope="col" className="py-2 text-right font-medium">Days</th>
                    <th scope="col" className="py-2 text-right font-medium">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {user.points_by_activity.map((p) => (
                    <tr key={p.rule} className="border-b border-border/60 last:border-0">
                      <td className="py-2">{POINT_RULE_LABELS[p.rule] ?? p.rule}</td>
                      <td className="py-2 text-right tabular-nums">{p.days}</td>
                      <td className="py-2 text-right tabular-nums">{Number(p.points).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="surface p-5">
              <SectionHeading title="Group history" />
              {user.membership_history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No group history.</p>
              ) : (
                <ol className="space-y-3 text-sm">
                  {user.membership_history.map((m, i) => (
                    <li key={`${m.group}-${m.joined_at}-${i}`} className="border-l-2 border-sage pl-3">
                      <p className="font-medium">{m.group}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatShortDate(m.joined_at)} – {m.left_at ? formatShortDate(m.left_at) : "now"} · {METHOD_LABEL[m.method] ?? m.method}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className="surface p-5">
              <SectionHeading title="Leadership weeks" description="Most recent 20" />
              {user.leadership_history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Hasn&apos;t led yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {user.leadership_history.map((l, i) => (
                    <li key={`${l.week_start}-${i}`} className="flex items-center justify-between gap-2">
                      <span>
                        <span className="font-medium">{formatDay(l.week_start, "d MMM yyyy")}</span>
                        <span className="text-muted-foreground"> · {l.group}</span>
                      </span>
                      <Badge variant="outline">{LEADERSHIP_STATUS_LABEL[l.status as LeadershipStatus] ?? l.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        <UserAdminPanel
          userId={user.id}
          name={user.full_name || "this member"}
          isSelf={user.id === viewer.id}
          status={user.status}
          roles={user.roles}
          onboarded={Boolean(user.onboarding_completed_at)}
          group={user.group ? { id: user.group.id, name: user.group.name } : null}
          groups={groups.map((g) => ({ id: g.id, name: g.name }))}
          excluded={Boolean(user.eligibility?.admin_excluded)}
          exclusionNote={user.eligibility?.note ?? null}
        />
      </div>
    </div>
  );
}

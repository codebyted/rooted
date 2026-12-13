import type { Metadata } from "next";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { PointRuleRow, SettingToggle } from "@/components/admin/settings-forms";
import { createClient } from "@/lib/supabase/server";
import { getSetting } from "@/lib/data/progress";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const [leaderboards, autoAllocation, { data: rules }] = await Promise.all([
    getSetting(supabase, "leaderboards_enabled", true),
    getSetting(supabase, "auto_allocation_enabled", true),
    supabase.from("point_rules").select("key, label, description, points, is_active").order("label"),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Administration" title="Settings" description="Community-wide options. Every change is recorded in the audit log." />

      <section className="surface p-5">
        <SectionHeading title="Community" />
        <div className="divide-y divide-border">
          <SettingToggle
            settingKey="leaderboards_enabled"
            label="Encouragement board"
            description="Show friendly, opt-in participation highlights inside each group. Members still choose whether to appear."
            initial={leaderboards}
          />
          <SettingToggle
            settingKey="auto_allocation_enabled"
            label="Automatic group placement"
            description="Place members in the smallest group with room when they finish onboarding. When off, place them yourself from Groups."
            initial={autoAllocation}
          />
        </div>
      </section>

      <section className="surface p-5">
        <SectionHeading
          title="Participation points"
          description="Points are awarded by the server, at most once per activity per day. Changes apply to new activity only."
        />
        <ul className="divide-y divide-border">
          {(rules ?? []).map((r) => (
            <PointRuleRow key={r.key} ruleKey={r.key} label={r.label} description={r.description} points={r.points} isActive={r.is_active} />
          ))}
        </ul>
      </section>
    </div>
  );
}

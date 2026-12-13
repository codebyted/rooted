import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonClient, configured, signIn, type Client } from "./clients";

/*
 * Seeded accounts: member@ (Grace) and leader@ (Daniel) share the Cornerstone group;
 * other@ (Samuel) is in Living Water; admin@ is an administrator.
 */
describe.skipIf(!configured)("privacy and row-level security", () => {
  let grace: Client, daniel: Client, samuel: Client, admin: Client;
  let graceId: string;
  const cleanup: (() => PromiseLike<unknown>)[] = [];

  beforeAll(async () => {
    const [g, d, s, a] = await Promise.all([
      signIn("member@rooted.test"),
      signIn("leader@rooted.test"),
      signIn("other@rooted.test"),
      signIn("admin@rooted.test"),
    ]);
    grace = g.client;
    daniel = d.client;
    samuel = s.client;
    admin = a.client;
    graceId = g.userId;
  });

  afterAll(async () => {
    for (const fn of cleanup.reverse()) await fn();
  });

  describe("journal", () => {
    let entryId: string;

    beforeAll(async () => {
      const { data, error } = await grace
        .from("journal_entries")
        .insert({ title: "Integration test entry", content: "Only Grace should ever read this.", category: "personal" })
        .select("id")
        .single();
      if (error) throw error;
      entryId = data.id;
      cleanup.push(() => grace.from("journal_entries").delete().eq("id", entryId));
    });

    it("is readable by its owner", async () => {
      const { data } = await grace.from("journal_entries").select("id, content").eq("id", entryId);
      expect(data).toHaveLength(1);
    });

    it("is invisible to group mates, other members and administrators", async () => {
      for (const client of [daniel, samuel, admin]) {
        const { data, error } = await client.from("journal_entries").select("id").eq("id", entryId);
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
    });

    it("cannot be changed or deleted by an administrator", async () => {
      await admin.from("journal_entries").update({ title: "changed" }).eq("id", entryId);
      await admin.from("journal_entries").delete().eq("id", entryId);
      const { data } = await grace.from("journal_entries").select("title").eq("id", entryId).single();
      expect(data?.title).toBe("Integration test entry");
    });

    it("cannot be created for someone else", async () => {
      const { error } = await samuel.from("journal_entries").insert({ title: "spoof", category: "personal", user_id: graceId } as never);
      expect(error).not.toBeNull();
    });
  });

  describe("prayer requests", () => {
    let privateId: string;
    let groupId: string;

    beforeAll(async () => {
      const p = await grace.from("prayer_requests").insert({ title: "Private test prayer", category: "other", visibility: "private" }).select("id").single();
      const g = await grace.from("prayer_requests").insert({ title: "Group test prayer", category: "other", visibility: "group" }).select("id").single();
      if (p.error || g.error) throw p.error ?? g.error;
      privateId = p.data.id;
      groupId = g.data.id;
      cleanup.push(() => grace.from("prayer_requests").delete().in("id", [privateId, groupId]));
    });

    it("keeps private requests to their owner, even from administrators", async () => {
      for (const client of [daniel, samuel, admin]) {
        const { data } = await client.from("prayer_requests").select("id").eq("id", privateId);
        expect(data).toEqual([]);
      }
    });

    it("shares group requests with the group only", async () => {
      const mate = await daniel.from("prayer_requests").select("id").eq("id", groupId);
      expect(mate.data).toHaveLength(1);
      const outsider = await samuel.from("prayer_requests").select("id").eq("id", groupId);
      expect(outsider.data).toEqual([]);
    });

    it("does not let a group mate edit someone else's request", async () => {
      await daniel.from("prayer_requests").update({ title: "edited by Daniel" }).eq("id", groupId);
      const { data } = await grace.from("prayer_requests").select("title").eq("id", groupId).single();
      expect(data?.title).toBe("Group test prayer");
    });
  });

  describe("participation points and roles", () => {
    it("cannot be written directly by members", async () => {
      const ledger = await grace.from("points_ledger").insert({ user_id: graceId, rule_key: "prayer", points: 1000, activity_date: "2026-12-12" } as never);
      expect(ledger.error).not.toBeNull();
      const role = await grace.from("user_roles").insert({ user_id: graceId, role: "admin" } as never);
      expect(role.error).not.toBeNull();
    });

    it("does not let members change their own account status", async () => {
      const { error } = await grace.from("profiles").update({ status: "active" } as never).eq("id", graceId);
      expect(error).not.toBeNull();
    });

    it("shows each member only their own ledger", async () => {
      const { data } = await grace.from("points_ledger").select("user_id");
      expect((data ?? []).every((row) => row.user_id === graceId)).toBe(true);
    });
  });

  describe("groups", () => {
    it("hides other groups and their discussions", async () => {
      const { data: groups } = await grace.from("groups").select("name");
      expect(groups?.map((g) => g.name)).toEqual(["Cornerstone"]);
      const { data: memberships } = await grace.from("group_memberships").select("group_id").is("left_at", null);
      const ids = new Set(memberships?.map((m) => m.group_id));
      expect(ids.size).toBe(1);
    });

    it("hides members of other groups", async () => {
      const { data } = await grace.from("profiles").select("full_name").eq("full_name", "Samuel Otieno");
      expect(data).toEqual([]);
    });
  });

  describe("administrator functions", () => {
    it("refuse members", async () => {
      const status = await grace.rpc("admin_set_user_status", { p_user: graceId, p_status: "active" });
      expect(status.error?.code).toBe("42501");
      const rebalance = await grace.rpc("admin_rebalance_groups");
      expect(rebalance.error?.code).toBe("42501");
      const list = await grace.rpc("admin_list_users", {});
      expect(list.data ?? []).toEqual([]);
      const analytics = await grace.rpc("admin_get_analytics");
      expect(analytics.error).not.toBeNull();
    });

    it("work for administrators and never expose journals", async () => {
      const { data, error } = await admin.rpc("admin_get_user_overview", { p_user: graceId });
      expect(error).toBeNull();
      const text = JSON.stringify(data);
      // Participation totals (such as the "journaling" points rule) are fine; entry text is not.
      expect(text).not.toMatch(/Only Grace should ever read this|Integration test entry/);
      expect(data).not.toHaveProperty("journal_entries");
    });

    it("do not allow an administrator to suspend themselves", async () => {
      const me = await signIn("admin@rooted.test");
      const { error } = await admin.rpc("admin_set_user_status", { p_user: me.userId, p_status: "suspended" });
      expect(error?.message).toMatch(/your own account/i);
    });
  });

  describe("signed-out visitors", () => {
    it("cannot read member data", async () => {
      const anon = anonClient();
      for (const table of ["profiles", "journal_entries", "prayer_requests", "groups", "points_ledger"] as const) {
        const { data } = await anon.from(table).select("*").limit(1);
        expect(data ?? []).toEqual([]);
      }
    });
  });
});

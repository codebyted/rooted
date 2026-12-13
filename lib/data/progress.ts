import "server-only";
import type { ServerClient } from "@/lib/supabase/server";

export interface MyProgress {
  today: string;
  week_start: string;
  month_start: string;
  streak: number;
  points_today: number;
  points_week: number;
  points_month: number;
  points_total: number;
  achievements: number;
}

const EMPTY: MyProgress = {
  today: "",
  week_start: "",
  month_start: "",
  streak: 0,
  points_today: 0,
  points_week: 0,
  points_month: 0,
  points_total: 0,
  achievements: 0,
};

export async function getMyProgress(supabase: ServerClient): Promise<MyProgress> {
  const { data, error } = await supabase.rpc("get_my_progress");
  if (error || !data || typeof data !== "object") return EMPTY;
  return { ...EMPTY, ...(data as Partial<MyProgress>) };
}

export async function getSetting(supabase: ServerClient, key: string, fallback: boolean): Promise<boolean> {
  const { data } = await supabase.from("app_settings").select("value").eq("key", key).maybeSingle();
  return typeof data?.value === "boolean" ? data.value : fallback;
}

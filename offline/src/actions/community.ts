// Community features need other people, so they wait for sync. These keep the shared
// components (which import them) working, and explain why if ever reached.
import { fail, type ActionResult } from "@/lib/actions";
import type { ReportTarget } from "@/lib/constants";

const LATER = "Community features arrive with sync. This app keeps everything on your phone for now.";

export async function reportContent(_target: ReportTarget, _targetId: string, _input: unknown): Promise<ActionResult> {
  return fail(LATER);
}

export async function moderateContent(_target: ReportTarget, _targetId: string, _hide: boolean, _reason?: string): Promise<ActionResult> {
  return fail(LATER);
}

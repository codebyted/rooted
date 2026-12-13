"use client";

import { useState, useTransition } from "react";
import { Check, Eye, EyeOff, Flag, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { moderateContent, resolveReport } from "@/app/actions/community";
import type { ReportStatus, ReportTarget } from "@/lib/constants";

interface Report {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  status: ReportStatus;
  when: string;
  reporterName: string;
  groupName: string | null;
  content: string | null;
  contentAuthor: string | null;
  contentHidden: boolean;
  resolutionNote: string | null;
}

const TARGET_LABEL: Record<ReportTarget, string> = { post: "Post", comment: "Comment", prayer_request: "Prayer request" };

export function ModerationQueue({ reports, showGroup = false }: { reports: Report[]; showGroup?: boolean }) {
  if (reports.length === 0) {
    return <EmptyState icon={Flag} title="Nothing to review" description="Reports from members will appear here." />;
  }
  return (
    <ul className="space-y-3">
      {reports.map((r) => <ReportItem key={r.id} report={r} showGroup={showGroup} />)}
    </ul>
  );
}

function ReportItem({ report, showGroup }: { report: Report; showGroup: boolean }) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) toast.success(result.message ?? "Done");
      else toast.error(result.error ?? "Something went wrong.");
    });

  return (
    <li className="surface space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline">{TARGET_LABEL[report.targetType]}</Badge>
        {showGroup && report.groupName ? <Badge variant="secondary">{report.groupName}</Badge> : null}
        <span>Reported by {report.reporterName} · {report.when}</span>
        <Badge variant={report.status === "open" ? "destructive" : "secondary"} className="ml-auto capitalize">{report.status}</Badge>
      </div>
      <p className="text-sm"><span className="font-medium">Reason:</span> {report.reason}</p>
      {report.content !== null ? (
        <blockquote className="rounded-xl border-l-4 border-taupe bg-muted/50 px-4 py-3 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">
            {report.contentAuthor} wrote{report.contentHidden ? " · currently hidden" : ""}:
          </p>
          <p className="whitespace-pre-line">{report.content}</p>
        </blockquote>
      ) : (
        <p className="text-sm text-muted-foreground">The content has since been deleted.</p>
      )}
      {report.resolutionNote ? <p className="text-xs text-muted-foreground">Note: {report.resolutionNote}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {report.content !== null ? (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => run(() => moderateContent(report.targetType, report.targetId, !report.contentHidden, note || "Hidden after a report"))}
          >
            {report.contentHidden ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
            {report.contentHidden ? "Restore content" : "Hide content"}
          </Button>
        ) : null}
        {report.status === "open" ? (
          <>
            <label htmlFor={`note-${report.id}`} className="sr-only">Resolution note</label>
            <Input id={`note-${report.id}`} className="h-9 max-w-xs" placeholder="Note (optional)" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resolveReport(report.id, "dismissed", note))}>
              <X className="size-4" aria-hidden="true" />Dismiss
            </Button>
            <Button size="sm" disabled={pending} onClick={() => run(() => resolveReport(report.id, "actioned", note))}>
              <Check className="size-4" aria-hidden="true" />Resolve
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}

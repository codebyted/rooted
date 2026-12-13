"use client";

import { useState, useTransition } from "react";
import { EyeOff, Flag, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ReportDialog } from "@/components/community/report-dialog";
import { createComment, deleteComment, moderateContent } from "@/app/actions/community";
import { cn } from "@/lib/utils";

interface Comment {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  when: string;
  isHidden: boolean;
}

export function CommentThread({
  postId,
  comments,
  viewerId,
  canModerate,
  canComment,
}: {
  postId: string;
  comments: Comment[];
  viewerId: string;
  canModerate: boolean;
  canComment: boolean;
}) {
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  const [reporting, setReporting] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) toast.error(result.error ?? "Something went wrong.");
      else {
        if (result.message) toast.success(result.message);
        after?.();
      }
    });

  return (
    <section aria-labelledby="comments-heading" className="space-y-4">
      <h2 id="comments-heading" className="text-lg font-semibold">
        {comments.length} {comments.length === 1 ? "comment" : "comments"}
      </h2>
      <ul className="space-y-3">
        {comments.map((c) => (
          <li key={c.id} className={cn("flex gap-3", c.isHidden && "opacity-70")}>
            <UserAvatar name={c.authorName} src={c.authorAvatar} className="size-8" />
            <div className="min-w-0 flex-1 rounded-2xl bg-card px-4 py-3 ring-1 ring-border">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium">{c.authorId === viewerId ? "You" : c.authorName}</span>
                <span className="text-muted-foreground">{c.when}</span>
                {c.isHidden ? <span className="text-destructive">· hidden</span> : null}
                <span className="ml-auto flex gap-0.5">
                  {c.authorId !== viewerId ? (
                    <Button variant="ghost" size="icon-xs" aria-label="Report comment" onClick={() => setReporting(c.id)}><Flag className="size-3" aria-hidden="true" /></Button>
                  ) : null}
                  {canModerate ? (
                    <Button variant="ghost" size="icon-xs" aria-label={c.isHidden ? "Restore comment" : "Hide comment"} onClick={() => run(() => moderateContent("comment", c.id, !c.isHidden, "Hidden by a group leader"))}>
                      <EyeOff className="size-3" aria-hidden="true" />
                    </Button>
                  ) : null}
                  {c.authorId === viewerId || canModerate ? (
                    <Button variant="ghost" size="icon-xs" aria-label="Delete comment" onClick={() => run(() => deleteComment(c.id))}><Trash2 className="size-3" aria-hidden="true" /></Button>
                  ) : null}
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{c.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {canComment ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createComment(postId, { body }), () => setBody(""));
          }}
        >
          <label htmlFor="new-comment" className="sr-only">Write a comment</label>
          <Textarea id="new-comment" rows={1} className="min-h-11 py-2.5" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a comment…" />
          <Button type="submit" size="icon" aria-label="Send comment" disabled={pending || !body.trim()}><Send className="size-4" aria-hidden="true" /></Button>
        </form>
      ) : null}
      {reporting ? <ReportDialog target="comment" targetId={reporting} open onOpenChange={(o) => !o && setReporting(null)} /> : null}
    </section>
  );
}

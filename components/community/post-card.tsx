"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { EllipsisVertical, EyeOff, Flag, HandHeart, Heart, MessageCircle, Pencil, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ReportDialog } from "@/components/community/report-dialog";
import { deletePost, moderateContent, toggleReaction, updatePost } from "@/app/actions/community";
import { REACTIONS, type Reaction } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface PostCardData {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  when: string;
  edited: boolean;
  isHidden: boolean;
  hiddenReason: string | null;
  commentCount: number;
  reactions: Record<Reaction, number>;
  myReactions: Reaction[];
}

const REACTION_ICON = { amen: Sparkles, heart: Heart, praying: HandHeart } as const;

export function PostCard({ post, viewerId, canModerate, linkToThread = true }: { post: PostCardData; viewerId: string; canModerate: boolean; linkToThread?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(post.body);
  const [reportOpen, setReportOpen] = useState(false);
  const [state, setState] = useOptimistic({ counts: post.reactions, mine: post.myReactions });
  const mine = post.authorId === viewerId;

  const react = (reaction: Reaction) =>
    startTransition(async () => {
      const active = state.mine.includes(reaction);
      setState({
        counts: { ...state.counts, [reaction]: state.counts[reaction] + (active ? -1 : 1) },
        mine: active ? state.mine.filter((r) => r !== reaction) : [...state.mine, reaction],
      });
      const result = await toggleReaction(post.id, reaction);
      if (!result.ok) toast.error(result.error);
    });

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
    <article className={cn("surface space-y-3 p-5", post.isHidden && "border-dashed opacity-80")}>
      <header className="flex items-start gap-3">
        <UserAvatar name={post.authorName} src={post.authorAvatar} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{mine ? "You" : post.authorName}</p>
          <p className="text-xs text-muted-foreground">
            {post.when}
            {post.edited ? " · edited" : ""}
          </p>
        </div>
        {post.isHidden ? <Badge variant="destructive">Hidden</Badge> : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Post options"><EllipsisVertical className="size-4" aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {mine && !post.isHidden ? (
              <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="size-4" aria-hidden="true" />Edit</DropdownMenuItem>
            ) : null}
            {mine || canModerate ? (
              <DropdownMenuItem variant="destructive" onSelect={() => run(() => deletePost(post.id))}><Trash2 className="size-4" aria-hidden="true" />Delete</DropdownMenuItem>
            ) : null}
            {!mine ? <DropdownMenuItem onSelect={() => setReportOpen(true)}><Flag className="size-4" aria-hidden="true" />Report</DropdownMenuItem> : null}
            {canModerate ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => run(() => moderateContent("post", post.id, !post.isHidden, "Hidden by a group leader"))}>
                  <EyeOff className="size-4" aria-hidden="true" />{post.isHidden ? "Restore" : "Hide from group"}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {post.isHidden ? (
        <p className="text-xs text-muted-foreground">
          Hidden from the group{post.hiddenReason ? `: ${post.hiddenReason}` : ""}. Only you{mine ? "" : ", the author"} and leaders can see it.
        </p>
      ) : null}

      {editing ? (
        <div className="space-y-2">
          <label htmlFor={`edit-${post.id}`} className="sr-only">Edit post</label>
          <Textarea id={`edit-${post.id}`} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setBody(post.body); setEditing(false); }}>Cancel</Button>
            <Button size="sm" disabled={pending || !body.trim()} onClick={() => run(() => updatePost(post.id, { body }), () => setEditing(false))}>Save</Button>
          </div>
        </div>
      ) : (
        <p className="leading-relaxed whitespace-pre-line">{post.body}</p>
      )}

      <footer className="flex flex-wrap items-center gap-1.5 pt-1">
        {REACTIONS.map((r) => {
          const Icon = REACTION_ICON[r.value];
          const active = state.mine.includes(r.value);
          return (
            <button
              key={r.value}
              type="button"
              aria-pressed={active}
              aria-label={`${r.label}${state.counts[r.value] ? `, ${state.counts[r.value]}` : ""}`}
              disabled={post.isHidden || pending}
              onClick={() => react(r.value)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50",
                active ? "border-sage bg-sage-soft text-forest" : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {r.label}
              {state.counts[r.value] ? <span className="tabular-nums">{state.counts[r.value]}</span> : null}
            </button>
          );
        })}
        {linkToThread ? (
          <Link href={`/community/posts/${post.id}`} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            <MessageCircle className="size-3.5" aria-hidden="true" />
            {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}
          </Link>
        ) : null}
      </footer>
      {!mine ? <ReportDialog target="post" targetId={post.id} open={reportOpen} onOpenChange={setReportOpen} /> : null}
    </article>
  );
}

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/shared/user-avatar";
import { createPost } from "@/app/actions/community";

export function PostComposer({
  groupId,
  sessionId,
  user,
  placeholder = "Share an encouragement, a verse, or something you're learning…",
}: {
  groupId: string;
  sessionId?: string;
  user: { name: string; avatarUrl: string | null };
  placeholder?: string;
}) {
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="surface flex gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await createPost(groupId, { body }, sessionId);
          if (result.ok) {
            setBody("");
            toast.success(result.message);
          } else toast.error(result.error);
        });
      }}
    >
      <UserAvatar name={user.name} src={user.avatarUrl} className="hidden sm:flex" />
      <div className="flex-1 space-y-2">
        <label htmlFor={`composer-${sessionId ?? groupId}`} className="sr-only">Write a post</label>
        <Textarea id={`composer-${sessionId ?? groupId}`} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} placeholder={placeholder} className="min-h-20" />
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Visible to your group</span>
          <Button type="submit" size="sm" disabled={pending || !body.trim()}>{pending ? "Posting…" : "Post"}</Button>
        </div>
      </div>
    </form>
  );
}

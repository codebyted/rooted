import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { timeAgo } from "@/lib/dates";
import type { Reaction } from "@/lib/constants";

export interface PostView {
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
  sessionId: string | null;
}

export interface CommentView {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  when: string;
  isHidden: boolean;
}

export async function getPosts(
  supabase: ServerClient,
  viewerId: string,
  filter: { groupId: string; postId?: string; sessionId?: string; limit?: number },
): Promise<PostView[]> {
  let query = supabase
    .from("group_posts")
    .select("id, body, author_id, created_at, edited_at, is_hidden, hidden_reason, session_id")
    .eq("group_id", filter.groupId)
    .order("created_at", { ascending: false })
    .limit(filter.limit ?? 30);
  if (filter.postId) query = query.eq("id", filter.postId);
  if (filter.sessionId) query = query.eq("session_id", filter.sessionId);
  const { data: posts } = await query;
  if (!posts?.length) return [];
  const ids = posts.map((p) => p.id);

  const [{ data: reactions }, { data: comments }] = await Promise.all([
    supabase.from("group_reactions").select("post_id, user_id, reaction").in("post_id", ids),
    supabase.from("group_comments").select("post_id").in("post_id", ids),
  ]);
  const profiles = await getProfilesMap(supabase, posts.map((p) => p.author_id));

  return posts.map((p) => {
    const mine = (reactions ?? []).filter((r) => r.post_id === p.id);
    const counts = { amen: 0, heart: 0, praying: 0 } as Record<Reaction, number>;
    for (const r of mine) if (r.reaction in counts) counts[r.reaction as Reaction] += 1;
    const author = profiles.get(p.author_id);
    return {
      id: p.id,
      body: p.body,
      authorId: p.author_id,
      authorName: author?.fullName ?? "Former member",
      authorAvatar: author?.avatarUrl ?? null,
      when: timeAgo(p.created_at),
      edited: Boolean(p.edited_at),
      isHidden: p.is_hidden,
      hiddenReason: p.hidden_reason,
      commentCount: (comments ?? []).filter((c) => c.post_id === p.id).length,
      reactions: counts,
      myReactions: mine.filter((r) => r.user_id === viewerId).map((r) => r.reaction as Reaction),
      sessionId: p.session_id,
    };
  });
}

export async function getComments(supabase: ServerClient, postId: string): Promise<CommentView[]> {
  const { data: comments } = await supabase
    .from("group_comments")
    .select("id, body, author_id, created_at, is_hidden")
    .eq("post_id", postId)
    .order("created_at");
  if (!comments?.length) return [];
  const profiles = await getProfilesMap(supabase, comments.map((c) => c.author_id));
  return comments.map((c) => ({
    id: c.id,
    body: c.body,
    authorId: c.author_id,
    authorName: profiles.get(c.author_id)?.fullName ?? "Former member",
    authorAvatar: profiles.get(c.author_id)?.avatarUrl ?? null,
    when: timeAgo(c.created_at),
    isHidden: c.is_hidden,
  }));
}

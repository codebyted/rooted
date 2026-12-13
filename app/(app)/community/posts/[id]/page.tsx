import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PostCard } from "@/components/community/post-card";
import { CommentThread } from "@/components/community/comment-thread";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getComments, getPosts } from "@/lib/data/posts";

export const metadata: Metadata = { title: "Discussion" };

export default async function PostPage({ params }: PageProps<"/community/posts/[id]">) {
  const viewer = await requireMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !viewer.group) notFound();
  const supabase = await createClient();
  const [post] = await getPosts(supabase, viewer.id, { groupId: viewer.group.id, postId: id, limit: 1 });
  if (!post) notFound();
  const comments = await getComments(supabase, id);
  const canModerate = viewer.isGroupLeader || viewer.isAdmin;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/community" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Community
      </Link>
      <PostCard post={post} viewerId={viewer.id} canModerate={canModerate} linkToThread={false} />
      <CommentThread postId={post.id} comments={comments} viewerId={viewer.id} canModerate={canModerate} canComment={!post.isHidden} />
    </div>
  );
}

"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { createClient } from "@/lib/supabase/client";
import { setAvatar } from "@/app/actions/profile";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Uploads to avatars/<user-id>/… (storage policies only allow the owner's folder). */
export function AvatarUploader({ userId, name, initialUrl }: { userId: string; name: string; initialUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [pending, startTransition] = useTransition();

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const ext = TYPES[file.type];
    if (!ext) return toast.error("Please choose a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return toast.error("Please choose an image under 2 MB.");

    startTransition(async () => {
      const supabase = createClient();
      const path = `${userId}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: false });
      if (error) {
        toast.error("Upload failed. Please try again.");
        return;
      }
      const result = await setAvatar(path);
      if (!result.ok) {
        await supabase.storage.from("avatars").remove([path]);
        toast.error(result.error);
        return;
      }
      // Clean up earlier uploads.
      const { data: files } = await supabase.storage.from("avatars").list(userId, { limit: 100 });
      const stale = (files ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== path);
      if (stale.length) await supabase.storage.from("avatars").remove(stale);
      setUrl(result.data.url);
      toast.success(result.message);
    });
  };

  const remove = () =>
    startTransition(async () => {
      const supabase = createClient();
      const result = await setAvatar(null);
      if (!result.ok) return void toast.error(result.error);
      const { data: files } = await supabase.storage.from("avatars").list(userId, { limit: 100 });
      if (files?.length) await supabase.storage.from("avatars").remove(files.map((f) => `${userId}/${f.name}`));
      setUrl(null);
      toast.success(result.message);
    });

  return (
    <div className="flex items-center gap-4">
      <UserAvatar name={name || "?"} src={url} className="size-16 text-base" />
      <div className="flex flex-wrap gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Upload a profile photo"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => inputRef.current?.click()}>
          <Camera className="size-4" aria-hidden="true" />
          {pending ? "Saving…" : url ? "Change photo" : "Add photo"}
        </Button>
        {url ? (
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={remove}>
            <Trash2 className="size-4" aria-hidden="true" />
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}

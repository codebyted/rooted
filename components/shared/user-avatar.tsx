import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { env } from "@/lib/env";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const AVATAR_PREFIX = `${env.supabaseUrl}/storage/v1/object/public/avatars/`;

/**
 * Only images from this project's avatar bucket are shown. Anything else (for
 * example a URL written directly through the API) falls back to initials, so a
 * profile can never make other members' browsers contact an outside server.
 */
export function isTrustedAvatarUrl(src: string | null | undefined): src is string {
  return typeof src === "string" && src.startsWith(AVATAR_PREFIX) && !src.slice(AVATAR_PREFIX.length).includes("..");
}

export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-9", className)}>
      {isTrustedAvatarUrl(src) ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className="bg-sage-soft text-[0.75rem] font-semibold text-forest">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

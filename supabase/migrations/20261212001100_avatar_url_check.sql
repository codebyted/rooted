-- Members may update profiles.avatar_url directly (column grant), and group mates'
-- browsers load that URL. Without a constraint a member could point it at any
-- external host and learn the IP addresses of everyone who views their profile.
--
-- The app only ever stores the public URL of an object in the member's own folder
-- of the `avatars` bucket (app/actions/profile.ts setAvatar). Enforce exactly that
-- shape here. The host is checked in the browser (components/shared/user-avatar.tsx)
-- and by the Content-Security-Policy img-src directive (next.config.ts), because the
-- public Supabase URL is not known inside the database.
--
-- A CHECK constraint (rather than a trigger) needs no function grants.
alter table public.profiles
  add constraint profiles_avatar_url_own_folder check (
    avatar_url is null
    or avatar_url ~ ('^https?://[^/?#]+/storage/v1/object/public/avatars/' || id::text || '/[A-Za-z0-9_.-]{1,100}$')
  );

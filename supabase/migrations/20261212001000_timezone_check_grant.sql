-- The validate_timezone trigger runs with the caller's privileges (it guards writes that
-- members and administrators make directly: user_preferences.timezone and groups.timezone).
-- It calls private.is_valid_timezone, so clients must be able to execute that read-only check.
-- Without this grant, changing a timezone or creating a group failed with "permission denied".
grant execute on function private.is_valid_timezone(text) to authenticated;

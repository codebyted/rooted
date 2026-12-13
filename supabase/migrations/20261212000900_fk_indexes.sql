-- Rooted · 0900 · Covering indexes for remaining foreign keys (Supabase performance advisor).
create index if not exists app_settings_updated_by_idx on public.app_settings (updated_by);
create index if not exists bible_studies_created_by_idx on public.bible_studies (created_by);
create index if not exists bible_verses_book_idx on public.bible_verses (book_id, chapter, verse);
create index if not exists daily_verses_book_idx on public.daily_verses (book_id);
create index if not exists point_rules_updated_by_idx on public.point_rules (updated_by);
create index if not exists reading_plan_progress_plan_only_idx on public.reading_plan_progress (plan_id);
create index if not exists reading_plans_created_by_idx on public.reading_plans (created_by);
create index if not exists user_preferences_translation_idx on public.user_preferences (preferred_translation);
create index if not exists user_roles_granted_by_idx on public.user_roles (granted_by);

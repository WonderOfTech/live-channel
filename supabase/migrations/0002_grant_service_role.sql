-- Edge Functions use the service role key. RLS is bypassed for service_role,
-- but table GRANTs are still required. Newer Supabase projects no longer give
-- service_role DML on new public tables by default (only TRUNCATE/REFERENCES/
-- TRIGGER/MAINTAIN), which made every function fail with
-- "permission denied for table passcode_failures".
grant select, insert, update, delete
  on public.artists, public.posts, public.permission_proofs, public.passcode_failures
  to service_role;
grant select on public.artist_summary to service_role;

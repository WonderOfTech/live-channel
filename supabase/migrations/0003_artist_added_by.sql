-- Remember who posted each permission, also when it has no proof images.
alter table public.artists add column if not exists added_by text;

-- Backfill from the earliest proof that has an uploader name.
update public.artists a
set added_by = (
  select p.uploaded_by from public.permission_proofs p
  where p.artist_id = a.id and nullif(trim(p.uploaded_by), '') is not null
  order by p.created_at limit 1
)
where a.added_by is null;

-- "create or replace" keeps existing grants; new columns must come last.
create or replace view public.artist_summary as
select
  a.id,
  a.handle,
  a.display_name,
  a.avatar_url,
  a.x_url,
  a.created_at,
  a.updated_at,
  a.deleted_at,
  count(p.id) filter (where p.deleted_at is null) as proof_count,
  max(p.created_at) filter (where p.deleted_at is null) as last_proof_at,
  a.added_by
from public.artists a
left join public.permission_proofs p on p.artist_id = a.id
where a.deleted_at is null
group by a.id;

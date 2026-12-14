-- ChalkIn: make roster import tolerate repeated matric numbers in one batch.
-- The CSV parser already collapses duplicates, but the RPC is also called by
-- other clients and Postgres rejects two upserts of the same key in one command.

create or replace function public.import_roster(p_course uuid, p_rows jsonb)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.teaches(p_course) then raise exception 'not_allowed'; end if;

  with incoming as (
    select distinct on (upper(trim(r->>'matric_no')))
      upper(trim(r->>'matric_no')) as matric_no,
      r->>'full_name' as full_name
      from jsonb_array_elements(p_rows) with ordinality as t(r, ord)
     where coalesce(trim(r->>'matric_no'), '') <> ''
     order by upper(trim(r->>'matric_no')), ord desc
  )
  insert into enrollments (course_id, matric_no, full_name)
  select p_course, matric_no, full_name from incoming
  on conflict (course_id, matric_no) do update set full_name = excluded.full_name;

  get diagnostics n = row_count;
  return n;
end $$;

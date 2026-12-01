-- Hardening: /api/sync rate limit, self-service device rebind requests,
-- admin flagged-review, and lecturer visibility of student devices.

-- =====================================================================
-- SYNC RATE LIMIT
-- Fixed-window counter per user. /api/sync calls consume_sync_quota once
-- per request; a denied call returns 429 with Retry-After.
-- =====================================================================

create table public.sync_rate_hits (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  window_start timestamptz not null,
  hits       integer not null default 0,
  primary key (user_id, window_start)
);

alter table public.sync_rate_hits enable row level security;
-- No policies: only the security definer function below touches it.

-- Returns true when the call is allowed. p_limit requests per p_window.
create function public.consume_sync_quota(
  p_user uuid,
  p_limit integer default 60,
  p_window_seconds integer default 60
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_window timestamptz;
  v_hits   integer;
begin
  v_window := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into sync_rate_hits (user_id, window_start, hits)
  values (p_user, v_window, 1)
  on conflict (user_id, window_start)
  do update set hits = sync_rate_hits.hits + 1
  returning hits into v_hits;

  -- Opportunistic cleanup so the table does not grow forever.
  delete from sync_rate_hits
   where window_start < now() - interval '1 day';

  return v_hits <= p_limit;
end $$;

revoke all on function public.consume_sync_quota(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_sync_quota(uuid, integer, integer)
  to service_role;

-- =====================================================================
-- DEVICE REBIND REQUESTS
-- A student who lost their phone asks for a new one from /bind. The request
-- is a flag on their active device; a lecturer of one of their courses or an
-- admin approves it by revoking the device (revoke_student_device), after
-- which the student can bind again.
-- =====================================================================

alter table public.devices
  add column if not exists rebind_requested_at timestamptz;

-- Student marks their own active device as needing replacement.
-- Rate-limited to one request per 24 hours.
create function public.request_device_rebind() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and approved) then
    raise exception 'not_approved';
  end if;

  update devices
     set rebind_requested_at = now()
   where user_id = auth.uid()
     and revoked_at is null
     and (rebind_requested_at is null
          or rebind_requested_at < now() - interval '24 hours');

  if not found then
    -- Either no active device, or a request is already pending.
    if exists (select 1 from devices
                where user_id = auth.uid() and revoked_at is null
                  and rebind_requested_at is not null) then
      raise exception 'rebind_pending';
    end if;
    raise exception 'no_active_device';
  end if;
end $$;

-- Approving a rebind = revoking the old device, which also clears the flag
-- so the row reads cleanly in admin lists.
create or replace function public.revoke_student_device(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_matric text;
begin
  select matric_no into v_matric from profiles where id = p_student;
  if not (public.is_admin() or public.teaches_matric(v_matric)) then
    raise exception 'not_allowed';
  end if;
  update devices
     set revoked_at = now(), rebind_requested_at = null
   where user_id = p_student and revoked_at is null;
end $$;

revoke all on function public.request_device_rebind() from public, anon;
grant execute on function public.request_device_rebind() to authenticated;

-- Lecturers who teach a course the student is enrolled in can see that the
-- student asked for a new phone (needed for the approval UI).
drop policy if exists devices_read on public.devices;
create policy devices_read on public.devices for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.profiles p
       where p.id = devices.user_id
         and public.teaches_matric(p.matric_no)
    )
  );

-- =====================================================================
-- ADMIN FLAGGED REVIEW
-- The departmental head can verify or reject flagged check-ins, same as the
-- course lecturer.
-- =====================================================================

create or replace function public.review_submission(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare v_course uuid;
begin
  if p_status not in ('verified','rejected') then raise exception 'bad_status'; end if;
  select course_id into v_course from submissions where id = p_id and status = 'flagged';
  if v_course is null or not (public.teaches(v_course) or public.is_admin()) then
    raise exception 'not_allowed';
  end if;
  update submissions set status = p_status,
         flag_reason = flag_reason || ' (reviewed)'
   where id = p_id;
end $$;

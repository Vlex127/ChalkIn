-- Departmental head (admin) controls and cross-course attendance totals.

create function public.set_lecturer_approval(
  p_lecturer uuid,
  p_approved boolean
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;

  update profiles
     set approved = p_approved
   where id = p_lecturer
     and role = 'lecturer';

  if not found then
    raise exception 'lecturer_not_found';
  end if;
end $$;

create function public.admin_course_attendance()
returns table (
  course_id uuid,
  course_code text,
  course_title text,
  semester text,
  lecturers text,
  total_sessions bigint,
  roster_count bigint,
  verified_count bigint,
  flagged_count bigint,
  pending_count bigint,
  rejected_count bigint
)
language sql stable security definer set search_path = public as $$
  select c.id,
         c.code,
         c.title,
         c.semester,
         coalesce(string_agg(distinct p.full_name, ', ' order by p.full_name), '—'),
         (select count(*) from sessions s where s.course_id = c.id),
         (select count(*) from enrollments e where e.course_id = c.id),
         (select count(*) from submissions x
           where x.course_id = c.id and x.status = 'verified'),
         (select count(*) from submissions x
           where x.course_id = c.id and x.status = 'flagged'),
         (select count(*) from submissions x
           where x.course_id = c.id and x.status = 'pending'),
         (select count(*) from submissions x
           where x.course_id = c.id and x.status = 'rejected')
    from courses c
    left join course_lecturers cl on cl.course_id = c.id
    left join profiles p on p.id = cl.lecturer_id
   where public.is_admin()
   group by c.id, c.code, c.title, c.semester
   order by c.code;
$$;

revoke execute on function public.set_lecturer_approval(uuid, boolean)
  from public, anon;
revoke execute on function public.admin_course_attendance()
  from public, anon;

grant execute on function public.set_lecturer_approval(uuid, boolean)
  to authenticated;
grant execute on function public.admin_course_attendance()
  to authenticated;

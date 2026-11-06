-- الغرض: تذكير بالجلسات القريبة كإشعار داخل المنصة لثلاثة أطراف (ولي الأمر، الطفل إن كان له حساب، المدرب).
-- الفكرة: عمود reminder_sent_at يمنع التكرار؛ ودالة send_session_reminders تُستدعى من مهمة مجدولة وللخدمة فقط.
-- يُعاد ضبط العمود تلقائيًا إذا تغيّر موعد الجلسة بعد إرسال التذكير. لا بريد ولا واتساب (مؤجَّلان).
-- الخصوصية: المدرب يرى الاسم الأول للطفل فقط، ولا يُكتب في الإشعار أكثر من الموعد.

alter table public.sessions add column reminder_sent_at timestamptz;

create or replace function public.sessions_reset_reminder()
returns trigger language plpgsql as $$
begin
  if new.scheduled_at is distinct from old.scheduled_at then
    new.reminder_sent_at := null;
  end if;
  return new;
end;
$$;

create trigger sessions_reset_reminder_trg
  before update on public.sessions
  for each row execute function public.sessions_reset_reminder();

create or replace function public.send_session_reminders(p_window interval default interval '24 hours')
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_count integer := 0;
  v_first text;
  v_when text;
begin
  for r in
    select s.id, s.scheduled_at, e.guardian_id, c.full_name, c.account_profile_id,
           i.user_id as instructor_user
      from public.sessions s
      join public.enrollments e on e.id = s.enrollment_id
      join public.child_profiles c on c.id = e.child_id
      left join public.instructors i on i.id = s.instructor_id
     where s.status in ('scheduled', 'confirmed')
       and s.reminder_sent_at is null
       and s.scheduled_at > now()
       and s.scheduled_at <= now() + p_window
       and e.status = 'active'
     order by s.scheduled_at
       for update of s skip locked
  loop
    v_first := split_part(btrim(r.full_name), ' ', 1);
    v_when := to_char(r.scheduled_at at time zone 'Africa/Cairo', 'YYYY-MM-DD')
              || ' الساعة ' || to_char(r.scheduled_at at time zone 'Africa/Cairo', 'HH24:MI')
              || ' بتوقيت القاهرة';

    perform public.notify_user(r.guardian_id, 'تذكير بجلسة قريبة',
      'جلسة ' || v_first || ' الفردية يوم ' || v_when || '. ادخل من صفحة الجلسات قبل الموعد بدقائق.',
      '/account/sessions');
    perform public.notify_user(r.account_profile_id, 'جلستك قريبة',
      'جلستك مع مدربك يوم ' || v_when || '. جهّز مكانًا هادئًا وادخل قبل الموعد بدقائق.',
      '/student');
    perform public.notify_user(r.instructor_user, 'تذكير بجلسة قريبة',
      'لديك جلسة مع ' || v_first || ' يوم ' || v_when || '.',
      '/instructor/sessions');

    update public.sessions set reminder_sent_at = now() where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.send_session_reminders(interval) from public, anon, authenticated;

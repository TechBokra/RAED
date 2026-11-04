-- ═══════════════════════════════════════════════════════════════
-- تحليلات الإعلانات + موضع «داخل الصفحة»
-- ═══════════════════════════════════════════════════════════════
-- الغرض: (١) يرى المالك لكل إعلان عدد الظهور والنقرات ونسبة النقر، موزَّعة على الصفحات وعلى الأيام؛
--   (٢) يصير الإعلان بطاقة داخل المحتوى (mid) بدل شريط في أول الصفحة وآخرها، فتبقى الشاشات الرئيسية هي الأساس.
-- الفكرة: جدول عدّادات يومي (إعلان × يوم بتوقيت القاهرة × خانة) لا صفًّا لكل حدث، فلا يكبر مع الزيارات.
--   الكتابة فقط عبر دالتين آمنتين (security definer) تقبلان معرّف الإعلان والخانة، وتتجاهلان أي إعلان غير شغّال
--   أو خانة ليست ضمن خانات الإعلان نفسه، فلا يستطيع زائر اختراع صفوف. القراءة لمن يملك canManageContent فقط.
-- القيود:
--   • الخانات تصير صفحة:mid؛ الإعلانات الموجودة تُحوَّل (home:top وhome:bottom → home:mid) وتُحذف الخانات
--     الخاصة بصفحات لم تعد تعرض إعلانًا (المحاور، الورش، الأسئلة الشائعة).
--   • register_ad_click تقبل الخانة (اختيارية) وتحافظ على سلوكها السابق (لا تحويل لإعلان غير شغّال).
-- الترتيب: بعد 20261104120000.
-- الرجوع: drop function public.register_ad_view(uuid, text); drop function public.register_ad_click(uuid, text);
--   drop table public.ad_stats_daily; ثم أعد register_ad_click(uuid) وقيد ads_placements_check من 20261104070000.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الخانات الجديدة ───────────────────────────────────────
alter table public.ads drop constraint ads_placements_check;

update public.ads a
   set placements = coalesce(
         (select array_agg(distinct split_part(p, ':', 1) || ':mid')
            from unnest(a.placements) as p
           where split_part(p, ':', 1) in ('home', 'about', 'how-it-works', 'pricing')),
         array[]::text[]);

-- إعلان بقيت له خانات صفرية (كانت كلها في صفحات أُزيل منها الإعلان) يُوقف ويأخذ خانة الرئيسية ليبقى صالحًا للتعديل.
update public.ads
   set placements = array['home:mid'], is_active = false
 where cardinality(placements) = 0;

alter table public.ads add constraint ads_placements_check check (
  cardinality(placements) between 1 and 30
  and array_to_string(placements, ',') ~ '^[a-z-]+:mid(,[a-z-]+:mid)*$');

-- ── ٢) العدّادات اليومية ─────────────────────────────────────
create table public.ad_stats_daily (
  ad_id       uuid   not null references public.ads (id) on delete cascade,
  day         date   not null,
  placement   text   not null check (placement ~ '^([a-z-]+:mid|other)$'),
  impressions bigint not null default 0 check (impressions >= 0),
  clicks      bigint not null default 0 check (clicks >= 0),
  primary key (ad_id, day, placement)
);

create index ad_stats_daily_day_idx on public.ad_stats_daily (day);

alter table public.ad_stats_daily enable row level security;

create policy ad_stats_select_staff on public.ad_stats_daily
  for select to authenticated using (public.has_permission('canManageContent'));
-- لا سياسة كتابة: الكتابة عبر الدالتين أدناه فقط.

-- ── ٣) تسجيل الظهور ─────────────────────────────────────────
create or replace function public.register_ad_view(p_ad uuid, p_placement text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Africa/Cairo')::date;
begin
  if p_ad is null or p_placement is null then
    return;
  end if;
  insert into public.ad_stats_daily as s (ad_id, day, placement, impressions)
  select a.id, v_day, p_placement, 1
    from public.ads a
   where a.id = p_ad
     and p_placement = any (a.placements)
     and a.is_active
     and (a.starts_at is null or a.starts_at <= now())
     and (a.ends_at is null or a.ends_at > now())
  on conflict (ad_id, day, placement)
  do update set impressions = s.impressions + 1;
end;
$$;

revoke execute on function public.register_ad_view(uuid, text) from public;
grant execute on function public.register_ad_view(uuid, text) to anon, authenticated;

-- ── ٤) تسجيل النقرة (بالخانة) ───────────────────────────────
drop function public.register_ad_click(uuid);

create or replace function public.register_ad_click(p_ad uuid, p_placement text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_link text;
  v_placements text[];
  v_day date := (now() at time zone 'Africa/Cairo')::date;
  v_slot text;
begin
  update public.ads
     set click_count = click_count + 1
   where id = p_ad
     and is_active
     and (starts_at is null or starts_at <= now())
     and (ends_at is null or ends_at > now())
  returning link_url, placements into v_link, v_placements;

  if not found then
    return null;
  end if;

  v_slot := case when p_placement = any (v_placements) then p_placement else 'other' end;
  insert into public.ad_stats_daily as s (ad_id, day, placement, clicks)
  values (p_ad, v_day, v_slot, 1)
  on conflict (ad_id, day, placement)
  do update set clicks = s.clicks + 1;

  return v_link;
end;
$$;

revoke execute on function public.register_ad_click(uuid, text) from public;
grant execute on function public.register_ad_click(uuid, text) to anon, authenticated;

-- ═══════════════════════════════════════════════════════════════
-- إدارة المحتوى الكاملة: إعدادات المحتوى (صور وأقسام) + الإعلانات + الأسئلة الشائعة
-- ═══════════════════════════════════════════════════════════════
-- الغرض: يتحكم المالك من لوحة التحكم بكل ما يراه الزائر: يرفع صور المساحات، يخفي ويُظهر الأقسام والصفحات،
--   يدير الأسئلة الشائعة، ويضيف إعلانات مجدولة. كل عنصر له تفعيل/إيقاف، وكل تغيير في سجل القرارات.
-- القيود:
--   • site_settings تُكتب بصلاحية canManageSettings؛ ولأن الصور والأقسام محتوى لا إعدادات حساسة،
--     تُكتب مفاتيحها (site.images، site.sections) عبر دالة تتحقق من canManageContent وتقصر المفاتيح على قائمة بيضاء.
--   • الإعلانات: القراءة العامة لما هو مفعَّل وضمن نافذته الزمنية فقط؛ تُنشأ موقوفة دائمًا؛ العدّ والتحويل
--     عبر دالة تعيد رابط الهدف من القاعدة (لا من الزائر) ولا تحوّل إلا إعلانًا شغّالًا.
--   • الأسئلة الشائعة: القراءة العامة للمنشور فقط؛ الكتابة بصلاحية canManageContent.
-- الترتيب: بعد 20261104060000.
-- الرجوع: drop function public.register_ad_click(uuid); drop table public.ads; drop table public.faq_items;
--   drop function public.admin_set_content_setting(text, jsonb); delete from public.site_settings where key in ('site.images','site.sections').
-- ═══════════════════════════════════════════════════════════════

-- ── ١) إعدادات المحتوى ────────────────────────────────────────

create or replace function public.admin_set_content_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  if p_key not in ('site.images', 'site.sections') then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, p_value, true, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = true, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;

revoke execute on function public.admin_set_content_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_content_setting(text, jsonb) to authenticated;

-- ── ٢) الأسئلة الشائعة ────────────────────────────────────────

create table public.faq_items (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  category     text not null check (category in ('general', 'sessions', 'privacy', 'payment')),
  question     text not null check (char_length(btrim(question)) between 5 and 300),
  answer       text not null check (char_length(btrim(answer)) between 5 and 3000),
  points       text[] not null default '{}' check (cardinality(points) <= 10),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index faq_items_listing_idx on public.faq_items (is_published, sort_order);

create trigger faq_items_touch before update on public.faq_items
  for each row execute function public.touch_updated_at();
create trigger faq_items_audit after update on public.faq_items
  for each row execute function public.audit_column_changes('is_published', 'question', 'answer');

alter table public.faq_items enable row level security;

create policy faq_items_select_published on public.faq_items
  for select to anon, authenticated using (is_published);
create policy faq_items_select_staff on public.faq_items
  for select to authenticated using (public.has_permission('canManageContent'));
create policy faq_items_insert_staff on public.faq_items
  for insert to authenticated with check (public.has_permission('canManageContent'));
create policy faq_items_update_staff on public.faq_items
  for update to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));
create policy faq_items_delete_staff on public.faq_items
  for delete to authenticated using (public.has_permission('canManageContent'));

-- بذرة: الأسئلة الواردة في صفحة الأسئلة الشائعة الحالية، كما هي، ليعدّلها المالك من اللوحة.
insert into public.faq_items (slug, category, question, answer, points, sort_order) values
  ($q$q-age$q$, $q$general$q$, $q$ما هي الفئات العمرية التي تستهدفها منصة رائد؟$q$, $q$صُممت منهجية رائد لتغطي الفئات العمرية من ٦ إلى ١٨ عاماً عبر مسارات متدرجة تناسب نمو الطفل والمراهق. في مرحلة الإطلاق التجريبي الحالية (MVP)، نركز على فئة الأطفال من ٦ إلى ٩ سنوات في القاهرة الكبرى، في المحورين النفسي والاجتماعي، على أن تُتاح باقي الفئات والمجالات تباعاً.$q$, '{}'::text[], 10),
  ($q$q-therapy$q$, $q$general$q$, $q$هل جلسات «رائد» تُعتبر علاجاً نفسياً أو استشارة طبية؟$q$, $q$كلا، التدريب في رائد هو تدريب مهاري وسلوكي وتربوي يهدف إلى تنمية شخصية الطفل وتعزيز الوعي الذاتي، إدارة المشاعر، بناء الثقة بالنفس، ومهارات التواصل الإيجابي. لا تقدم المنصة أي تشخيصات طبية ولا علاجاً للاضطرابات النفسية السريرية، وفي حال ظهور إشارات تتطلب تدخلاً متخصصاً نوجه الأسرة إلى المراجع الطبية المعتمدة.$q$, '{}'::text[], 20),
  ($q$q-session-duration$q$, $q$sessions$q$, $q$كم تبلغ مدة الجلسة الأسبوعية، وكيف تُعقد؟$q$, $q$تبلغ مدة الجلسة ٤٠ دقيقة أسبوعياً، وتُعقد بشكل فردي ومباشر (١:١) بين الطفل ومدربه التربوي المعتمد عبر غرفة فيديو خاصة على المنصة. يعتمد الأسلوب على الحوار التفاعلي الهادئ ومحاكاة المواقف الحقيقية ولعب الأدوار.$q$, '{}'::text[], 30),
  ($q$q-rescheduling$q$, $q$sessions$q$, $q$ما هي سياسة إعادة جدولة أو تأجيل موعد الجلسة؟$q$, $q$تقديراً لظروف الأسرة وحرصاً على وقت والتزام المدربين، تتيح المنصة طلب تأجيل الجلسة بضوابط محددة:$q$, array[$q$يجب تقديم طلب التأجيل عبر المنصة قبل موعد الجلسة بـ ٢٤ ساعة على الأقل.$q$, $q$يُسمح بالتأجيل بحد أقصى مرتين خلال مدة الباقة الواحدة لولي الأمر أو الطالب.$q$, $q$للظروف الطارئة التي تقع قبل الموعد بأقل من ٢٤ ساعة، تواصل مع فريق الدعم.$q$]::text[], 40),
  ($q$q-privacy$q$, $q$privacy$q$, $q$كيف تضمنون أمان الطفل وخصوصية بياناته؟$q$, $q$سلامة وأمان الأطفال ركيزة أولى لا مساومة عليها في رائد، ونطبق في ذلك أعلى المعايير:$q$, array[$q$غرف الفيديو خاصة بتذاكر دخول مؤقتة تصدر باسم الشخص، ولا توجد روابط عامة تتداول.$q$, $q$تسجيل الجلسات معطّل افتراضياً تماماً، ولا يتم إلا بموافقة صريحة وكتابية من ولي الأمر لغايات ضبط الجودة والإشراف التربوي، بمدة احتفاظ معلنة.$q$, $q$نكتفي بالحد الأدنى الضروري من البيانات (تاريخ الميلاد لتحديد الفئة العمرية) ولا نطلب عنوان السكن أو اسم المدرسة أو هاتف الطفل الشخصي.$q$, $q$لا ننشر أي صور أو أسماء لأطفال المشتركين.$q$]::text[], 50),
  ($q$q-guardian-view$q$, $q$privacy$q$, $q$ما الذي يراه ولي الأمر من تفاصيل أداء الطفل وجلساته؟$q$, $q$يتلقى ولي الأمر تقريراً أسبوعياً منتصف كل أسبوع أو بعد الجلسة، يتضمن حضور الطفل، مدى تفاعله، المهارة التي تدرب عليها، وتوصيات تطبيقية للأسرة في المنزل. في الوقت نفسه، نحترم مساحة التعبير الحر للطفل مع مدربه لبناء علاقة ثقة صحية دون انتهاك خصوصيته النفسية.$q$, '{}'::text[], 60),
  ($q$q-payment-methods$q$, $q$payment$q$, $q$ما هي طرق الدفع المتاحة للاشتراك في المنصة؟$q$, $q$في مرحلة الإطلاق الحالية (MVP)، نعتمد نظام التحويل اليدوي فقط عبر وسائل الدفع المعتمدة محلياً (مثل إنستاباي والمحافظ الإلكترونية كفودافون كاش في مصر). يقوم ولي الأمر بالتحويل إلى رقم الحساب المعلن في المنصة ورفع صورة الإيصال ليتم التحقق منه إدارياً وتفعيل الاشتراك. لا نطلب ولا نخزن أي بيانات لبطاقات ائتمانية على المنصة.$q$, '{}'::text[], 70),
  ($q$q-plans$q$, $q$payment$q$, $q$ما هي خطط وباقات التدريب المتاحة؟$q$, $q$نوفر باقات تدريبية تتضمن مسارات متتابعة (مثل خطة ١٢ جلسة وخطة ٣٦ جلسة)، يُحدد فيها السعر النهائي بشفافية تامة من جدول الباقات المعتمد في المنصة دون أي رسوم إضافية خفية.$q$, '{}'::text[], 80),
  ($q$q-daily-challenge$q$, $q$general$q$, $q$كيف يعمل التحدي اليومي ونظام النقاط والشارات؟$q$, $q$يظهر للطفل داخل المنصة تحدٍّ يومي قصير يتناسب مع موضوع جلسته الأسبوعية، مع تنبيه بالبريد لولي الأمر، مثل مواقف «ماذا تفعل لو...؟» وتطبيقات عملية في البيت. يُمنح الطفل نقاطاً وشارات تشجيعية عند إتمام التحدي بهدف غرس عادة الاستمرار والالتزام اليومي، دون أي تقييم سلبي أو مقارنة محبطة.$q$, '{}'::text[], 90),
  ($q$q-support$q$, $q$general$q$, $q$كيف يمكنني التواصل مع فريق رائد للمساعدة؟$q$, $q$فريق رائد متاح للرد على أي استفسارات أو استشارات تخص اشتراك طفلك أو الجلسات عبر البريد الرسمي المعتمد للمنصة، وتتم مراجعة الرسائل والرد عليها في أقرب وقت خلال أوقات العمل الرسمية.$q$, '{}'::text[], 100)
on conflict (slug) do nothing;

-- ── ٣) الإعلانات ──────────────────────────────────────────────
-- الخانة = صفحة:موضع (مثل home:top). السجلّ الكامل للخانات في الكود (src/lib/ads/placements.ts)؛
-- القاعدة تتحقق من الصيغة فقط. تُنشأ الإعلانات موقوفة (is_active=false) حتى يفعّلها المالك.

create table public.ads (
  id               uuid primary key default gen_random_uuid(),
  title            text not null check (char_length(btrim(title)) between 2 and 120),
  advertiser_name  text check (advertiser_name is null or char_length(btrim(advertiser_name)) between 1 and 120),
  image_url        text not null check (char_length(image_url) <= 400 and image_url ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/'),
  image_url_mobile text check (image_url_mobile is null or (char_length(image_url_mobile) <= 400 and image_url_mobile ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/')),
  link_url         text check (link_url is null or (char_length(link_url) <= 500 and (link_url ~ '^https://[^[:space:]]+$' or link_url ~ '^/([^/[:space:]][^[:space:]]*)?$'))),
  placements       text[] not null check (
                     cardinality(placements) between 1 and 30
                     and array_to_string(placements, ',') ~ '^[a-z-]+:(top|bottom)(,[a-z-]+:(top|bottom))*$'),
  starts_at        timestamptz,
  ends_at          timestamptz,
  is_active        boolean not null default false,
  sort_order       integer not null default 0,
  click_count      bigint not null default 0 check (click_count >= 0),
  created_by       uuid references public.user_profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);

create index ads_live_idx on public.ads (is_active, starts_at, ends_at);
create index ads_created_by_idx on public.ads (created_by);

create trigger ads_touch before update on public.ads
  for each row execute function public.touch_updated_at();
create trigger ads_audit after update on public.ads
  for each row execute function public.audit_column_changes('is_active', 'starts_at', 'ends_at', 'placements', 'link_url');

alter table public.ads enable row level security;

create policy ads_select_live on public.ads
  for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy ads_select_staff on public.ads
  for select to authenticated using (public.has_permission('canManageContent'));
create policy ads_insert_staff on public.ads
  for insert to authenticated
  with check (public.has_permission('canManageContent') and is_active = false);
create policy ads_update_staff on public.ads
  for update to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));
create policy ads_delete_staff on public.ads
  for delete to authenticated using (public.has_permission('canManageContent'));

-- عدّ النقرة وإرجاع الهدف: الزائر يرسل المعرّف فقط، والرابط يأتي من القاعدة، ولا يُرجَع شيء لإعلان غير شغّال.
create or replace function public.register_ad_click(p_ad uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_link text;
begin
  update public.ads
     set click_count = click_count + 1
   where id = p_ad
     and is_active
     and (starts_at is null or starts_at <= now())
     and (ends_at is null or ends_at > now())
  returning link_url into v_link;
  return v_link;
end;
$$;

revoke execute on function public.register_ad_click(uuid) from public;
grant execute on function public.register_ad_click(uuid) to anon, authenticated;

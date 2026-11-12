-- بذرة: مهام الفئة 6–9 بصوت الطفل. تُشغَّل بعد بذور منهج 6–9 (curriculum_psych_social_6_9 و curriculum_6-9_extension)؛ وإعادة تشغيلها آمنة.
-- الغرض: ثلاث جلسات في منهج 6–9 (1 و3 و6) نص «التحدي التطبيقي» فيها يبدأ بـ«اطلب من الطفل…» أي يخاطب ولي الأمر،
--   بينما مهمة الأسبوع تُعرض للطفل نفسه. نضيف نصًا بديلًا بصوت الطفل في engagement_items بنفس معنى المنهج المعتمد تمامًا
--   (تغيير مخاطَب لا تغيير محتوى)، ولا نعدّل جلسة المنهج المعتمدة. يمكن تعديله أو إيقافه أو حذفه من /admin/engagement/texts.
-- الأثر: لا شيء ما دام المفتاح engagement.weekly_path مغلقًا. على قاعدة بلا منهج لا يُدرج شيء.
-- الرجوع: delete from public.engagement_items where kind = 'mission' and body in (النصوص الثلاثة)؛ أو احذفها من الشاشة.
-- ═══════════════════════════════════════════════════════════════

insert into public.engagement_items (kind, program_session_id, body, status)
select 'mission', ps.id, t.body, 'published'
  from (values
    (1, 'خلال اليوم، لاحظ متى تشعر بالفرح ومتى تشعر بالحزن، وأخبر أحد أفراد أسرتك بما لاحظته.'),
    (3, 'ابحث حولك في البيت عن 3 نِعَم من الله، وقل «الحمد لله» على كل واحدة منها.'),
    (6, 'لاحظ اليوم متى تشعر بالغضب أو بالخوف، وحاول أن تقول: «أنا أشعر بالغضب» أو «أنا أشعر بالخوف».')
  ) as t(position, body)
  join public.programs p on p.slug = 'psych-social-6-9'
  join public.program_sessions ps on ps.program_id = p.id and ps.position = t.position
on conflict (kind, program_session_id) do nothing;

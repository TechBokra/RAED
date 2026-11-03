-- ═══════════════════════════════════════════════════════════════
-- سجل تدقيق لنشر التحديات اليومية
-- ═══════════════════════════════════════════════════════════════
-- الغرض: نشر تحدٍّ (يظهر للأطفال) أو إرجاعه لمسودة قرار يُسجَّل: من فعله ومتى (نفس مُشغِّل audit_column_changes).
-- الترتيب: بعد 20261103070000. الرجوع: drop trigger challenge_items_audit on public.challenge_items;
-- ═══════════════════════════════════════════════════════════════

create trigger challenge_items_audit
  after update on public.challenge_items
  for each row execute function public.audit_column_changes('status');

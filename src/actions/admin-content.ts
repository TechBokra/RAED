'use server';

import { revalidatePath } from 'next/cache';

import { importProgramSchema } from '@/lib/admin/schemas';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { findBundleProgram, planProgramImport } from '@/lib/content/curriculum-bundle';
import { dbUserMessage } from '@/lib/db-errors';
import { formString } from '@/lib/forms';
import { type ActionState, type AdminPayload, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const CHUNK = 24;

/**
 * استيراد برنامج من الحزمة المرفقة: ينشئ البرنامج إن لم يوجد، ويضيف الجلسات والخطط الناقصة فقط.
 * كل شيء يدخل مسودة/غير مفعّل؛ لا يعدّل موجودًا ولا يعتمد ولا يفعّل (القرار للإدارة من الصفحات الأخرى).
 * الصلاحية canManageContent، والقاعدة تفرضها بسياسات RLS (لا service_role هنا).
 */
export async function importProgramAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageContent');
  const parsed = importProgramSchema.safeParse({ slug: formString(formData, 'slug') });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const program = findBundleProgram(parsed.data.slug);
  if (!program) return fail('هذا البرنامج غير موجود في حزمة المنهج.');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  // 1) البرنامج
  const found = await supabase.from('programs').select('id').eq('slug', program.slug).maybeSingle();
  if (found.error) {
    console.error('importProgram: read program failed', { code: found.error.code });
    return fail(dbUserMessage(found.error));
  }
  let programId = found.data?.id;
  if (!programId) {
    const created = await supabase
      .from('programs')
      .insert({
        slug: program.slug,
        name: program.name,
        age_band: program.ageBand,
        domains: program.domains,
        description: program.description,
        is_active: false,
      })
      .select('id')
      .single();
    if (created.error) {
      console.error('importProgram: create program failed', { code: created.error.code });
      return fail(dbUserMessage(created.error));
    }
    programId = created.data.id;
  }

  // 2) ما هو موجود
  const [sessionsRes, plansRes] = await Promise.all([
    supabase.from('program_sessions').select('position').eq('program_id', programId),
    supabase.from('program_plans').select('sessions_count').eq('program_id', programId),
  ]);
  if (sessionsRes.error || plansRes.error) {
    console.error('importProgram: read existing failed', {
      code: (sessionsRes.error ?? plansRes.error)?.code,
    });
    return fail(dbUserMessage((sessionsRes.error ?? plansRes.error) as { message: string }));
  }
  const todo = planProgramImport(program, {
    positions: new Set(sessionsRes.data.map((s) => s.position)),
    planSessionCounts: new Set(plansRes.data.map((p) => p.sessions_count)),
  });
  if (todo.sessions.length === 0 && todo.plans.length === 0) {
    return ok({ message: 'المنهج مكتمل في القاعدة؛ لا شيء ناقص.' });
  }

  // 3) الجلسات (مسودات) على دفعات؛ ON CONFLICT DO NOTHING فيبقى الموجود كما هو
  for (let i = 0; i < todo.sessions.length; i += CHUNK) {
    const rows = todo.sessions.slice(i, i + CHUNK).map((s) => ({
      program_id: programId,
      position: s.position,
      domain: s.domain,
      title: s.title,
      main_goal: s.mainGoal,
      sub_goals: s.subGoals,
      core_activity: s.coreActivity,
      applied_challenge: s.appliedChallenge,
      status: 'draft',
    }));
    const { error } = await supabase
      .from('program_sessions')
      .upsert(rows, { onConflict: 'program_id,position', ignoreDuplicates: true });
    if (error) {
      console.error('importProgram: insert sessions failed', { code: error.code });
      return fail(dbUserMessage(error));
    }
  }

  // 4) الخطط (غير مفعّلة)
  if (todo.plans.length > 0) {
    const { error } = await supabase.from('program_plans').upsert(
      todo.plans.map((p) => ({
        program_id: programId,
        name: p.name,
        sessions_count: p.sessionsCount,
        duration_months: p.durationMonths,
        price_total: p.priceTotal,
        is_active: false,
      })),
      { onConflict: 'program_id,sessions_count', ignoreDuplicates: true },
    );
    if (error) {
      console.error('importProgram: insert plans failed', { code: error.code });
      return fail(dbUserMessage(error));
    }
  }

  revalidatePath('/admin/content');
  revalidatePath('/admin/curriculum');
  revalidatePath('/admin/plans');
  revalidatePath('/admin');
  return ok({
    message: `تم: ${todo.sessions.length} جلسة (مسودات) و${todo.plans.length} خطة (غير مفعّلة).`,
  });
}

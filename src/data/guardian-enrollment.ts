import 'server-only';

import { ageBandFor } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { PAYMENT_SETTING_KEYS } from '@/lib/enrollment/schemas';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

export type EnrollablePlan = {
  id: string;
  name: string;
  programName: string;
  sessionsCount: number;
  durationMonths: number;
  priceTotal: number;
};

export type OutlineSession = { position: number; domain: string; title: string; mainGoal: string };

export type EnrollOptions = {
  child: { id: string; fullName: string };
  plans: EnrollablePlan[];
  /** عناوين الجلسات المعتمدة وأهدافها (دون أنشطتها) ليعرف ولي الأمر ما سيتعلمه ابنه. */
  outline: OutlineSession[];
  /** لا خطط لأن عمر الطفل خارج الفئات المتاحة أو لأن لا خطة مفعّلة بعد. */
  reason: 'ok' | 'age' | 'none_active';
};

/** الخطط المفعّلة المناسبة لعمر الطفل. القاعدة تتحقق من العمر مرة أخرى عند الإنشاء. */
export async function getEnrollOptions(childId: string): Promise<EnrollOptions | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: child, error } = await supabase
    .from('child_profiles')
    .select('id, full_name, birth_date')
    .eq('id', childId)
    .is('archived_at', null)
    .maybeSingle();
  if (error || !child) return null;

  const band = ageBandFor(child.birth_date, cairoToday());
  if (!band)
    return {
      child: { id: child.id, fullName: child.full_name },
      plans: [],
      outline: [],
      reason: 'age',
    };

  const { data: plans, error: pErr } = await supabase
    .from('program_plans')
    .select(
      'id, name, sessions_count, duration_months, price_total, programs!inner(id, name, age_band, is_active)',
    )
    .eq('is_active', true)
    .eq('programs.is_active', true)
    .eq('programs.age_band', band)
    .order('sessions_count', { ascending: true });
  if (pErr) return null;

  const list = plans.map((p) => ({
    id: p.id,
    name: p.name,
    programName: p.programs?.name ?? '',
    sessionsCount: p.sessions_count,
    durationMonths: p.duration_months,
    priceTotal: Number(p.price_total),
  }));
  const programId = plans[0]?.programs?.id;
  let outline: OutlineSession[] = [];
  if (programId) {
    const { data: rows } = await supabase.rpc('program_outline', { p_program: programId });
    outline = (rows ?? []).map((r) => ({
      position: r.session_position,
      domain: r.domain,
      title: r.title,
      mainGoal: r.main_goal,
    }));
  }
  return {
    child: { id: child.id, fullName: child.full_name },
    plans: list,
    outline,
    reason: list.length === 0 ? 'none_active' : 'ok',
  };
}

export type EnrollmentStatus = Database['public']['Enums']['enrollment_status'];

export type PaymentInstructions = { instapay: string | null; vodafoneCash: string | null };

export type EnrollmentView = {
  id: string;
  status: EnrollmentStatus;
  childName: string;
  planName: string;
  sessionsCount: number;
  amount: number;
  /** السعر قبل الخصم وقيمة الخصم (0 إن لم يوجد) لعرض تفصيل المبلغ بصدق. */
  priceTotal: number;
  discountAmount: number;
  reference: string;
  paymentMethod: string | null;
  /** وقت موافقة ولي الأمر على تسجيل الجلسات، أو null (لم يوافق أو سحب). */
  recordingConsentAt: string | null;
  instructions: PaymentInstructions;
};

function settingText(rows: Array<{ key: string; value: unknown }>, key: string): string | null {
  const v = rows.find((r) => r.key === key)?.value;
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}

/** اشتراك واحد لولي الأمر (RLS تحصره في صاحبه) مع بيانات الدفع المعلنة من الإعدادات. */
export async function getEnrollmentView(id: string): Promise<EnrollmentView | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: e, error } = await supabase
    .from('enrollments')
    .select(
      'id, status, amount, discount_amount, payment_reference, payment_method, recording_consent_at, child_profiles(full_name), program_plans(name, sessions_count, price_total)',
    )
    .eq('id', id)
    .maybeSingle();
  if (error || !e) return null;

  const { data: settings } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', [PAYMENT_SETTING_KEYS.instapay, PAYMENT_SETTING_KEYS.vodafoneCash]);
  const rows = settings ?? [];

  return {
    id: e.id,
    status: e.status,
    childName: e.child_profiles?.full_name ?? '',
    planName: e.program_plans?.name ?? '',
    sessionsCount: e.program_plans?.sessions_count ?? 0,
    amount: Number(e.amount),
    priceTotal: Number(e.program_plans?.price_total ?? e.amount),
    discountAmount: Number(e.discount_amount),
    reference: e.payment_reference,
    paymentMethod: e.payment_method,
    recordingConsentAt: e.recording_consent_at,
    instructions: {
      instapay: settingText(rows, PAYMENT_SETTING_KEYS.instapay),
      vodafoneCash: settingText(rows, PAYMENT_SETTING_KEYS.vodafoneCash),
    },
  };
}

export type EnrollmentTrainer = {
  displayName: string;
  bio: string;
  specialties: string[];
  yearsExperience: number | null;
  avatarUrl: string;
};

/**
 * مدرب الاشتراك بملفه المعتمد فقط (يظهر لولي الأمر حين يُسنَد مدرب مفعّل ملفه معتمد).
 * نختار أعمدة الملف العام بالاسم فلا يتسرب جدول الأوقات. null = لا مدرب بعد أو لا ملف معتمد.
 */
export async function getEnrollmentTrainer(
  enrollmentId: string,
): Promise<EnrollmentTrainer | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('enrollments')
    .select(
      'instructors!enrollments_instructor_id_fkey(display_name, bio, specialties, years_experience, avatar_url, profile_approved_at)',
    )
    .eq('id', enrollmentId)
    .maybeSingle();
  const t = data?.instructors;
  if (error || !t || !t.profile_approved_at || !t.bio || !t.avatar_url) return null;
  return {
    displayName: t.display_name,
    bio: t.bio,
    specialties: t.specialties,
    yearsExperience: t.years_experience,
    avatarUrl: t.avatar_url,
  };
}

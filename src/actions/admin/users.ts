'use server';

import { revalidatePath } from 'next/cache';

import { provisionStudentAccount } from '@/lib/admin/provision';
import {
  adminRoleSchema,
  childIdSchema,
  createChildSchema,
  createUserSchema,
  PRIVILEGED_ROLES,
  suspendSchema,
  userIdSchema,
} from '@/lib/admin/user-schemas';
import { ageBandFor, ageInYears } from '@/lib/age';
import { hasPermission, isSuperAdminUser, requirePermission } from '@/lib/auth/session';
import { cairoToday } from '@/lib/cairo-time';
import { generatePassword } from '@/lib/children/credentials';
import { dbFail } from '@/lib/db-errors';
import { formString, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
import {
  type ActionState,
  type AdminPayload,
  fail,
  ok,
  type OneTimeCredentials,
  SERVICE_UNAVAILABLE,
  UNEXPECTED_ERROR,
} from '@/lib/result';
import { loginUrl } from '@/lib/site/origin';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

/** رابط الدخول لرسالة واتساب (يُحذف من الكائن إن تعذّر معرفته). */
async function optionalLoginUrl(): Promise<{ loginUrl?: string }> {
  const url = await loginUrl();
  return url ? { loginUrl: url } : {};
}

const NO_SERVICE = 'إنشاء الحسابات من الإدارة يحتاج مفتاح الخادم (service role) في إعدادات Vercel.';
const SUPER_ONLY = 'المدير العام وحده يمنح أو يعدّل الأدوار الإدارية.';

function isPrivileged(role: string): boolean {
  return (PRIVILEGED_ROLES as readonly string[]).includes(role);
}

/**
 * إنشاء مستخدم من الإدارة (ولي أمر، مدرب، مشرف، مدير عام): حساب مؤكَّد بسر مؤقت يظهر لك مرة واحدة.
 * الخادم يتجاوز RLS هنا، فنفرض القواعد في الكود: الأدوار الإدارية للمدير العام فقط، والمدرب يحتاج صلاحية المدربين.
 */
export async function createUserAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const actor = await requirePermission('canManageUsers');
  const parsed = parseInput(createUserSchema, {
    fullName: formString(formData, 'fullName'),
    email: formString(formData, 'email'),
    phone: formString(formData, 'phone'),
    role: formString(formData, 'role'),
    adminRoleId: formString(formData, 'adminRoleId') || undefined,
  });
  if (!parsed.success) return parsed;
  const d = parsed.data;

  if (isPrivileged(d.role) && !(await isSuperAdminUser())) return fail(SUPER_ONLY);
  if (d.role === 'instructor' && !(await hasPermission('canManageInstructors'))) {
    return fail('إضافة مدرب تحتاج صلاحية إدارة المدربين.');
  }

  const admin = createAdminSupabase();
  if (!admin) return fail(NO_SERVICE);

  const password = generatePassword();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: d.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: d.fullName },
  });
  if (error || !created.user) {
    if (error?.status === 422) return fail('هذا البريد مسجّل بالفعل.', 'email');
    log.error('createUser failed', { status: error?.status });
    return fail(UNEXPECTED_ERROR);
  }
  const userId = created.user.id;
  const rollback = async () => {
    await admin.auth.admin.deleteUser(userId);
  };

  if (d.role !== 'guardian' || d.phone) {
    const upd = await admin
      .from('user_profiles')
      .update({
        ...(d.phone ? { phone: d.phone } : {}),
        ...(d.role !== 'guardian' ? { role: d.role } : {}),
        ...(d.role === 'general_supervisor' ? { admin_role_id: d.adminRoleId ?? null } : {}),
      })
      .eq('id', userId);
    if (upd.error) {
      log.error('set role failed', { code: upd.error.code });
      await rollback();
      return fail(UNEXPECTED_ERROR);
    }
  }
  if (d.role === 'instructor') {
    const ins = await admin
      .from('instructors')
      .insert({ user_id: userId, display_name: d.fullName, status: 'pending_training' });
    if (ins.error) {
      log.error('create instructor failed', { code: ins.error.code });
      await rollback();
      return fail(UNEXPECTED_ERROR);
    }
  }

  await admin.from('audit_logs').insert({
    actor_id: actor.id,
    action: 'create_user',
    entity: 'user_profiles',
    entity_id: userId,
    details: { role: d.role },
  });

  revalidatePath('/admin/users');
  revalidatePath('/admin/instructors');
  return ok({
    message: 'أُنشئ الحساب. أعطِ صاحبه هذه البيانات، ويُنصح بتغيير السر بعد أول دخول.',
    credentials: {
      identifier: d.email,
      password,
      recipient: { name: d.fullName, phone: d.phone ?? null },
      ...(await optionalLoginUrl()),
    },
  });
}

async function loadTargetRole(
  admin: NonNullable<ReturnType<typeof createAdminSupabase>>,
  userId: string,
) {
  const { data } = await admin.from('user_profiles').select('role').eq('id', userId).maybeSingle();
  return data?.role ?? null;
}

type AdminClient = NonNullable<ReturnType<typeof createAdminSupabase>>;

/** من تُرسَل إليه بيانات الدخول: صاحب الحساب نفسه، أو وليّ الأمر إن كان الحساب لطفل. */
async function loadRecipient(
  admin: AdminClient,
  userId: string,
  role: string,
  guardianId?: string,
): Promise<NonNullable<OneTimeCredentials['recipient']>> {
  let ownerId = userId;
  let note: string | undefined;
  if (role === 'student') {
    if (guardianId) ownerId = guardianId;
    else {
      const { data: child } = await admin
        .from('child_profiles')
        .select('guardian_id')
        .eq('account_profile_id', userId)
        .maybeSingle();
      if (child) ownerId = child.guardian_id;
    }
    note = 'هذه بيانات دخول حساب الطالب (طفلك).';
  }
  const { data } = await admin
    .from('user_profiles')
    .select('full_name, phone')
    .eq('id', ownerId)
    .maybeSingle();
  return {
    ...(data?.full_name ? { name: data.full_name } : {}),
    phone: data?.phone ?? null,
    ...(note ? { note } : {}),
  };
}

/** إيقاف/تفعيل حساب. لا يوقف الإداري نفسه، ولا يوقف مديرًا عامًا إلا مدير عام. */
export async function setUserSuspendedAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const actor = await requirePermission('canManageUsers');
  const parsed = parseInput(suspendSchema, {
    userId: formString(formData, 'userId'),
    suspend: formString(formData, 'suspend'),
  });
  if (!parsed.success) return parsed;
  if (parsed.data.userId === actor.id) return fail('لا يمكنك إيقاف حسابك.');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data: target } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('id', parsed.data.userId)
    .maybeSingle();
  if (!target) return fail('المستخدم غير موجود.');
  if (isPrivileged(target.role) && !(await isSuperAdminUser())) return fail(SUPER_ONLY);

  const { data, error } = await supabase
    .from('user_profiles')
    .update(
      parsed.data.suspend
        ? { suspended_at: new Date().toISOString(), suspension_reason: 'أوقفته الإدارة' }
        : { suspended_at: null, suspension_reason: null },
    )
    .eq('id', parsed.data.userId)
    .select('id');
  if (error) {
    log.error('suspend failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذا الحساب.');

  // الإيقاف في ملف المستخدم يغلق القاعدة (RLS)؛ والحظر في Auth يمنع الدخول وتجديد الجلسة (تدقيق 15 نوفمبر، ك-1).
  // التوكن الحالي يعيش حتى انتهاء مدته القصيرة، والقاعدة ترفضه في هذه الأثناء.
  const admin = createAdminSupabase();
  if (!admin) {
    log.warn('suspend: no service key, auth ban skipped');
    revalidatePath('/admin/users');
    return ok({
      message: parsed.data.suspend
        ? 'أُوقف الحساب في المنصة، لكن تعذّر حظر دخوله (مفتاح الخادم غير مضبوط).'
        : 'فُعِّل الحساب.',
    });
  }
  const ban = await admin.auth.admin.updateUserById(parsed.data.userId, {
    ban_duration: parsed.data.suspend ? '876000h' : 'none',
  });
  if (ban.error) {
    log.error('suspend: auth ban failed', { status: ban.error.status });
    revalidatePath('/admin/users');
    return ok({
      message: parsed.data.suspend
        ? 'أُوقف الحساب في المنصة، لكن تعذّر حظر دخوله. أعد المحاولة.'
        : 'فُعِّل الحساب في المنصة، لكن تعذّر رفع حظر الدخول. أعد المحاولة.',
    });
  }
  revalidatePath('/admin/users');
  return ok({ message: parsed.data.suspend ? 'أُوقف الحساب ومُنع دخوله.' : 'فُعِّل الحساب.' });
}

/** سر جديد لأي حساب (ينسى صاحبه سره). يظهر مرة واحدة. الأدوار الإدارية للمدير العام فقط. */
export async function resetUserPasswordAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const actor = await requirePermission('canManageUsers');
  const parsed = parseInput(userIdSchema, { userId: formString(formData, 'userId') });
  if (!parsed.success) return parsed;

  const admin = createAdminSupabase();
  if (!admin) return fail(NO_SERVICE);
  const role = await loadTargetRole(admin, parsed.data.userId);
  if (!role) return fail('المستخدم غير موجود.');
  if (isPrivileged(role) && !(await isSuperAdminUser())) return fail(SUPER_ONLY);

  const password = generatePassword();
  const { data, error } = await admin.auth.admin.updateUserById(parsed.data.userId, { password });
  const email = data.user?.email;
  if (error || !email) {
    log.error('reset password failed', { status: error?.status });
    return fail(UNEXPECTED_ERROR);
  }
  await admin.from('audit_logs').insert({
    actor_id: actor.id,
    action: 'reset_password',
    entity: 'user_profiles',
    entity_id: parsed.data.userId,
    details: {},
  });
  return ok({
    message: 'تم إنشاء سر جديد.',
    credentials: {
      identifier: role === 'student' ? (email.split('@')[0] ?? email) : email,
      password,
      recipient: await loadRecipient(admin, parsed.data.userId, role),
      ...(await optionalLoginUrl()),
    },
  });
}

/** إضافة طفل لولي أمر قائم (من الإدارة). العمر 6–18 كما في إضافة ولي الأمر. */
export async function createChildForGuardianAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const actor = await requirePermission('canManageUsers');
  const parsed = parseInput(createChildSchema, {
    guardianId: formString(formData, 'guardianId'),
    fullName: formString(formData, 'fullName'),
    birthDate: formString(formData, 'birthDate'),
    gender: formString(formData, 'gender'),
  });
  if (!parsed.success) return parsed;
  const d = parsed.data;
  const age = ageInYears(d.birthDate, cairoToday());
  if (age === null || age < 6 || age > 18)
    return fail('البرامج الحالية لأعمار من 6 إلى 18 سنة.', 'birthDate');

  const admin = createAdminSupabase();
  if (!admin) return fail(NO_SERVICE);

  const { error } = await admin.from('child_profiles').insert({
    guardian_id: d.guardianId,
    full_name: d.fullName,
    birth_date: d.birthDate,
    gender: d.gender === 'male' || d.gender === 'female' ? d.gender : null,
  });
  if (error) return dbFail('admin createChild failed', error);
  await admin.from('audit_logs').insert({
    actor_id: actor.id,
    action: 'create_child',
    entity: 'child_profiles',
    entity_id: d.guardianId,
    details: {},
  });
  revalidatePath('/admin/students');
  return ok({ message: 'أُضيف الطفل. أنشئ له حساب دخول من القائمة.' });
}

/** إنشاء حساب دخول لطفل (من الإدارة). يظهر اسم الدخول والسر مرة واحدة. */
export async function createStudentAccountForChildAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const actor = await requirePermission('canManageUsers');
  const parsed = parseInput(childIdSchema, { childId: formString(formData, 'childId') });
  if (!parsed.success) return parsed;

  const admin = createAdminSupabase();
  if (!admin) return fail(NO_SERVICE);

  const { data: child } = await admin
    .from('child_profiles')
    .select('id, full_name, birth_date, guardian_id, account_profile_id, archived_at')
    .eq('id', parsed.data.childId)
    .maybeSingle();
  if (!child || child.archived_at !== null) return fail('ملف الطفل غير موجود.');
  if (child.account_profile_id) return fail('لهذا الطفل حساب دخول بالفعل.');
  const band = ageBandFor(child.birth_date, cairoToday());
  if (!band) return fail('عمر الطفل خارج نطاق البرنامج (6 إلى 18 سنة). راجع تاريخ ميلاده.');

  const result = await provisionStudentAccount(admin, {
    id: child.id,
    fullName: child.full_name,
    guardianId: child.guardian_id,
  });
  if (!result.success) return result;

  await admin.from('audit_logs').insert({
    actor_id: actor.id,
    action: 'create_student_account',
    entity: 'child_profiles',
    entity_id: child.id,
    details: { by: 'admin' },
  });
  revalidatePath('/admin/students');
  return ok({
    message: 'أُنشئ حساب الطفل.',
    credentials: {
      identifier: result.data.username,
      password: result.data.password,
      recipient: await loadRecipient(admin, child.id, 'student', child.guardian_id),
      ...(await optionalLoginUrl()),
    },
  });
}

/** إنشاء/تعديل دور إداري (مجموعة صلاحيات). المدير العام فقط (والقاعدة تفرضه أيضًا). */
export async function saveAdminRoleAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  if (!(await isSuperAdminUser())) return fail(SUPER_ONLY);

  const parsed = parseInput(adminRoleSchema, {
    roleId: formString(formData, 'roleId') || undefined,
    name: formString(formData, 'name'),
    permissions: formData.getAll('permissions').filter((v): v is string => typeof v === 'string'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { roleId, name, permissions } = parsed.data;
  const { error } = roleId
    ? await supabase.from('admin_roles').update({ name, permissions }).eq('id', roleId)
    : await supabase.from('admin_roles').insert({ name, permissions });
  if (error) {
    log.error('saveAdminRole failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }
  revalidatePath('/admin/roles');
  return ok({ message: roleId ? 'حُدِّث الدور.' : 'أُنشئ الدور.' });
}

/** تعيين الدور الإداري لمشرف قائم. */
export async function assignAdminRoleAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  if (!(await isSuperAdminUser())) return fail(SUPER_ONLY);
  const parsed = parseInput(userIdSchema, { userId: formString(formData, 'userId') });
  if (!parsed.success) return parsed;
  const roleId = formString(formData, 'adminRoleId');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ admin_role_id: roleId || null })
    .eq('id', parsed.data.userId)
    .eq('role', 'general_supervisor')
    .select('id');
  if (error) {
    log.error('assignAdminRole failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }
  if (data.length === 0) return fail('هذا المستخدم ليس مشرفًا.');
  revalidatePath('/admin/users');
  return ok({ message: 'حُدِّث الدور الإداري.' });
}

import type { Metadata } from 'next';
import Link from 'next/link';

import { submitProfileRequestAction } from '@/actions/instructor';
import { InstructorProfileForm } from '@/components/forms/InstructorProfileForm';
import { LoadError } from '@/components/ui/PageStates';
import { getMyProfile } from '@/data/instructor-profile';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'ملفي العام | رائد' };

export default async function InstructorProfilePage() {
  const profile = await getMyProfile();
  if (!profile) return <LoadError what="ملفك" />;

  const { approved, latest } = profile;
  const pending = latest?.status === 'pending';
  const rejected = latest?.status === 'rejected';
  // نعرض في النموذج آخر ما كتبه المدرب (المعلّق أو المرفوض) وإلا المعتمد.
  const base = pending || rejected ? latest : null;
  const initial = {
    bio: base?.bio ?? approved.bio ?? '',
    specialties: base?.specialties ?? approved.specialties,
    yearsExperience: base?.yearsExperience ?? approved.yearsExperience,
    avatarUrl: base?.avatarUrl ?? approved.avatarUrl,
  };
  const visible = profile.status === 'active' && approved.approvedAt !== null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">ملفي العام</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          هذا ما يراه أولياء الأمور في صفحة «مدربو رائد» باسم «{profile.displayName}». لا يظهر شيء
          منه قبل أن تعتمده الإدارة، وكل تعديل لاحق يمرّ على المراجعة أيضًا. لا تكتب هنا أرقام تواصل
          ولا روابط حسابات.
        </p>
      </div>

      <p
        className={`rounded-xl px-4 py-3 text-sm ${visible ? 'bg-raed-green/10' : 'bg-raed-sand'}`}
        role="status"
      >
        {pending
          ? `ملفك قيد المراجعة منذ ${formatCairoDateTime(latest.createdAt)}. يمكنك تعديله وإعادة الإرسال.`
          : visible
            ? 'ملفك معتمد ويظهر للزوار الآن.'
            : approved.approvedAt
              ? 'ملفك معتمد، ويظهر بعد تفعيل حسابك كمدرب.'
              : 'لم يُعتمد ملفك بعد: أكمل البيانات وأرسلها للمراجعة.'}
      </p>

      {rejected && latest.feedback ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm" role="alert">
          <p className="font-bold">طلبك الأخير يحتاج تعديلًا</p>
          <p className="mt-1 whitespace-pre-line">{latest.feedback}</p>
        </div>
      ) : null}

      <InstructorProfileForm action={submitProfileRequestAction} initial={initial} />
    </div>
  );
}

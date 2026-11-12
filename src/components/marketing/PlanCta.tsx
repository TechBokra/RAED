'use client';

import Link from 'next/link';

import { useOfferingViewer } from '@/lib/offerings/viewer-client';

const BASE =
  'block w-full rounded-xl bg-raed-orange px-5 py-3 text-center text-sm font-bold text-raed-green transition hover:bg-raed-orange/90';

/**
 * زر الباقة بحسب من يشاهد: الزائر للتسجيل، وولي الأمر لإكمال الاشتراك لابنه مباشرة،
 * والطالب لإرسال طلب لولي أمره. تُرسم الصفحة العامة للزائر كما هي ثم يتبدل الزر عند وجود جلسة.
 */
export function PlanCta({ planId }: { planId: string }) {
  const viewer = useOfferingViewer();

  if (viewer.kind === 'guardian') {
    if (viewer.children.length === 0) {
      return (
        <Link href="/account/children/new" className={BASE}>
          أضف ابنك ثم اشترك
        </Link>
      );
    }
    const only = viewer.children.length === 1 ? viewer.children[0] : undefined;
    if (only) {
      return (
        <Link href={`/account/enroll?child=${only.id}&plan=${planId}`} className={BASE}>
          اشترك لـ {only.fullName}
        </Link>
      );
    }
    return (
      <form action="/account/enroll" method="get" className="space-y-2">
        <input type="hidden" name="plan" value={planId} />
        <label className="block text-xs font-semibold">
          لأي من أبنائك؟
          <select
            name="child"
            required
            defaultValue=""
            className="mt-1 w-full rounded-xl border border-raed-green/20 bg-white px-3 py-2 text-sm"
          >
            <option value="" disabled>
              اختر الابن
            </option>
            {viewer.children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={BASE}>
          ابدأ الاشتراك
        </button>
      </form>
    );
  }
  if (viewer.kind === 'student') {
    return (
      <Link href={`/student/requests/new?kind=plan&plan=${planId}`} className={BASE}>
        اطلبها من ولي أمرك
      </Link>
    );
  }
  if (viewer.kind === 'other') {
    return (
      <Link href={viewer.home} className={BASE}>
        الذهاب للوحتي
      </Link>
    );
  }
  return (
    <Link href="/signup" className={BASE}>
      ابدأ الاشتراك
    </Link>
  );
}

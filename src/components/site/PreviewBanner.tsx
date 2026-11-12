import { draftMode } from 'next/headers';

import { exitSitePreviewAction } from '@/actions/admin/site-texts';

/** شريط ثابت أعلى الصفحة العامة أثناء معاينة نصوص الموقع (ما تراه يشمل النصوص غير المنشورة). */
export async function PreviewBanner() {
  let on = false;
  try {
    on = (await draftMode()).isEnabled;
  } catch {
    return null;
  }
  if (!on) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-raed-orange px-4 py-2 text-sm font-semibold text-raed-green"
    >
      <span>وضع معاينة نصوص الموقع: تظهر هنا النصوص غير المنشورة أيضًا، ولا يراها الزوار.</span>
      <form action={exitSitePreviewAction}>
        <button
          type="submit"
          className="rounded-lg bg-white px-3 py-1 text-raed-orange-deep transition hover:bg-raed-cream"
        >
          إنهاء المعاينة
        </button>
      </form>
    </div>
  );
}

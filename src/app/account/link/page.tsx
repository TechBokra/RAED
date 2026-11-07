import type { Metadata } from 'next';
import Link from 'next/link';

import { previewMemberLinkAction, redeemMemberLinkAction } from '@/actions/member';
import { LinkMemberForm } from '@/components/forms/LinkMemberForm';

export const metadata: Metadata = { title: 'ربط حساب ابن | رائد' };

export default function LinkMemberPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link
          href="/account"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← حسابي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">ربط حساب ابن سجّل بنفسه</h1>
        <p className="mt-2 leading-7 text-raed-green/80">
          إن أنشأ ابنك (15–18 سنة) حسابه بنفسه، يعطيك كودًا من صفحته. اكتبه هنا لتربط حسابه بحسابك؛
          بعدها تشترك له وتتابع تقدّمه وتقاريره وتتواصل مع مدربه.
        </p>
      </div>
      <LinkMemberForm
        previewAction={previewMemberLinkAction}
        redeemAction={redeemMemberLinkAction}
      />
    </div>
  );
}

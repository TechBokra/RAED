import type { Metadata } from 'next';
import Link from 'next/link';

import { addChildAction } from '@/actions/children';
import { AddChildForm } from '@/components/forms/AddChildForm';

export const metadata: Metadata = { title: 'إضافة ابن | رائد' };

export default function NewChildPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-2xl font-bold">إضافة ابن</h1>
      <p className="mb-8 text-raed-green/70">أضف ملف طفلك لنحدد البرنامج المناسب لعمره.</p>
      <AddChildForm action={addChildAction} />
      <p className="mt-6 text-sm">
        <Link href="/account" className="font-bold text-raed-orange-deep hover:underline">
          رجوع للوحة
        </Link>
      </p>
    </div>
  );
}

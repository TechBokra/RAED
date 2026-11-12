import type { Metadata } from 'next';
import Link from 'next/link';

import { startSitePreviewAction } from '@/actions/admin/site-texts';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass, smallSecondaryButton } from '@/components/ui/styles';
import { getSiteTextStates } from '@/data/admin/site-texts';
import { requirePermission } from '@/lib/auth/session';
import { type PageGroup, pageGroups } from '@/lib/site-texts/admin';

export const metadata: Metadata = { title: 'نصوص الموقع | إدارة رائد' };
export const dynamic = 'force-dynamic';

function GroupCard({
  group,
  states,
}: {
  group: PageGroup;
  states: NonNullable<Awaited<ReturnType<typeof getSiteTextStates>>>;
}) {
  const mine = group.slots.map((s) => states.get(s.key)).filter((s) => s !== undefined);
  const published = mine.filter((s) => s.isActive).length;
  const drafts = mine.length - published;
  return (
    <li className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
      <div>
        <Link
          href={`/admin/site-texts/${group.page}`}
          className="text-lg font-bold text-raed-green hover:underline"
        >
          {group.label}
        </Link>
        <p className="mt-1 text-xs text-raed-green/70">
          {group.slots.length} موضعًا · {published} معدَّل منشور
          {drafts > 0 ? ` · ${drafts} معدَّل غير منشور` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form action={startSitePreviewAction}>
          <input type="hidden" name="page" value={group.page} />
          <button type="submit" className={smallSecondaryButton}>
            معاينة الصفحة
          </button>
        </form>
        <Link
          href={`/admin/site-texts/${group.page}`}
          className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-raed-green-light"
        >
          تحرير النصوص
        </Link>
      </div>
    </li>
  );
}

export default async function SiteTextsPage() {
  await requirePermission('canManageContent');
  const states = await getSiteTextStates();
  if (!states) return <LoadError what="نصوص الموقع" />;
  const groups = pageGroups();

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold">نصوص الموقع</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          عدّل أي نص يراه الزائر: يُعرض النص الأصلي حتى تنشر نصًّا معدَّلًا. «معاينة الصفحة» تفتحها
          بنصوصك غير المنشورة أيضًا دون أن يراها الزوار. للتحرير الجماعي أو للمراجعة اللغوية
          والقانونية خارج الموقع يمكنك بدلًا من ذلك استعمال{' '}
          <Link
            href="/admin/content-import/kind/pagetexts"
            className="font-semibold text-raed-orange-deep underline"
          >
            التغذية بالملفات
          </Link>
          .
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">الصفحات والأقسام</h2>
        <ul className="space-y-3">
          {groups
            .filter((g) => !g.legal)
            .map((g) => (
              <GroupCard key={g.page} group={g} states={states} />
            ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">الوثائق القانونية</h2>
        <p className="max-w-3xl text-xs text-raed-orange-deep">
          نصوص قانونية: لا تنشر تعديلًا قبل مراجعته قانونيًا. كل تغيير محفوظ في سجل يمكن الرجوع
          إليه.
        </p>
        <ul className="space-y-3">
          {groups
            .filter((g) => g.legal)
            .map((g) => (
              <GroupCard key={g.page} group={g} states={states} />
            ))}
        </ul>
      </section>
    </div>
  );
}

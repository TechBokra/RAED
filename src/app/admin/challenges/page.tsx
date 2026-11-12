import type { Metadata } from 'next';
import Link from 'next/link';

import {
  setChallengeScopeStatusAction,
  setChallengeStatusAction,
  updateChallengeAction,
} from '@/actions/admin/curriculum';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { ChallengeEditForm } from '@/components/admin/ChallengeEditForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getChallengeBank, getChallengeMatrix } from '@/data/admin/challenges';
import { ageBandLabel } from '@/lib/age';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'التحديات اليومية | إدارة رائد' };

const TYPE_LABELS: Record<string, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أم خطأ',
  situation: 'موقف',
  fill_blank: 'أكمل الجملة',
  sequence: 'ترتيب',
  emotion_image: 'صورة مشاعر',
};

const BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;
const DOMAINS = ['psychological', 'social', 'religious', 'health', 'personal'] as const;
/** محاوران حساسان: يراجعهما مختص قبل النشر (قرار المالك 7 نوفمبر). */
const SPECIALIST_DOMAINS: readonly string[] = ['religious', 'health'];

type Props = { searchParams: Promise<{ band?: string; domain?: string; show?: string }> };

export default async function ChallengesPage({ searchParams }: Props) {
  await requirePermission('canManageContent');
  const sp = await searchParams;
  const band = BANDS.find((b) => b === sp.band) ?? '6-9';
  const domain = DOMAINS.find((d) => d === sp.domain);
  const showAll = sp.show === 'all';
  const [matrix, bank, canWrite] = await Promise.all([
    getChallengeMatrix(),
    getChallengeBank({ band, ...(domain ? { domain } : {}) }),
    hasPermission('canManageContent'),
  ]);

  if (!matrix || !bank) {
    return <LoadError what="التحديات" />;
  }

  const groups = bank
    .map((g) => ({
      ...g,
      items: showAll ? g.items : g.items.filter((i) => i.status !== 'published'),
    }))
    .filter((g) => g.items.length > 0);
  const published = matrix.reduce((n, c) => n + c.published, 0);
  const total = matrix.reduce((n, c) => n + c.total, 0);
  const scope = matrix
    .filter((c) => c.band === band && (!domain || c.domain === domain))
    .reduce((acc, c) => ({ published: acc.published + c.published, total: acc.total + c.total }), {
      published: 0,
      total: 0,
    });
  const cell = (b: string, d: string) => matrix.find((c) => c.band === b && c.domain === d);
  const href = (next: { band?: string; domain?: string | null; show?: string }) => {
    const q = new URLSearchParams({ band });
    if (domain) q.set('domain', domain);
    if (showAll) q.set('show', 'all');
    if (next.band) q.set('band', next.band);
    if (next.domain === null) q.delete('domain');
    else if (next.domain) q.set('domain', next.domain);
    if (next.show === 'draft') q.delete('show');
    else if (next.show) q.set('show', next.show);
    return `/admin/challenges?${q.toString()}`;
  };
  const tab = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-semibold ${
      active ? 'bg-raed-green text-white' : 'border border-raed-green/20 hover:bg-raed-sand/50'
    }`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">التحديات اليومية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          <span className="tabular-nums">{published}</span> منشورة من{' '}
          <span className="tabular-nums">{total}</span> · لا يرى الأطفال إلا المنشور منها.
        </p>
        <p className="mt-2 text-sm text-raed-green/70">
          راجع كل تحدٍّ: الصياغة مناسبة لعمر الفئة المعروضة، والإجابة المعلَّمة صحيحة، والشرح لطيف
          وإيجابي، ولا يطلب من الطفل بيانات خاصة. النقاط تُمنح على إتمام التحدي لا على صحة الإجابة.
          المراجعة مرحلية: فئة 6–9 أولًا، وتُراجَع المحاور الدينية والصحية بمختص قبل النشر.
        </p>
        <p className="mt-2 text-sm">
          <Link
            href="/admin/challenges/health"
            className="font-semibold underline-offset-2 hover:underline"
          >
            صحة المخزون: ما تغطيه التحديات المنشورة من كل باقة ←
          </Link>
        </p>
      </div>

      <section
        aria-label="التقدّم"
        className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white"
      >
        <table className="w-full min-w-[34rem] text-sm">
          <caption className="px-3 py-2 text-start font-bold">التقدّم: منشور / كل التحديات</caption>
          <thead className="bg-raed-sand/40">
            <tr>
              <th className="px-3 py-2 text-start">الفئة</th>
              {DOMAINS.map((d) => (
                <th key={d} className="px-3 py-2 text-start">
                  {DOMAIN_LABELS[d]}
                  {SPECIALIST_DOMAINS.includes(d) ? ' *' : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BANDS.map((b) => (
              <tr key={b} className="border-t border-raed-green/10">
                <td className="px-3 py-2 font-semibold">{ageBandLabel(b)}</td>
                {DOMAINS.map((d) => {
                  const c = cell(b, d);
                  return (
                    <td key={d} className="px-3 py-2 tabular-nums">
                      <Link
                        href={href({ band: b, domain: d })}
                        className="underline-offset-2 hover:underline"
                      >
                        {c ? `${c.published} / ${c.total}` : '—'}
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-3 py-2 text-xs text-raed-green/70">* يراجعه مختص قبل النشر.</p>
      </section>

      {canWrite ? (
        <section
          aria-label="التحكم بالنشر"
          className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-5"
        >
          <h2 className="font-bold">التحكم بالنشر</h2>
          <p className="text-sm text-raed-green/70">
            النشر والإرجاع لمسودة بالجملة. لا يُنشر إلا تحدٍّ له مفتاح إجابة وخيارات صالحة، وإن فشل
            واحد توقفت العملية كلها. المنشور يظهر للأطفال فورًا في الإسناد التالي.
          </p>
          <div className="space-y-3">
            <div>
              <p className="mb-2 text-sm font-semibold">
                الاختيار الحالي: {ageBandLabel(band)}
                {domain ? ` · ${DOMAIN_LABELS[domain]}` : ' · كل المحاور'}{' '}
                <span className="font-normal text-raed-green/70 tabular-nums">
                  ({scope.published} منشور · {scope.total - scope.published} مسودة)
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                <AdminActionForm
                  action={setChallengeScopeStatusAction}
                  hidden={{ status: 'published', band, ...(domain ? { domain } : {}) }}
                  label="نشر كل المسودات هنا"
                  confirmMessage="نشر كل مسودات الاختيار الحالي؟ ستظهر للأطفال."
                  disabledReason={scope.total - scope.published === 0 ? 'لا مسودات' : ''}
                />
                <AdminActionForm
                  action={setChallengeScopeStatusAction}
                  hidden={{ status: 'draft', band, ...(domain ? { domain } : {}) }}
                  label="إرجاع كل المنشور هنا إلى مسودة"
                  tone="neutral"
                  confirmMessage="إيقاف نشر كل تحديات الاختيار الحالي؟ لن يظهر منها جديد للأطفال."
                  disabledReason={scope.published === 0 ? 'لا منشور' : ''}
                />
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">كل المنصة</p>
              <div className="flex flex-wrap gap-2">
                <AdminActionForm
                  action={setChallengeScopeStatusAction}
                  hidden={{ status: 'published', all: '1' }}
                  label="نشر كل المسودات في المنصة"
                  confirmMessage="نشر كل المسودات في كل الفئات والمحاور؟ ستظهر للأطفال دون مراجعة إضافية."
                  disabledReason={total - published === 0 ? 'لا مسودات' : ''}
                />
                <AdminActionForm
                  action={setChallengeScopeStatusAction}
                  hidden={{ status: 'draft', all: '1' }}
                  label="إيقاف نشر كل التحديات"
                  tone="neutral"
                  confirmMessage="إيقاف نشر كل التحديات في المنصة؟ لن يجد الأطفال تحديات جديدة."
                  disabledReason={published === 0 ? 'لا منشور' : ''}
                />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <nav aria-label="تصفية" className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {BANDS.map((b) => (
            <Link key={b} href={href({ band: b })} className={tab(b === band)}>
              {ageBandLabel(b)}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={href({ domain: null })} className={tab(!domain)}>
            كل المحاور
          </Link>
          {DOMAINS.map((d) => (
            <Link key={d} href={href({ domain: d })} className={tab(d === domain)}>
              {DOMAIN_LABELS[d]}
            </Link>
          ))}
          <Link href={href({ show: showAll ? 'draft' : 'all' })} className={tab(showAll)}>
            {showAll ? 'إظهار المسودات فقط' : 'إظهار المنشور أيضًا'}
          </Link>
        </div>
      </nav>

      {groups.length === 0 ? (
        <EmptyState>لا تحديات مطابقة لهذا الاختيار.</EmptyState>
      ) : (
        groups.map((g) => {
          const drafts = g.items.filter((i) => i.status === 'draft').length;
          return (
            <section
              key={g.sessionId}
              className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold">
                  الجلسة <span className="tabular-nums">{g.position}</span> · {g.title}
                </h2>
                {canWrite && drafts > 0 ? (
                  <AdminActionForm
                    action={setChallengeStatusAction}
                    hidden={{ sessionId: g.sessionId, status: 'published' }}
                    label={`نشر كل المسودات (${drafts})`}
                    confirmMessage={`نشر ${drafts} تحدٍّ من هذه الجلسة؟ تأكد أنك راجعتها كلها.`}
                  />
                ) : null}
              </div>
              <ul className="space-y-3">
                {g.items.map((i) => (
                  <li key={i.id} className="space-y-2 rounded-xl bg-raed-cream/60 p-4 text-sm">
                    <p className="text-xs text-raed-green/70">
                      {TYPE_LABELS[i.type] ?? i.type} ·{' '}
                      {i.status === 'published' ? 'منشور' : 'مسودة'}
                    </p>
                    <p className="font-semibold">{i.prompt}</p>
                    <ul className="space-y-1">
                      {i.options.map((o) => (
                        <li
                          key={o.id}
                          className={o.id === i.correctId ? 'font-bold text-raed-green-muted' : ''}
                        >
                          {o.label}
                          {o.id === i.correctId ? ' ← الإجابة الصحيحة' : ''}
                        </li>
                      ))}
                    </ul>
                    {i.explanation ? (
                      <p className="text-raed-green/70">الشرح: {i.explanation}</p>
                    ) : null}
                    {canWrite ? (
                      <ChallengeEditForm item={i} action={updateChallengeAction} />
                    ) : null}
                    {canWrite ? (
                      i.status === 'draft' ? (
                        <AdminActionForm
                          action={setChallengeStatusAction}
                          hidden={{ itemId: i.id, status: 'published' }}
                          label="نشر"
                        />
                      ) : (
                        <AdminActionForm
                          action={setChallengeStatusAction}
                          hidden={{ itemId: i.id, status: 'draft' }}
                          label="إرجاع لمسودة"
                          tone="neutral"
                        />
                      )
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  restoreSiteTextVersionAction,
  saveSiteTextAction,
  startSitePreviewAction,
} from '@/actions/admin/site-texts';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { SiteTextForm } from '@/components/admin/SiteTextForm';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass, smallSecondaryButton } from '@/components/ui/styles';
import {
  getSiteTextStates,
  getSiteTextVersionsFor,
  type SiteTextState,
} from '@/data/admin/site-texts';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { pageGroupById, sectionsOf } from '@/lib/site-texts/admin';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  const group = pageGroupById(page);
  return { title: `${group?.label ?? 'نصوص'} | نصوص الموقع | إدارة رائد` };
}

function statusOf(state: SiteTextState | undefined): { label: string; tone: string } {
  if (!state) return { label: 'النص الافتراضي', tone: 'bg-raed-sand text-raed-green' };
  return state.isActive
    ? { label: 'معدَّل ومنشور', tone: 'bg-raed-green text-white' }
    : { label: 'معدَّل غير منشور', tone: 'bg-raed-orange/20 text-raed-orange-deep' };
}

export default async function SiteTextsPageEditor({ params }: Props) {
  await requirePermission('canManageContent');
  const { page } = await params;
  const group = pageGroupById(page);
  if (!group) notFound();

  const states = await getSiteTextStates();
  if (!states) return <LoadError what="نصوص الموقع" />;
  const edited = group.slots.filter((s) => states.has(s.key)).map((s) => s.key);
  const versions = await getSiteTextVersionsFor(edited);
  if (!versions) return <LoadError what="سجل النصوص" />;

  const sections = sectionsOf(group);

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <Link href="/admin/site-texts" className="text-sm font-semibold text-raed-orange-deep">
          → نصوص الموقع
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{group.label}</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {group.slots.length} موضعًا، منها {edited.length} معدَّل. احفظ التعديل أولًا ثم افتح
          المعاينة لتراه في الصفحة نفسها، وانشره بخانة «منشور».
        </p>
        <form action={startSitePreviewAction} className="mt-3">
          <input type="hidden" name="page" value={group.page} />
          <button type="submit" className={smallSecondaryButton}>
            معاينة الصفحة ({group.path})
          </button>
        </form>
        {group.legal ? (
          <p className="mt-3 rounded-xl bg-raed-orange/10 px-4 py-3 text-sm text-raed-orange-deep">
            وثيقة قانونية: لا تنشر أي تعديل قبل مراجعته قانونيًا. أرقام السياسات (مثل أيام
            الاسترداد) تُملأ تلقائيًا من الإعدادات عبر رموز مثل{' '}
            <code dir="ltr">{'{{refundFullDays}}'}</code>
            فلا تكتبها رقمًا.
          </p>
        ) : null}
      </div>

      <div className="space-y-3">
        {sections.map((sec) => {
          const secEdited = sec.slots.filter((s) => states.has(s.key)).length;
          return (
            <details key={sec.section} open={secEdited > 0} className={cardClass}>
              <summary className="cursor-pointer font-bold">
                {sec.section}{' '}
                <span className="text-xs font-normal text-raed-green/70">
                  · {sec.slots.length} موضعًا{secEdited > 0 ? ` · ${secEdited} معدَّل` : ''}
                </span>
              </summary>
              <ul className="mt-4 space-y-6">
                {sec.slots.map((slot) => {
                  const state = states.get(slot.key);
                  const status = statusOf(state);
                  const history = versions.get(slot.key) ?? [];
                  return (
                    <li key={slot.key} className="space-y-3 border-t border-raed-green/10 pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status.tone}`}
                        >
                          {status.label}
                        </span>
                        {state ? (
                          <span className="text-xs text-raed-green/70">
                            آخر تعديل {formatCairoDateTime(state.updatedAt)}
                          </span>
                        ) : null}
                      </div>
                      <p className="rounded-xl bg-raed-cream/70 p-3 text-sm">
                        <span className="font-semibold">النص الافتراضي: </span>
                        <span className="whitespace-pre-line">{slot.text}</span>
                      </p>
                      <SiteTextForm
                        action={saveSiteTextAction}
                        slotKey={slot.key}
                        label={slot.field}
                        defaultText={slot.text}
                        initialValue={state?.value ?? slot.text}
                        initialActive={state?.isActive ?? false}
                        multiline={slot.multiline}
                        max={slot.max}
                        tokens={slot.tokens}
                        legal={slot.legal}
                      />
                      {history.length > 1 ? (
                        <details className="text-sm">
                          <summary className="cursor-pointer font-semibold text-raed-green/80">
                            سجل التعديلات ({history.length})
                          </summary>
                          <ul className="mt-2 space-y-2">
                            {history.map((v) => (
                              <li
                                key={v.id}
                                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-raed-green/10 p-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs text-raed-green/70">
                                    {formatCairoDateTime(v.changedAt)} ·{' '}
                                    {v.isActive ? 'كان منشورًا' : 'غير منشور'}
                                  </p>
                                  <p className="mt-1 line-clamp-3 whitespace-pre-line">{v.value}</p>
                                </div>
                                {v.value !== state?.value ? (
                                  <AdminActionForm
                                    action={restoreSiteTextVersionAction}
                                    hidden={{ key: slot.key, versionId: String(v.id) }}
                                    label="استرجاع هذا النص"
                                    tone="neutral"
                                    confirmMessage="يُعاد هذا النص إلى حقل الموضع ويبقى حال النشر كما هو. متابعة؟"
                                  />
                                ) : (
                                  <span className="text-xs font-semibold text-raed-green/70">
                                    الحالي
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}

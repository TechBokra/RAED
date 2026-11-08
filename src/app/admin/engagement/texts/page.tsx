import type { Metadata } from 'next';
import Link from 'next/link';

import { deleteEngagementItemAction, saveEngagementItemAction } from '@/actions/admin-engagement';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EngagementItemForm } from '@/components/admin/EngagementForms';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { type Band, BANDS, getEngagementTexts } from '@/data/admin-engagement-texts';
import { requirePermission } from '@/lib/auth/session';
import { ITEM_KIND_LABELS } from '@/lib/engagement/engagement';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'نصوص المهام والتمهيد | إدارة رائد' };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ band?: string }> };

export default async function EngagementTextsPage({ searchParams }: Props) {
  await requirePermission('canManageContent');
  const { band: raw } = await searchParams;
  const band: Band = BANDS.find((b) => b === raw) ?? '6-9';
  const rows = await getEngagementTexts(band);
  if (!rows) return <LoadError what="نصوص المهام" />;

  const overridden = rows.filter((r) => r.items.mission || r.items.preview).length;

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <Link href="/admin/engagement" className="text-sm font-semibold text-raed-orange-deep">
          → رحلة الأسبوع
        </Link>
        <h1 className="mt-2 text-2xl font-bold">نصوص المهام والتمهيد</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          افتراضيًا تُعرض مهمة اليوم 3 بنص «التحدي التطبيقي» من المنهج، ويُعرض تمهيد اليوم 6 بعنوان
          الجلسة القادمة. هنا تكتب نصًا بديلًا بصوت الطفل لأي جلسة. المنشور وحده يظهر للطفل، ويحذف
          الحذفُ البديلَ فيعود نص المنهج. {overridden} جلسة بنص بديل في هذه الفئة.
        </p>
      </div>

      <nav aria-label="الفئة العمرية" className="flex flex-wrap gap-2">
        {BANDS.map((b) => (
          <Link
            key={b}
            href={`/admin/engagement/texts?band=${b}`}
            aria-current={b === band ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              b === band
                ? 'bg-raed-green text-white'
                : 'border border-raed-green/30 text-raed-green hover:bg-raed-sand/50'
            }`}
          >
            {b}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState>لا جلسات منهج لهذه الفئة.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.sessionId} className={cardClass}>
              <details open={Boolean(r.items.mission || r.items.preview)}>
                <summary className="cursor-pointer">
                  <span className="font-bold">
                    {r.position}. {r.title}
                  </span>{' '}
                  <span className="text-xs text-raed-green/70">
                    · {DOMAIN_LABELS[r.domain] ?? r.domain}
                    {r.items.mission
                      ? ` · مهمة ${r.items.mission.status === 'published' ? 'منشورة' : 'مسودة'}`
                      : ''}
                    {r.items.preview
                      ? ` · تمهيد ${r.items.preview.status === 'published' ? 'منشور' : 'مسودة'}`
                      : ''}
                  </span>
                </summary>
                <div className="mt-4 space-y-5">
                  <p className="rounded-xl bg-raed-cream/70 p-3 text-sm">
                    <span className="font-semibold">نص المنهج للمهمة: </span>
                    {r.curriculumText ?? 'لا نص (تتحول المهمة إلى تحدٍّ)'}
                  </p>
                  {(['mission', 'preview'] as const).map((kind) => {
                    const item = r.items[kind];
                    return (
                      <div key={kind} className="space-y-2">
                        <EngagementItemForm
                          action={saveEngagementItemAction}
                          programSessionId={r.sessionId}
                          kind={kind}
                          label={ITEM_KIND_LABELS[kind]}
                          initialBody={item?.body ?? ''}
                          placeholder={
                            kind === 'mission' ? 'نص المهمة بصوت الطفل' : 'نص التمهيد بصوت الطفل'
                          }
                        />
                        {item ? (
                          <AdminActionForm
                            action={deleteEngagementItemAction}
                            hidden={{ id: item.id }}
                            label="حذف البديل"
                            tone="neutral"
                            confirmMessage="يُحذف النص البديل ويعود نص المنهج. متابعة؟"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { setSessionStatusAction } from '@/actions/admin/curriculum';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { getCurriculumSession } from '@/data/admin/curriculum';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'جلسة منهج | إدارة رائد' };

type Props = { params: Promise<{ id: string }> };

export default async function CurriculumSessionPage({ params }: Props) {
  await requirePermission('canManageContent');
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [s, canWrite] = await Promise.all([
    getCurriculumSession(id),
    hasPermission('canManageContent'),
  ]);
  if (!s) notFound();

  return (
    <article className="space-y-6">
      <p className="text-sm">
        <Link
          href="/admin/curriculum"
          className="font-semibold text-raed-orange-deep hover:underline"
        >
          ← كل الجلسات
        </Link>
      </p>

      <header>
        <h1 className="text-2xl font-bold">
          الجلسة <span className="tabular-nums">{s.position}</span> · {s.title}
        </h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {DOMAIN_LABELS[s.domain] ?? s.domain} ·{' '}
          {s.status === 'approved'
            ? `معتمدة${s.approvedAt ? ` · ${formatCairoDateTime(s.approvedAt)}` : ''}`
            : 'مسودة'}
        </p>
      </header>

      <section className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-6">
        <div>
          <h2 className="mb-1 font-bold">الهدف الرئيسي</h2>
          <p>{s.mainGoal}</p>
        </div>
        <div>
          <h2 className="mb-1 font-bold">الأهداف الفرعية</h2>
          <ul className="list-disc space-y-1 ps-5">
            {s.subGoals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
        {s.coreActivity ? (
          <div>
            <h2 className="mb-1 font-bold">النشاط الأساسي (20 دقيقة)</h2>
            <p className="whitespace-pre-line">{s.coreActivity}</p>
          </div>
        ) : null}
        {s.appliedChallenge ? (
          <div>
            <h2 className="mb-1 font-bold">التحدي التطبيقي</h2>
            <p>{s.appliedChallenge}</p>
          </div>
        ) : null}
      </section>

      {canWrite ? (
        s.status === 'draft' ? (
          <AdminActionForm
            action={setSessionStatusAction}
            hidden={{ sessionId: s.id, status: 'approved' }}
            label="اعتماد هذه الجلسة"
            confirmMessage="اعتماد الجلسة؟ تأكد أنك راجعتها كاملة."
          />
        ) : (
          <AdminActionForm
            action={setSessionStatusAction}
            hidden={{ sessionId: s.id, status: 'draft' }}
            label="إرجاع إلى مسودة"
            tone="neutral"
            confirmMessage="إرجاع الجلسة إلى مسودة؟"
          />
        )
      ) : null}
    </article>
  );
}

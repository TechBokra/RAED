import type { Metadata } from 'next';
import { setChallengeStatusAction } from '@/actions/admin-curriculum';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { getChallengeBank } from '@/data/admin-challenges';
import { hasPermission, requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'التحديات اليومية | إدارة رائد' };

const TYPE_LABELS: Record<string, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أم خطأ',
  situation: 'موقف',
  fill_blank: 'أكمل الجملة',
  sequence: 'ترتيب',
  emotion_image: 'صورة مشاعر',
};

export default async function ChallengesPage() {
  await requirePermission('canManageContent');
  const [groups, canWrite] = await Promise.all([
    getChallengeBank(),
    hasPermission('canManageContent'),
  ]);

  if (!groups) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل التحديات الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  const all = groups.flatMap((g) => g.items);
  const published = all.filter((i) => i.status === 'published').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">التحديات اليومية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          <span className="tabular-nums">{published}</span> منشورة من{' '}
          <span className="tabular-nums">{all.length}</span> · لا يرى الأطفال إلا المنشور منها.
        </p>
        <p className="mt-2 text-sm text-raed-green/70">
          راجع كل تحدٍّ: الصياغة مناسبة لعمر 6–9، والإجابة المعلَّمة صحيحة، والشرح لطيف وإيجابي، ولا
          يطلب من الطفل بيانات خاصة. النقاط تُمنح على إتمام التحدي لا على صحة الإجابة.
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا تحديات بعد.
        </p>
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
                    <p className="text-xs text-raed-green/60">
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

import type { Metadata } from 'next';

import { unlinkMemberAction } from '@/actions/member';
import { UnlinkMemberForm } from '@/components/forms/UnlinkMemberForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminMembers } from '@/data/admin/members';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'المستخدمون 15–18 | إدارة رائد' };

const STATUS_LABELS = {
  none: 'لم يُربط بعد',
  guardian: 'مرتبط بولي أمر',
  independent: 'مسار مستقل (18+)',
} as const;

export default async function AdminMembersPage() {
  await requirePermission('canManageUsers');
  const rows = await getAdminMembers();
  if (!rows) return <LoadError what="المستخدمين" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">المستخدمون (15–18 سنة)</h1>
        <p className="mt-1 text-sm leading-7 text-raed-green/70">
          حسابات سجّلها أصحابها بأنفسهم. لا اشتراك قبل ربط ولي أمر بكود، إلا من بلغ 18 واختار المسار
          المستقل. فك الربط يؤرشف ملف الطفل القديم ويعيد المستخدم لمرحلة الكود، ولا يتم مع اشتراك
          جارٍ ولا لمسار مستقل. كل فك ربط يُسجَّل بسببه.
        </p>
      </div>
      {rows.length === 0 ? (
        <EmptyState align="start">لا حسابات «مستخدم» بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {rows.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-raed-green/10 bg-white p-4"
            >
              <div>
                <p className="font-bold">
                  {m.fullName}
                  {m.age !== null ? ` · ${m.age} سنة` : ''}
                  {m.suspended ? ' · موقوف' : ''}
                </p>
                <p className="text-xs text-raed-green/70">
                  {STATUS_LABELS[m.status]}
                  {m.guardianName ? ` · ${m.guardianName}` : ''} · سجّل{' '}
                  {formatCairoDateTime(m.createdAt)}
                </p>
              </div>
              {m.status === 'guardian' ? (
                <UnlinkMemberForm action={unlinkMemberAction} memberId={m.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import type { Metadata } from 'next';

import { updatePaymentSettingsAction } from '@/actions/admin-payments';
import { PaymentSettingsForm } from '@/components/admin/PaymentSettingsForm';
import { LoadError } from '@/components/ui/PageStates';
import { getPaymentSettings } from '@/data/admin-enrollments';
import { requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'الإعدادات | إدارة رائد' };

export default async function SettingsPage() {
  await requirePermission('canManageSettings');
  const values = await getPaymentSettings();

  if (!values) {
    return <LoadError what="الإعدادات" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الإعدادات</h1>
        <h2 className="mt-4 text-lg font-bold">بيانات التحويل</h2>
        <p className="mt-1 text-sm text-raed-green/70">
          تظهر لأولياء الأمور في صفحة الدفع. اتركها فارغة لإخفاء الوسيلة.
        </p>
      </div>
      <PaymentSettingsForm action={updatePaymentSettingsAction} initial={values} />
    </div>
  );
}

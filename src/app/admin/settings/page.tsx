import type { Metadata } from 'next';

import { updateFeatureFlagsAction } from '@/actions/admin/features';
import { updatePaymentSettingsAction } from '@/actions/admin/payments';
import { updatePlatformSettingsAction } from '@/actions/admin/platform-settings';
import { FeatureFlagsForm } from '@/components/admin/FeatureFlagsForm';
import { PaymentSettingsForm } from '@/components/admin/PaymentSettingsForm';
import { PlatformSettingsForm } from '@/components/admin/PlatformSettingsForm';
import { LoadError } from '@/components/ui/PageStates';
import { getPaymentSettings } from '@/data/admin/enrollments';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { getPlatformSettings } from '@/data/site/platform-settings';
import { requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'الإعدادات | إدارة رائد' };

export default async function SettingsPage() {
  await requirePermission('canManageSettings');
  const [values, platform, features] = await Promise.all([
    getPaymentSettings(),
    getPlatformSettings(),
    getFeatureFlags(),
  ]);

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

      <div className="border-t border-raed-green/10 pt-6">
        <h2 className="text-lg font-bold">مفاتيح الإطلاق</h2>
        <p className="mt-1 text-sm text-raed-green/70">
          اختر ما يُفتح للجمهور الآن وما يؤجَّل. التغيير فوري، ويمكن عكسه في أي وقت.
        </p>
        <div className="mt-5">
          <FeatureFlagsForm action={updateFeatureFlagsAction} initial={features} />
        </div>
      </div>

      <div className="border-t border-raed-green/10 pt-6">
        <h2 className="text-lg font-bold">التواصل والسياسات</h2>
        <p className="mt-1 text-sm text-raed-green/70">
          رقم واتساب المنصة وقيم سياسات الاسترداد والاحتفاظ والغياب. تُبنى عليها الصفحات القانونية.
        </p>
        <div className="mt-5">
          <PlatformSettingsForm action={updatePlatformSettingsAction} initial={platform} />
        </div>
      </div>
    </div>
  );
}

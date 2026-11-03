import type { OneTimeCredentials } from '@/lib/result';

/** بيانات دخول تُعرض مرة واحدة بعد الإنشاء/إعادة التعيين. */
export function CredentialsBox({ credentials }: { credentials: OneTimeCredentials }) {
  return (
    <div
      role="status"
      className="space-y-1 rounded-xl border border-raed-orange/40 bg-white p-4 text-sm"
    >
      <p className="font-bold">احفظ هذه البيانات الآن: لن تظهر مرة أخرى</p>
      <p>
        الدخول:{' '}
        <span className="font-bold" dir="ltr">
          {credentials.identifier}
        </span>
      </p>
      <p>
        السر:{' '}
        <span className="font-bold tabular-nums" dir="ltr">
          {credentials.password}
        </span>
      </p>
    </div>
  );
}

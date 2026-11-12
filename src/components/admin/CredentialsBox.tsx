import { buildWhatsAppLink, credentialsMessage } from '@/lib/integrations/whatsapp';
import type { OneTimeCredentials } from '@/lib/result';

/** رابط واتساب برسالة بيانات الدخول (يفتح محادثة صاحب الحساب إن عُرف رقمه، وإلا يترك الاختيار للإدارة). */
export function credentialsWhatsAppLink(c: OneTimeCredentials): string {
  return buildWhatsAppLink(
    c.recipient?.phone,
    credentialsMessage({
      name: c.recipient?.name,
      identifier: c.identifier,
      password: c.password,
      loginUrl: c.loginUrl,
      note: c.recipient?.note,
    }),
  );
}

/** زر واتساب: ترسل الإدارة الرسالة بنفسها من هاتفها (لا إرسال تلقائي). */
function WhatsAppSendButton({ credentials }: { credentials: OneTimeCredentials }) {
  const known = Boolean(credentials.recipient?.phone);
  return (
    <a
      href={credentialsWhatsAppLink(credentials)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1f9d55] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#188a49]"
    >
      {known
        ? `إرسال إلى ${credentials.recipient?.name ?? 'صاحب الحساب'} عبر واتساب`
        : 'فتح واتساب واختيار جهة الاتصال'}
    </a>
  );
}

/** بيانات دخول تُعرض مرة واحدة بعد الإنشاء/إعادة التعيين، مع إرسالها عبر واتساب. */
export function CredentialsBox({
  credentials,
  compact = false,
}: {
  credentials: OneTimeCredentials;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-raed-orange/40 bg-white ${
        compact ? 'mt-1 space-y-1 p-2 text-xs' : 'space-y-2 p-4 text-sm'
      }`}
    >
      <p className="font-bold">احفظ هذه البيانات الآن: لن تظهر مرة أخرى</p>
      <p>
        الدخول:{' '}
        <span className="break-all font-bold" dir="ltr">
          {credentials.identifier}
        </span>
      </p>
      <p>
        السر:{' '}
        <span className="font-bold tabular-nums" dir="ltr">
          {credentials.password}
        </span>
      </p>
      <div className="pt-1">
        <WhatsAppSendButton credentials={credentials} />
      </div>
      {compact ? null : (
        <p className="text-xs text-raed-green/70">
          يفتح الزر واتساب برسالة جاهزة وتضغط «إرسال» بنفسك. السر مؤقت ويُنصح صاحبه بتغييره بعد أول
          دخول.
        </p>
      )}
    </div>
  );
}

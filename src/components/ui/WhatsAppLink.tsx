import { buildWhatsAppLink } from '@/lib/integrations/whatsapp';

/** رقم هاتف يفتح محادثة واتساب برسالة جاهزة (يُعرض بصيغة +الرقم من اليسار). */
export function WhatsAppLink({
  phone,
  message,
  className = '',
}: {
  phone: string;
  message: string;
  className?: string;
}) {
  return (
    <a
      href={buildWhatsAppLink(phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      dir="ltr"
      className={`font-bold text-raed-orange-deep hover:underline ${className}`.trim()}
    >
      +{phone}
    </a>
  );
}

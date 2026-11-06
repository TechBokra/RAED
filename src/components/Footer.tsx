import { Compass, Mail, MessageCircle, Shield } from 'lucide-react';
import Link from 'next/link';

import { LEGAL_DOCS, LEGAL_ORDER } from '@/lib/legal';
import { formatInternational } from '@/lib/settings/platform';
import { buildWhatsAppLink } from '@/lib/whatsapp';

interface FooterProps {
  supportEmail: string | null;
  /** رقم واتساب المنصة (أرقام فقط) إن ضُبط من الإعدادات. */
  whatsapp?: string | null;
  /** روابط صفحات أوقفتها الإدارة (تُخفى من التذييل). */
  hiddenHrefs?: readonly string[];
}

export function Footer({ supportEmail, whatsapp = null, hiddenHrefs = [] }: FooterProps) {
  return (
    <footer id="footer" className="bg-raed-green text-white pt-14 pb-12 border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-12 border-b border-white/10">
          {/* Brand Col */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-raed-orange">
                <Compass className="h-5 w-5" />
              </div>
              <span className="text-2xl font-bold tracking-tight">رائد</span>
            </Link>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-sm">
              منهجية رائد للتدريب والتنمية — منظومة تربوية متكاملة لبناء شخصية متوازنة وقوية وملهمة
              للأطفال والمراهقين في العالم العربي.
            </p>
            <div className="flex items-center gap-2 text-xs text-raed-orange-deep font-medium pt-1">
              <Shield className="h-4 w-4" />
              <span>حماية خصوصية وبيانات الأطفال والمراهقين التزام مطلق</span>
            </div>
          </div>

          {/* Platform Pages */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-sm font-bold text-raed-orange-deep">روابط المنصة</h4>
            <ul className="space-y-2 text-xs text-white/75">
              <li>
                <Link href="/" className="inline-block py-2 hover:text-white transition-colors">
                  الصفحة الرئيسية
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  عن رائد
                </Link>
              </li>
              <li>
                <Link
                  href="/pillars"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  المحاور الخمسة للتنمية
                </Link>
              </li>
              <li>
                <Link
                  href="/how-it-works"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  كيف تعمل الجلسات
                </Link>
              </li>
              <li>
                <Link
                  href="/assessment"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  رحلة التقييم المبدئي
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  الباقات والأسعار
                </Link>
              </li>
              {hiddenHrefs.includes('/faq') ? null : (
                <li>
                  <Link
                    href="/faq"
                    className="inline-block py-2 hover:text-white transition-colors"
                  >
                    الأسئلة الشائعة
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href="/trainers"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  مدربو رائد
                </Link>
              </li>
              <li>
                <Link
                  href="/become-a-trainer"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  انضم كمدرب
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Support */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-sm font-bold text-raed-orange-deep">التواصل والدعم</h4>
            <p className="text-xs text-white/75 leading-relaxed">
              يسعدنا الإجابة عن استفسارات أولياء الأمور والمدربين، وبحث الشراكات المؤسسية مع المدارس
              والمراكز التربوية.
            </p>

            {whatsapp || supportEmail ? (
              <div className="flex flex-col items-start gap-2 pt-2">
                {whatsapp ? (
                  <a
                    href={buildWhatsAppLink(whatsapp, 'السلام عليكم، لدي استفسار بخصوص منصة رائد')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-all border border-white/15"
                  >
                    <MessageCircle className="h-4 w-4 text-raed-orange" />
                    <span>
                      واتساب: <span dir="ltr">{formatInternational(whatsapp)}</span>
                    </span>
                  </a>
                ) : null}
                {supportEmail ? (
                  <a
                    href={`mailto:${supportEmail}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-all border border-white/15"
                  >
                    <Mail className="h-4 w-4 text-raed-orange" />
                    <span>تواصل عبر البريد: {supportEmail}</span>
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="pt-2">
                <span className="inline-block rounded-xl bg-white/10 px-3.5 py-2 text-xs text-white/80 border border-white/10">
                  الموقع قيد التجهيز وسيُعلن عن قنوات التواصل فور الإطلاق الرسمي.
                </span>
              </div>
            )}

            <div className="text-[11px] text-white/60 pt-2">
              توقيت المنصة المعتمد: توقيت القاهرة الرسمي
            </div>
          </div>
        </div>

        {/* Legal */}
        <nav
          aria-label="السياسات"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-6 text-xs text-white/75"
        >
          {LEGAL_ORDER.map((slug) => (
            <Link
              key={slug}
              href={`/${slug}`}
              className="inline-block py-2 transition-colors hover:text-white"
            >
              {LEGAL_DOCS[slug].title}
            </Link>
          ))}
        </nav>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/60">
          <div>
            © {new Date().getFullYear()} منصة رائد، إحدى منصات{' '}
            <a
              href="https://www.tech-bokra.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white/80 underline underline-offset-2 hover:text-white"
            >
              تيك بكرة للحلول البرمجية المتكاملة
            </a>
            . جميع الحقوق محفوظة وفق منهجية رائد للتدريب والتنمية.
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>تدريب مهاري وتربوي متوازن</span>
            <span>•</span>
            <span>لا استبدال للعلاج الطبي</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

import { Compass, Mail, MessageCircle, Shield } from 'lucide-react';
import Link from 'next/link';

import { buildWhatsAppLink } from '@/lib/integrations/whatsapp';
import { LEGAL_DOCS, LEGAL_ORDER } from '@/lib/legal';
import { formatInternational } from '@/lib/settings/platform';
import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

interface FooterProps {
  supportEmail: string | null;
  /** رقم واتساب المنصة (أرقام فقط) إن ضُبط من الإعدادات. */
  whatsapp?: string | null;
  /** روابط صفحات أوقفتها الإدارة (تُخفى من التذييل). */
  hiddenHrefs?: readonly string[];
}

export function Footer({
  t = DEFAULT_TEXTS,
  supportEmail,
  whatsapp = null,
  hiddenHrefs = [],
}: FooterProps & { t?: Texts }) {
  return (
    <footer id="footer" className="bg-raed-green text-white pt-14 pb-12 border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-12 border-b border-white/10">
          {/* Brand Col */}
          <div className="md:col-span-5 space-y-4">
            <Link prefetch={false} href="/" className="inline-flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-raed-orange">
                <Compass className="h-5 w-5" />
              </div>
              <span className="text-2xl font-bold tracking-tight">{t('footer.top.label1')}</span>
            </Link>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-sm">
              {t('footer.top.text1')}
            </p>
            <div className="flex items-center gap-2 text-xs text-raed-orange font-medium pt-1">
              <Shield className="h-4 w-4" />
              <span>{t('footer.top.label2')}</span>
            </div>
          </div>

          {/* Platform Pages */}
          <div className="md:col-span-3 space-y-3">
            <h2 className="text-sm font-bold text-raed-orange">{t('footer.top.title1')}</h2>
            <ul className="columns-2 gap-6 text-xs text-white/75 md:columns-1 [&>li]:break-inside-avoid">
              <li>
                <Link
                  prefetch={false}
                  href="/"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link1')}
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/about"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link2')}
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/pillars"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link3')}
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/how-it-works"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link4')}
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/assessment"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link5')}
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/pricing"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link6')}
                </Link>
              </li>
              {hiddenHrefs.includes('/faq') ? null : (
                <li>
                  <Link
                    prefetch={false}
                    href="/faq"
                    className="inline-block py-2 hover:text-white transition-colors"
                  >
                    {t('footer.top.link7')}
                  </Link>
                </li>
              )}
              <li>
                <Link
                  prefetch={false}
                  href="/trainers"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link8')}
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/become-a-trainer"
                  className="inline-block py-2 hover:text-white transition-colors"
                >
                  {t('footer.top.link9')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Support */}
          <div className="md:col-span-4 space-y-3">
            <h2 className="text-sm font-bold text-raed-orange">{t('footer.top.title2')}</h2>
            <p className="text-xs text-white/75 leading-relaxed">{t('footer.top.text2')}</p>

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
                      {t('footer.top.label3')}{' '}
                      <span dir="ltr">{formatInternational(whatsapp)}</span>
                    </span>
                  </a>
                ) : null}
                {supportEmail ? (
                  <a
                    href={`mailto:${supportEmail}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-all border border-white/15"
                  >
                    <Mail className="h-4 w-4 text-raed-orange" />
                    <span>
                      {t('footer.top.label4')} {supportEmail}
                    </span>
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="pt-2">
                <span className="inline-block rounded-xl bg-white/10 px-3.5 py-2 text-xs text-white/80 border border-white/10">
                  {t('footer.top.label5')}
                </span>
              </div>
            )}

            <div className="text-[11px] text-white/60 pt-2">{t('footer.top.text3')}</div>
          </div>
        </div>

        {/* Legal */}
        <nav
          aria-label={t('footer.top.a11y1')}
          className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-6 text-xs text-white/75"
        >
          {LEGAL_ORDER.map((slug) => (
            <Link
              prefetch={false}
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
            © {new Date().getFullYear()} {t('footer.top.text4')}{' '}
            <a
              href="https://www.tech-bokra.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block py-1.5 font-semibold text-white/80 underline underline-offset-2 hover:text-white"
            >
              {t('footer.top.link10')}
            </a>
            {t('footer.top.text5')}
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>{t('footer.top.label6')}</span>
            <span>•</span>
            <span>{t('footer.top.label7')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

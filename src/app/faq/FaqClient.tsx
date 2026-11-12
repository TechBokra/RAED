'use client';

import { ChevronDown, ChevronUp, Mail, MessageCircle } from 'lucide-react';
import { useState } from 'react';

import type { FaqEntry } from '@/data/site/faq';
import { buildWhatsAppLink } from '@/lib/integrations/whatsapp';
import { FAQ_CATEGORIES } from '@/lib/site/faq-categories';

const CATEGORIES = [{ id: 'all', label: 'جميع الأسئلة' }, ...FAQ_CATEGORIES];

/** قائمة الأسئلة الشائعة بتصنيفات وأكورديون. المحتوى من لوحة التحكم (المنشور فقط). */
export function FaqClient({
  items,
  supportEmail,
  whatsapp,
}: {
  items: readonly FaqEntry[];
  supportEmail: string | null;
  whatsapp: string | null;
}) {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const toggleItem = (id: string) => setOpenItems((prev) => ({ ...prev, [id]: !prev[id] }));
  const filtered =
    activeCategory === 'all' ? items : items.filter((item) => item.category === activeCategory);
  const present = new Set(items.map((i) => i.category));

  return (
    <>
      <section className="pt-10">
        <div className="mx-auto flex max-w-4xl flex-wrap justify-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
          {CATEGORIES.filter(
            (c) => c.id === 'all' || present.has(c.id as FaqEntry['category']),
          ).map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                aria-pressed={isActive}
                className={`cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
                  isActive
                    ? 'bg-raed-green text-white shadow-xs'
                    : 'border border-raed-green/10 bg-white text-raed-green hover:bg-raed-green/5'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-4xl space-y-4 px-4 sm:px-6 lg:px-8">
          {filtered.map((faq) => {
            const isOpen = openItems[faq.id] ?? false;
            return (
              <div
                key={faq.id}
                className="overflow-hidden rounded-2xl border border-raed-green/15 bg-white shadow-xs transition-all"
              >
                <button
                  type="button"
                  onClick={() => toggleItem(faq.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 p-5 text-right text-base font-bold text-raed-green transition-colors hover:bg-raed-cream/50 sm:p-6 sm:text-lg"
                  aria-expanded={isOpen}
                >
                  <span className="leading-relaxed">{faq.question}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raed-green/5">
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 text-raed-orange" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-raed-green" />
                    )}
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-raed-green/10 bg-raed-cream/30 px-5 pt-4 pb-6 text-xs leading-relaxed text-raed-green/85 sm:px-6 sm:text-sm">
                    <p>{faq.answer}</p>
                    {faq.points.length > 0 && (
                      <ul className="mt-3 space-y-2 pr-2">
                        {faq.points.map((pt) => (
                          <li key={pt} className="flex items-start gap-2.5 text-raed-green/90">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-raed-orange" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Support Callout */}
      <section className="pb-16 sm:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="rounded-3xl border border-raed-green/15 bg-white p-8 sm:p-12 shadow-xs">
            <h3 className="text-xl sm:text-2xl font-bold text-raed-green">لم تجد إجابة لسؤالك؟</h3>
            <p className="mt-2 text-xs sm:text-sm text-raed-green/75 max-w-xl mx-auto leading-relaxed">
              يسعدنا دائماً استقبال استفساراتك وسؤالك المباشر، وسنرد عليك بكل عناية.
            </p>

            {whatsapp || supportEmail ? (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {whatsapp ? (
                  <a
                    href={buildWhatsAppLink(whatsapp, 'السلام عليكم، لدي استفسار بخصوص منصة رائد')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-raed-green px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-raed-green-light transition-all"
                  >
                    <MessageCircle className="h-4 w-4 text-raed-orange" aria-hidden="true" />
                    <span>تواصل معنا عبر واتساب</span>
                  </a>
                ) : null}
                {supportEmail ? (
                  <a
                    href={`mailto:${supportEmail}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-raed-green/30 px-5 py-3 text-xs sm:text-sm font-bold text-raed-green hover:bg-raed-sand/50 transition-all"
                  >
                    <Mail className="h-4 w-4 text-raed-orange" aria-hidden="true" />
                    <span>أو عبر البريد: {supportEmail}</span>
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="mt-6 text-xs text-raed-green/70">
                الموقع قيد التجهيز وسيُعلن عن قنوات الدعم فور الإطلاق الرسمي.
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

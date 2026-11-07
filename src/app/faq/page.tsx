import { HelpCircle } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';
import { LoadError } from '@/components/ui/PageStates';
import { getPublishedFaq } from '@/data/faq';
import { getPublicWhatsapp } from '@/data/site-contact';
import { getSiteSections } from '@/data/site-sections';
import { getSupportEmail } from '@/lib/support';

import { FaqClient } from './FaqClient';

export const metadata: Metadata = {
  title: 'الأسئلة الشائعة | رائد',
  description:
    'إجابات عن الفئات العمرية، مدة الجلسة، إعادة الجدولة، خصوصية الطفل، وطرق الاشتراك في رائد.',
};

export const revalidate = 300;

export default async function FaqPage() {
  if (!(await getSiteSections())['page.faq']) notFound();
  const [items, whatsapp] = await Promise.all([getPublishedFaq(), getPublicWhatsapp()]);

  return (
    <MarketingShell>
      <PageHero
        eyebrow="إجابات واضحة وشفافة"
        title="الأسئلة الشائعة"
        lead="جمعنا لكم إجابات وافية عن آلية عمل الجلسات، الفئات العمرية، سياسات التأجيل والدفع، والالتزام بأمان وخصوصية الطفل."
        slot="heroFaq"
        icon={<HelpCircle aria-hidden="true" />}
      />
      {items === null ? (
        <div className="mx-auto max-w-4xl px-4 py-10">
          <LoadError what="الأسئلة الشائعة" />
        </div>
      ) : (
        <FaqClient items={items} supportEmail={getSupportEmail()} whatsapp={whatsapp} />
      )}
    </MarketingShell>
  );
}

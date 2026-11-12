/**
 * «نشرة الأسبوع» لولي الأمر: ما يهمه الآن في مكان واحد، من بيانات حقيقية فقط.
 * كل سطر يأتي من حقل موجود؛ ما لا بيانات له لا يظهر (لا جملة تشجيع مختلقة، ولا «٠» مضلِّل).
 */

export type DigestKey = 'pay' | 'next' | 'learned' | 'home';

export interface DigestItem {
  key: DigestKey;
  label: string;
  text: string;
  /** رابط الإجراء إن وُجد. */
  href?: string;
}

export interface DigestEnrollment {
  id: string;
  childName: string;
  status:
    'pending_payment' | 'awaiting_verification' | 'active' | 'paused' | 'completed' | 'cancelled';
  nextSessionAt: string | null;
  nextSessionId: string | null;
}

export interface DigestReport {
  sessionDate: string;
  attended: boolean;
  skill: string;
  homeRecommendation: string;
}

export interface DigestInput {
  enrollments: readonly DigestEnrollment[];
  latestReport: DigestReport | null;
  /** تنسيق التاريخ والوقت بتوقيت القاهرة (يمرّره المستدعي فتبقى الدالة نقية). */
  formatWhen: (iso: string) => string;
}

export function buildDigest({ enrollments, latestReport, formatWhen }: DigestInput): DigestItem[] {
  const items: DigestItem[] = [];
  const open = enrollments.filter((e) => e.status !== 'cancelled' && e.status !== 'completed');

  for (const e of open) {
    if (e.status === 'pending_payment') {
      items.push({
        key: 'pay',
        label: 'الدفع',
        text: `أكمل دفع اشتراك ${e.childName} ليبدأ.`,
        href: `/account/enrollments/${e.id}`,
      });
    } else if (e.status === 'awaiting_verification') {
      items.push({
        key: 'pay',
        label: 'الدفع',
        text: `إيصال ${e.childName} قيد المراجعة. سنخبرك حين يُعتمد.`,
        href: `/account/enrollments/${e.id}`,
      });
    }
  }

  for (const e of open.filter((x) => x.status === 'active')) {
    items.push(
      e.nextSessionAt
        ? {
            key: 'next',
            label: 'الجلسة القادمة',
            text: `${e.childName}: ${formatWhen(e.nextSessionAt)}`,
            ...(e.nextSessionId ? { href: `/session/${e.nextSessionId}` } : {}),
          }
        : {
            key: 'next',
            label: 'الجلسة القادمة',
            text: `لا جلسة قادمة محجوزة لـ ${e.childName} بعد.`,
            href: '/account/sessions',
          },
    );
  }

  if (latestReport) {
    items.push(
      latestReport.attended
        ? {
            key: 'learned',
            label: 'آخر جلسة',
            text: latestReport.skill.trim() || 'أُنجزت الجلسة.',
            href: '/account/reports',
          }
        : {
            key: 'learned',
            label: 'آخر جلسة',
            text: 'لم تُحضَر الجلسة الأخيرة. التفاصيل في التقرير.',
            href: '/account/reports',
          },
    );
    const home = latestReport.homeRecommendation.trim();
    if (latestReport.attended && home !== '') {
      items.push({ key: 'home', label: 'شيء تفعله في البيت', text: home });
    }
  }
  return items;
}

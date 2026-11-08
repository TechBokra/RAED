/**
 * جاهزية إطلاق رحلة الأسبوع للأسر: يجمع «موانع الإطلاق» المسجّلة في docs/legal-review.md في قائمة تُعرض في اللوحة.
 * تنبيهي فقط: لا يمنع الفتح (قرار المالك: مبني ≠ مفتوح، والتجربة قبل الإطلاق مسموحة).
 */
export type ReadinessLevel = 'ok' | 'warn' | 'info';

export type ReadinessItem = {
  id: 'policies' | 'sensitive' | 'manual_1618' | 'phrases';
  level: ReadinessLevel;
  title: string;
  detail: string;
  href?: string;
};

export type ReadinessInput = {
  /** هل اعتُمدت نصوص السياسات من الجهة القانونية؟ */
  policiesApproved: boolean;
  /** عدد التحديات المنشورة في المحورين الديني والصحي */
  sensitivePublished: number;
  /** السياقات التي لها عبارة مرشد مفعّلة */
  activePhraseContexts: readonly string[];
  /** كل السياقات المطلوبة */
  requiredPhraseContexts: readonly string[];
};

export type Readiness = {
  items: ReadinessItem[];
  /** عدد البنود التي تحتاج إجراءً قبل الفتح للأسر */
  blockers: number;
};

export function buildReadiness(input: ReadinessInput): Readiness {
  const missing = input.requiredPhraseContexts.filter(
    (c) => !input.activePhraseContexts.includes(c),
  );
  const items: ReadinessItem[] = [
    input.policiesApproved
      ? {
          id: 'policies',
          level: 'ok',
          title: 'السياسات',
          detail: 'اعتُمدت نصوص الخصوصية والشروط وحماية الطفل.',
        }
      : {
          id: 'policies',
          level: 'warn',
          title: 'السياسات',
          detail:
            'نصوص الخصوصية والشروط وحماية الطفل ما زالت قيد المراجعة القانونية. يقرؤها المحامي قبل الفتح، ثم تُغيَّر حالتها إلى «معتمد» في الكود.',
        },
    input.sensitivePublished === 0
      ? {
          id: 'sensitive',
          level: 'ok',
          title: 'التحديات الدينية والصحية',
          detail: 'لا تحديات منشورة في هذين المحورين.',
        }
      : {
          id: 'sensitive',
          level: 'warn',
          title: 'التحديات الدينية والصحية',
          detail: `${input.sensitivePublished} تحدٍّ منشور في المحورين الديني والصحي بلا مراجعة مختص. أعدها إلى مسودة من صفحة التحديات قبل فتح المسار للأسر.`,
          href: '/admin/challenges',
        },
    {
      id: 'manual_1618',
      level: 'info',
      title: 'مواد 16–18 الحساسة',
      detail:
        'راجع يدويًا تحديات الصحة الإنجابية والمخدرات لفئة 16–18 وأعدها إلى مسودة مع المحورين أعلاه (لا يمكن كشفها آليًا).',
      href: '/admin/challenges',
    },
    missing.length === 0
      ? {
          id: 'phrases',
          level: 'ok',
          title: 'عبارات المرشد',
          detail: 'لكل سياق عبارة مفعّلة واحدة على الأقل.',
        }
      : {
          id: 'phrases',
          level: 'warn',
          title: 'عبارات المرشد',
          detail: `سياقات بلا عبارة مفعّلة (${missing.length}): لن تظهر كلمة المرشد فيها. أضف عبارة من القسم أدناه.`,
        },
  ];
  return { items, blockers: items.filter((i) => i.level === 'warn').length };
}

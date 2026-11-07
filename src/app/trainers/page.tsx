import {
  BadgeCheck,
  ClipboardCheck,
  FileCheck,
  Mic,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';
import { getPublicTrainers } from '@/data/public-trainers';
import { transformedImageUrl } from '@/lib/cloudinary';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = {
  title: 'مدربو رائد: كيف نختارهم ونعتمدهم | رائد',
  description:
    'اعتماد المدرب في رائد داخلي ومكتوب في دليل: ست مراحل، ويُعتمد المدرب لمجال وفئة عمرية محددين. نعرض المعايير كما هي دون ادعاءات.',
};

export const revalidate = 300;

// المراحل كما في «دليل اعتماد المدربين V1.1»، وبالترتيب نفسه المطبَّق في لوحة الإدارة.
const STAGES: ReadonlyArray<{ title: string; text: string; icon: ReactNode }> = [
  {
    title: 'الاختبار التقديمي',
    text: 'معرفة تخصصية وفهم لخصائص النمو في الفئات العمرية الأربع، يُجرى قبل أن يطّلع المتقدم على منهجنا. حدّ النجاح 70٪.',
    icon: <ClipboardCheck aria-hidden="true" />,
  },
  {
    title: 'مراجعة المستندات',
    text: 'مؤهل جامعي في تخصص ذي صلة (تربية، علم نفس، اجتماع، شريعة، طب، علوم رياضة، إرشاد أسري وغيرها)، وشهادات الخبرة إن وُجدت.',
    icon: <FileCheck aria-hidden="true" />,
  },
  {
    title: 'المقابلة الشخصية',
    text: 'مقابلة بالفيديو مع لجنة من الإدارة والتدريب، يقدّم فيها المتقدم جلسات تجريبية لفئتين عمريتين على الأقل، ويُسأل عن دوافعه وتعامله مع المواقف الصعبة وأخلاقيات المهنة.',
    icon: <Mic aria-hidden="true" />,
  },
  {
    title: 'التدريب المشترك',
    text: 'تدريب على منهجية رائد: بناء الجلسة (40 دقيقة)، إدارة الجلسات عن بعد، التواصل مع كل فئة عمرية، والسرية والحدود المهنية.',
    icon: <Users aria-hidden="true" />,
  },
  {
    title: 'الاختبار النهائي',
    text: 'اختبار يتأكد من استيعاب ما تدرّب عليه. حدّ النجاح 70٪.',
    icon: <BadgeCheck aria-hidden="true" />,
  },
  {
    title: 'التدريب العملي والمراقبة',
    text: 'مراقبة جلسات حقيقية لمدربين ذوي خبرة، ثم جلسات فعلية تحت إشراف مباشر مع ملاحظات مفصلة بعد كل جلسة. لا يُعتمد المدرب قبل اجتيازها بتقييم مرضٍ جدًا.',
    icon: <Video aria-hidden="true" />,
  },
];

const AFTER = [
  'يُقيَّم أداء المدرب دوريًا: ملاحظات أولياء الأمور والمشاركين، ومراجعة الجلسات من مشرفين مؤهلين، والمتابعة الإدارية.',
  'يلتزم بمدونة سلوك وأخلاقيات المهنة: السرية، والاحترام، وعدم التمييز، والحدود المهنية.',
  'يحضر ورش تطوير مهني دورية تعلنها رائد.',
  'أي موقف طارئ أو سلوك غير مناسب أو شكوى يرفعه للإدارة؛ ولولي الأمر أيضًا تقديم بلاغ من داخل المنصة.',
];

export default async function TrainersPage() {
  const trainers = await getPublicTrainers();
  return (
    <MarketingShell>
      <PageHero
        slot="heroTrainers"
        icon={<ShieldCheck aria-hidden="true" />}
        eyebrow="المدربون"
        title="من هو مدرب رائد؟ وكيف نعتمده؟"
        lead="اعتماد المدرب في رائد داخلي: نختار المدربين ونقيّمهم ونعتمدهم بأنفسنا وفق دليل مكتوب، ولا نقدّمه كشهادة من جهة خارجية. نعرض هنا المعايير والخطوات كما هي."
      />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-5xl space-y-14 px-4 sm:px-6 lg:px-8">
          {trainers && trainers.length > 0 ? (
            <div>
              <h2 className="text-2xl font-extrabold">فريق المدربين</h2>
              <p className="mt-2 text-sm leading-relaxed text-raed-green/75">
                مدربون اجتازوا مراحل الاعتماد وفُعّلت حساباتهم، ولكل ملف مراجعة من الإدارة قبل نشره.
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {trainers.map((t) => (
                  <li
                    key={`${t.displayName}-${t.avatarUrl}`}
                    className="flex gap-4 rounded-2xl border border-raed-green/10 bg-white p-5"
                  >
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-raed-sand">
                      <Image
                        src={transformedImageUrl(t.avatarUrl, {
                          width: 240,
                          ratio: '1:1',
                          fit: 'fill',
                        })}
                        alt={`صورة المدرب ${t.displayName}`}
                        fill
                        unoptimized
                        sizes="5rem"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-2">
                      <h3 className="text-base font-extrabold">{t.displayName}</h3>
                      {t.yearsExperience !== null ? (
                        <p className="text-xs text-raed-green/75">
                          خبرة {new Intl.NumberFormat('ar-EG').format(t.yearsExperience)} سنة مع
                          الأطفال
                        </p>
                      ) : null}
                      <p className="whitespace-pre-line text-sm leading-relaxed text-raed-green/85">
                        {t.bio}
                      </p>
                      <ul className="flex flex-wrap gap-1.5" aria-label="التخصصات">
                        {t.specialties.map((s) => (
                          <li
                            key={s}
                            className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-semibold"
                          >
                            {s}
                          </li>
                        ))}
                      </ul>
                      {t.domains.length > 0 ? (
                        <p className="text-xs text-raed-green/75">
                          معتمد في: {t.domains.map((d) => DOMAIN_LABELS[d] ?? d).join('، ')}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <h2 className="text-2xl font-extrabold">ست مراحل قبل أن يقابل المدرب طفلًا</h2>
            <p className="mt-2 text-sm leading-relaxed text-raed-green/75">
              تُسجَّل نتيجة كل مرحلة في النظام، ولا يُعتمد مدرب قبل اكتمالها.
            </p>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STAGES.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-raed-green/10 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-raed-green text-white [&>svg]:h-5 [&>svg]:w-5">
                      {s.icon}
                    </span>
                    <span className="text-xl font-black text-raed-orange-deep">
                      {new Intl.NumberFormat('ar-EG').format(i + 1)}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-raed-green/80">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-raed-green/10 bg-white p-6">
            <h2 className="text-xl font-extrabold">اعتماد لمجال وفئة عمرية محددين</h2>
            <p className="mt-2 text-sm leading-relaxed text-raed-green/80">
              لا يُعتمد المدرب «للعمل عمومًا». يُحدَّد نطاق اعتماده بالمجالات (نفسي، اجتماعي، ديني،
              صحي، شخصي) والفئات العمرية (٦–٩، ١٠–١٢، ١٣–١٥، ١٦–١٨) التي أظهر فيها كفاءة في الاختبار
              والتدريب العملي. مثال: مدرب معتمد في المجال النفسي لفئتي ٦–٩ و١٠–١٢، وفي المجال
              الاجتماعي لفئة ١٣–١٥.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-extrabold">بعد الاعتماد</h2>
            <p className="mt-2 text-sm text-raed-green/75">هذا ما ينص عليه دليل الاعتماد لدينا:</p>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed">
              {AFTER.map((t) => (
                <li key={t} className="flex gap-2">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-raed-green"
                    aria-hidden="true"
                  />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-raed-sand p-6 text-sm leading-relaxed">
            <h2 className="text-base font-extrabold">ما لا نعرضه هنا</h2>
            <p className="mt-2 text-raed-green/85">
              لا نذكر في هذه الصفحة شهادات أو أعدادًا لا نستطيع إثباتها. لا يظهر مدرب هنا إلا بعد
              تفعيله ومراجعة ملفه من الإدارة، ولا ننشر أرقام تواصل ولا حسابات شخصية.
            </p>
            <p className="mt-3">
              لمعرفة كيف نحمي الطفل داخل الجلسات اقرأ{' '}
              <Link href="/child-protection" className="font-bold text-raed-orange-deep underline">
                سياسة حماية الطفل
              </Link>
              . وإن كنت مدربًا مؤهلًا فـ{' '}
              <Link href="/become-a-trainer" className="font-bold text-raed-orange-deep underline">
                انضم إلى فريق المدربين
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}

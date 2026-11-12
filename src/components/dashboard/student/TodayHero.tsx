import { Card } from '@/components/ui/Card';
import { Mascot } from '@/components/ui/Mascot';
import type { StudentTone } from '@/lib/student-tone';

export interface TodayHeroProps {
  /** الاسم الأول فقط. */
  firstName: string;
  tone: StudentTone;
  /** سطر قصير تحت التحية (يقرره المستدعي من البيانات الفعلية، لا نص ثابت يدّعي إنجازًا). */
  subtitle: string;
  /** احتفال الشخصية يتبع حالة حقيقية (تحقق الهدف الأسبوعي) لا زينة دائمة. */
  celebrating?: boolean;
}

/** رأس شاشة «اليوم»: تحية ومرافقة الشخصية. للفئة 6–9 شخصية كبيرة، ولمن بعدها صغيرة هادئة. */
export function TodayHero({ firstName, tone, subtitle, celebrating = false }: TodayHeroProps) {
  return (
    <Card tone="warm" labelledBy="today-hero-heading">
      <div className="flex items-center gap-4 md:gap-6">
        <Mascot pose={celebrating ? 'celebrate' : 'welcome'} size={tone === 'kid' ? 'md' : 'sm'} />
        <div className="min-w-0">
          <h1 id="today-hero-heading" className="text-2xl font-black text-raed-green md:text-3xl">
            أهلًا يا {firstName}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-raed-green/85 md:text-base">{subtitle}</p>
        </div>
      </div>
    </Card>
  );
}

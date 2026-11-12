import { LinkButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export interface TodaySessionCardProps {
  id: string;
  childFirstName: string;
  childAge: number | null;
  position: number;
  title: string;
  goal: string;
  activity: string;
  /** وقت الجلسة منسّقًا (يمرّره المستدعي). */
  when: string;
}

/**
 * بطاقة تحضير جلسة اليوم: الطفل، هدف الجلسة، النشاط الأساسي، وزرّان: حضّر / ادخل.
 * الهدف والنشاط من المنهج المعتمد فقط؛ ما لم يُحدَّد لا يُعرض (لا نص مختلق).
 */
export function TodaySessionCard(p: TodaySessionCardProps) {
  const headingId = `today-${p.id}`;
  return (
    <Card as="article" labelledBy={headingId} className="space-y-4">
      <div>
        <h3 id={headingId} className="text-lg font-bold">
          {p.childFirstName}
          {p.childAge !== null ? ` (${p.childAge.toLocaleString('ar-EG')} سنوات)` : ''} · الجلسة{' '}
          <span className="tabular-nums">{p.position.toLocaleString('ar-EG')}</span>
        </h3>
        <p className="text-sm text-raed-green/70">
          {p.title} · {p.when}
        </p>
      </div>
      {p.goal !== '' || p.activity !== '' ? (
        <dl className="space-y-2 text-sm leading-7">
          {p.goal !== '' ? (
            <div>
              <dt className="font-semibold text-raed-green/70">هدف الجلسة</dt>
              <dd>{p.goal}</dd>
            </div>
          ) : null}
          {p.activity !== '' ? (
            <div>
              <dt className="font-semibold text-raed-green/70">النشاط الأساسي</dt>
              <dd>{p.activity}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <LinkButton href={`/instructor/sessions/${p.id}`} variant="secondary">
          حضّر (استبيان الأهل والقياس)
        </LinkButton>
        <LinkButton href={`/session/${p.id}`}>صفحة الجلسة</LinkButton>
      </div>
    </Card>
  );
}

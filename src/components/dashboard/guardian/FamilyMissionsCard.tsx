import { CheckCircle2, Home } from 'lucide-react';

export interface FamilyMissionItem {
  childId: string;
  childName: string;
  /** نص مهمة الأسبوع لمن يحق لولي أمره رؤيته (6–12 سنة)، وإلا null فيظهر العدّ فقط. */
  missionText: string | null;
  missionDone: boolean;
  /** عدد الأنشطة المنجزة هذا الأسبوع */
  done: number;
}

export interface FamilyMissionsCardProps {
  items: FamilyMissionItem[];
  /** الهدف الأسبوعي (عدد الأنشطة) */
  goal: number;
}

/** مهام الأسبوع لأبناء الأسرة: نص المهمة لأولياء أمور 6–12، والعدّ فقط للمراهقين. عرض صرف. */
export function FamilyMissionsCard({ items, goal }: FamilyMissionsCardProps) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="family-missions-heading" className="space-y-3">
      <h2 id="family-missions-heading" className="text-lg font-bold">
        مهام الأسبوع في بيتكم
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((c) => (
          <li
            key={c.childId}
            className="rounded-2xl border border-raed-green/10 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Home className="h-5 w-5 text-raed-orange-deep" aria-hidden="true" />
              <h3 className="font-bold text-raed-green">{c.childName}</h3>
            </div>
            <p className="mt-2 text-sm text-raed-green/80">
              أنجز {c.done} من {goal} أنشطة هذا الأسبوع
            </p>
            {c.missionText ? (
              <div className="mt-3 rounded-xl border border-raed-green/10 bg-raed-cream/70 p-3">
                <p className="text-xs font-semibold text-raed-green/70">مهمة الأسبوع</p>
                <p className="mt-1 text-sm font-semibold leading-relaxed text-raed-green">
                  {c.missionText}
                </p>
                {c.missionDone ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-raed-green">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange-deep" aria-hidden="true" />
                    جرّبها هذا الأسبوع
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-raed-green/70">يمكنكم تشجيعه على تجربتها معًا</p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-raed-green/70">
                تفاصيل أنشطته خاصة به، وتصلكم هنا حصيلة الأسبوع فقط.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

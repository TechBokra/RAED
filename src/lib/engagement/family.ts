import type { AgeBand } from '@/lib/age';

/**
 * مهام الأسرة (قرار المالك 8 نوفمبر): ولي أمر 6–9 و10–12 يرى نص مهمة الأسبوع ليساعد ابنه،
 * أما 13–15 و16–18 فيرى العدّ فقط (كم نشاطًا أنجز) دون نص الأنشطة احترامًا لخصوصية المراهق.
 */
const TEXT_BANDS: ReadonlySet<AgeBand> = new Set<AgeBand>(['6-9', '10-12']);

export function parentSeesActivityText(band: AgeBand | null): boolean {
  return band !== null && TEXT_BANDS.has(band);
}

export type FamilyActivityRow = {
  childId: string;
  slot: string;
  status: string;
  body: string | null;
};

export type FamilyMissionView = {
  childId: string;
  childName: string;
  /** نص مهمة الأسبوع لمن يحق لولي أمره رؤيته، وإلا null. */
  missionText: string | null;
  missionDone: boolean;
  /** عدد الأنشطة المنجزة هذا الأسبوع. */
  done: number;
};

/**
 * يجمع عرض الأسرة لكل ابن من أنشطة الأسبوع. لا يمرّر نص أي نشاط غير المهمة، ولا أي نص لفئتي المراهقين.
 * الأبناء بلا فئة عمرية معروفة يُعاملون كالمراهقين (العدّ فقط) احتياطًا.
 */
export function buildFamilyMissionViews(
  children: ReadonlyArray<{ id: string; name: string; band: AgeBand | null }>,
  activities: readonly FamilyActivityRow[],
): FamilyMissionView[] {
  return children.map((c) => {
    const mine = activities.filter((a) => a.childId === c.id);
    const mission = mine.find((a) => a.slot === 'mission');
    const text = parentSeesActivityText(c.band) ? (mission?.body?.trim() ?? '') : '';
    return {
      childId: c.id,
      childName: c.name,
      missionText: text !== '' ? text : null,
      missionDone: mission?.status === 'done',
      done: mine.filter((a) => a.status === 'done').length,
    };
  });
}

/** بيانات عرض واحد للبطاقة العامة (بلا ملاحظة السعر ولا المصدر: للإدارة فقط). */
export type OfferingCardData = {
  id: string;
  kind: 'workshop' | 'consultation';
  title: string;
  domain: string | null;
  category: string | null;
  ageMin: number | null;
  ageMax: number | null;
  audience: string | null;
  goal: string | null;
  description: string | null;
  topics: string[];
  activities: string[];
  durationNote: string | null;
  notes: string | null;
};

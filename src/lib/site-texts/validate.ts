import type { TextSlot } from './slots';

/** رموز `{{…}}` غير المسموحة في هذا الموضع، أو null. الرموز تُملأ آليًا فلا تُخترع. */
export function checkTokens(slot: TextSlot, text: string): string | null {
  const found = [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1] ?? '');
  const unknown = found.filter((t) => !slot.tokens.includes(t));
  return unknown.length > 0
    ? `رمز غير معروف: ${[...new Set(unknown)].map((t) => `{{${t}}}`).join('، ')}`
    : null;
}

/** يوحّد نهايات الأسطر والفراغات: موضع السطر الواحد يُقصّ ويُدمج فراغه، والمتعدد يُقصّ كل سطر منه. */
export function normalizeText(slot: TextSlot, raw: string): string {
  const unified = raw.replace(/\r\n?/g, '\n');
  return slot.multiline
    ? unified
        .split('\n')
        .map((l) => l.trimEnd())
        .join('\n')
        .trim()
    : unified.replace(/\s+/g, ' ').trim();
}

/** سبب رفض النص لهذا الموضع (بعد `normalizeText`)، أو null إن كان مقبولًا. */
export function textProblem(slot: TextSlot, text: string): string | null {
  if (text === '') return 'اكتب نصًّا';
  if (text.length > slot.max) return `الحد الأقصى ${slot.max} حرفًا (الآن ${text.length})`;
  if (!slot.multiline && text.includes('\n')) return 'سطر واحد فقط في هذا الموضع';
  return checkTokens(slot, text);
}

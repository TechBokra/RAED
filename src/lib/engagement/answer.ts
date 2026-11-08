/**
 * إجابة التحدي من النموذج: اختيار واحد (choice) أو ترتيب (pos_<معرّف الخيار> = رقم الموضع).
 * التصحيح في القاعدة؛ هنا نتحقق من الشكل فقط (ترتيب كامل بلا تكرار) ونبني الحمولة.
 */
export type ParsedAnswer =
  { kind: 'choice'; choice: string } | { kind: 'sequence'; order: string[] };

const OPTION_ID = /^[A-Za-z0-9_-]{1,20}$/;
const MAX_STEPS = 8;
const POS_PREFIX = 'pos_';

export function parseAnswerForm(formData: FormData): ParsedAnswer | null {
  const positions: Array<{ id: string; pos: number }> = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith(POS_PREFIX)) continue;
    const id = key.slice(POS_PREFIX.length);
    if (!OPTION_ID.test(id) || typeof value !== 'string' || !/^\d{1,2}$/.test(value.trim())) {
      return null;
    }
    positions.push({ id, pos: Number(value.trim()) });
  }

  if (positions.length > 0) {
    const n = positions.length;
    if (n < 2 || n > MAX_STEPS) return null;
    const ids = new Set(positions.map((p) => p.id));
    const used = new Set(positions.map((p) => p.pos));
    // ترتيب كامل: المواضع بالضبط 1..n بلا تكرار، والمعرّفات بلا تكرار
    if (ids.size !== n || used.size !== n) return null;
    for (let i = 1; i <= n; i += 1) if (!used.has(i)) return null;
    return {
      kind: 'sequence',
      order: [...positions].sort((a, b) => a.pos - b.pos).map((p) => p.id),
    };
  }

  const choice = formData.get('choice');
  if (typeof choice !== 'string') return null;
  const trimmed = choice.trim();
  return trimmed.length >= 1 && trimmed.length <= 20 ? { kind: 'choice', choice: trimmed } : null;
}

/** قراءة حقول FormData بأمان النوع (القيمة قد تكون ملفًا أو غائبة). */

/** نص الحقل كما هو، أو '' إن غاب أو لم يكن نصًا. */
export function formString(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** نص الحقل، أو undefined إن غاب أو كان فارغًا/مسافات (للحقول الاختيارية). */
export function formOptional(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

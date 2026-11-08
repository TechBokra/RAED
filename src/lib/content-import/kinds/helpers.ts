import { type Cells, cleanText, type Parsed } from '../cells';
import type { Column, RowError } from '../spec';

/** يجمّع أخطاء الصف الواحد ويقرأ الحقول بحدودها. */
export class RowReader {
  readonly errors: RowError[] = [];

  constructor(private readonly cells: Cells) {}

  raw(col: Column): string {
    return this.cells[col.key] ?? '';
  }

  fail(col: Column, message: string): void {
    this.errors.push({ column: col.label, message });
  }

  /** نص بحدّي طول. الفارغ يُرفض إن كان مطلوبًا أو كان min > 0. */
  text(col: Column, min: number, max: number): string {
    const v = cleanText(this.raw(col));
    if (v === '') {
      if (col.required || min > 0) this.fail(col, 'مطلوب');
      return '';
    }
    if (v.length < min) this.fail(col, `قصير جدًا (${min} أحرف على الأقل)`);
    if (v.length > max) this.fail(col, `طويل جدًا (${max} حرفًا كحد أقصى)`);
    return v;
  }

  /** نص اختياري: الفارغ ⇒ null. */
  optionalText(col: Column, max: number): string | null {
    const v = this.text(col, 0, max);
    return v === '' ? null : v;
  }

  /** يطبّق محلّلًا من cells.ts؛ يسجّل الخطأ ويعيد null. */
  use<T>(col: Column, parsed: Parsed<T>): T | null {
    if (parsed.ok) return parsed.value;
    this.fail(col, parsed.message);
    return null;
  }

  requireValue<T>(col: Column, v: T | null): T | null {
    if (v === null) this.fail(col, 'مطلوب');
    return v;
  }

  done<V>(value: V): { ok: true; value: V } | { ok: false; errors: RowError[] } {
    return this.errors.length > 0 ? { ok: false, errors: this.errors } : { ok: true, value };
  }
}

export function cols<const T extends Record<string, Column>>(c: T): T {
  return c;
}

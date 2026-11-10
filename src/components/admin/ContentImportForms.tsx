'use client';

import { useActionState, useState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { ActionState, FormAction } from '@/lib/result';

/** رفع ملف المحتوى: يحلّله الخادم ويعرض معاينة، ولا يغيّر شيئًا قبل التأكيد. */
export function ContentImportUploadForm({
  action,
  kind,
  sheetName,
}: {
  action: FormAction;
  /** رمز النوع عند الرفع من صفحة نوع بعينه؛ بلا قيمة = رفع شامل لعدة أوراق. */
  kind?: string;
  sheetName?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);
  return (
    <form action={formAction} className="space-y-3">
      {kind ? <input type="hidden" name="kind" value={kind} /> : null}
      <label className="block text-sm font-semibold" htmlFor="content-file">
        ملف Excel (.xlsx) أو CSV
      </label>
      <input
        id="content-file"
        name="file"
        type="file"
        required
        accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        className={inputClass}
      />
      <p className="text-xs text-raed-green/70">
        {kind && sheetName
          ? `تُقرأ ورقة «${sheetName}» فقط، وتُتجاهل أي أوراق أخرى في الملف. `
          : ''}
        الحد الأقصى 4 ميجا و5000 صف. لن يتغير شيء قبل أن تراجع المعاينة وتؤكد.
      </p>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ التحليل…' : 'تحليل الملف وعرض المعاينة'}
      </button>
      <InlineMessage state={state} size="sm" />
    </form>
  );
}

/** تطبيق دفعة معاينة: يلزم تأكيد صريح، ويعطَّل إن لم يكن في الدفعة ما يُطبَّق. */
export function ContentImportApplyForm({
  action,
  importId,
  nothingToApply,
  revertCount,
}: {
  action: FormAction;
  importId: string;
  nothingToApply: boolean;
  revertCount: number;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="importId" value={importId} />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="confirm"
          value="1"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1"
        />
        <span>
          راجعتُ المعاينة وأوافق على التطبيق
          {revertCount > 0 ? ` (${revertCount} مادة مراجَعة ستعود مسودة لتراجعها من جديد)` : ''}.
        </span>
      </label>
      <button
        type="submit"
        disabled={pending || !confirmed || nothingToApply}
        className={primaryButton}
      >
        {pending ? 'جارٍ التطبيق…' : 'طبّق التغييرات'}
      </button>
      {nothingToApply ? (
        <p className="text-xs text-raed-green/70">لا شيء يُطبَّق في هذا الملف.</p>
      ) : null}
      <InlineMessage state={state} size="sm" />
    </form>
  );
}

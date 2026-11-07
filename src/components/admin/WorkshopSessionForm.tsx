'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Initial = {
  sessionId: string;
  startsLocal: string;
  durationMinutes: number;
  capacity: number;
  priceEgp: number;
  host: string;
  guest: string | null;
  guestBio: string | null;
};

type Props = {
  action: FormAction;
  /** إضافة: قائمة الورش للاختيار. تعديل: `initial` بدلها. */
  offerings?: { id: string; title: string }[];
  initial?: Initial;
  /** أسماء المدربين النشطين تُقترح في خانة القائم على الورشة (والكتابة الحرة مسموحة لضيف خارجي). */
  hostSuggestions: string[];
  /** معرّف فريد لربط الحقول (عدة نماذج في الصفحة). */
  uid: string;
};

/** إضافة موعد ورشة أو تعديله: الوقت بتوقيت القاهرة، السعة، السعر، القائم على الورشة، وضيف اختياري. */
export function WorkshopSessionForm({ action, offerings, initial, hostSuggestions, uid }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const listId = `hosts-${uid}`;

  return (
    <form action={formAction} className="space-y-3">
      {initial ? <input type="hidden" name="sessionId" value={initial.sessionId} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {offerings ? (
          <label className="text-xs font-semibold sm:col-span-2 lg:col-span-1">
            الورشة
            <select
              name="offeringId"
              required
              defaultValue=""
              className={`${compactInputClass} mt-1`}
            >
              <option value="" disabled>
                اختر الورشة
              </option>
              {offerings.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="text-xs font-semibold">
          الموعد (بتوقيت القاهرة)
          <input
            name="startsLocal"
            type="datetime-local"
            required
            defaultValue={initial?.startsLocal ?? ''}
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold">
          المدة (دقيقة)
          <input
            name="durationMinutes"
            type="number"
            inputMode="numeric"
            min={15}
            max={480}
            required
            defaultValue={initial?.durationMinutes ?? 90}
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold">
          المقاعد المتاحة
          <input
            name="capacity"
            type="number"
            inputMode="numeric"
            min={1}
            max={500}
            required
            defaultValue={initial?.capacity ?? ''}
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold">
          سعر المقعد (جنيه) — صفر = مجاني
          <input
            name="priceEgp"
            type="number"
            inputMode="decimal"
            min={0}
            step="1"
            required
            defaultValue={initial?.priceEgp ?? 0}
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold">
          القائم على الورشة
          <input
            name="host"
            type="text"
            list={listId}
            required
            minLength={2}
            maxLength={120}
            defaultValue={initial?.host ?? ''}
            className={`${compactInputClass} mt-1`}
          />
          <datalist id={listId}>
            {hostSuggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="text-xs font-semibold">
          الضيف (إن وُجد)
          <input
            name="guest"
            type="text"
            maxLength={120}
            defaultValue={initial?.guest ?? ''}
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold sm:col-span-2 lg:col-span-3">
          نبذة عن الضيف (اختياري)
          <input
            name="guestBio"
            type="text"
            maxLength={500}
            defaultValue={initial?.guestBio ?? ''}
            className={`${compactInputClass} mt-1`}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={smallPrimaryButton}>
          {pending ? 'لحظة…' : initial ? 'حفظ التعديل' : 'إضافة الموعد'}
        </button>
        <InlineMessage state={state} size="sm" />
      </div>
    </form>
  );
}

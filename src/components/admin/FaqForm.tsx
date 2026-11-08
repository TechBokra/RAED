'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import { FAQ_CATEGORIES } from '@/lib/site/faq-categories';

export type FaqFormInitial = {
  id?: string;
  category: string;
  question: string;
  answer: string;
  points: string[];
  sortOrder: number;
};

export const EMPTY_FAQ: FaqFormInitial = {
  category: 'general',
  question: '',
  answer: '',
  points: [],
  sortOrder: 0,
};

/** نموذج سؤال شائع (إضافة أو تعديل). */
export function FaqForm({ action, initial }: { action: FormAction; initial: FaqFormInitial }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (f: string) => fieldErrorOf(state, f);
  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <Field id="category" label="التصنيف" error={err('category')}>
        <select
          {...fieldProps('category', err('category'))}
          defaultValue={initial.category}
          className={inputClass}
        >
          {FAQ_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="question" label="السؤال" error={err('question')}>
        <input
          {...fieldProps('question', err('question'))}
          defaultValue={initial.question}
          maxLength={300}
          className={inputClass}
        />
      </Field>
      <Field id="answer" label="الجواب" error={err('answer')}>
        <textarea
          {...fieldProps('answer', err('answer'))}
          defaultValue={initial.answer}
          rows={5}
          maxLength={3000}
          className={inputClass}
        />
      </Field>
      <Field
        id="points"
        label="نقاط تحت الجواب"
        optional
        hint="سطر لكل نقطة (عشر نقاط كحد أقصى)."
        error={err('points')}
      >
        <textarea
          {...fieldProps('points', err('points'))}
          defaultValue={initial.points.join('\n')}
          rows={4}
          className={inputClass}
        />
      </Field>
      <Field id="sortOrder" label="الترتيب" hint="الأصغر يظهر أولًا." error={err('sortOrder')}>
        <input
          {...fieldProps('sortOrder', err('sortOrder'))}
          type="number"
          min={0}
          max={9999}
          defaultValue={initial.sortOrder}
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : initial.id ? 'حفظ التعديل' : 'إضافة السؤال'}
      </button>
    </form>
  );
}

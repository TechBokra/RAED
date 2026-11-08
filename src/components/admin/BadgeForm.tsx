'use client';

import { useActionState, useState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { BADGE_DOMAINS, BADGE_RULE_TYPES, DOMAIN_RULE_TYPES } from '@/lib/badges/badges';
import { DOMAIN_LABELS } from '@/lib/labels';
import type { FormAction } from '@/lib/result';

export type BadgeFormInitial = {
  id?: string;
  name: string;
  description: string;
  ruleType: string;
  domain: string;
  season?: string;
  count: number;
};

export const EMPTY_BADGE: BadgeFormInitial = {
  name: '',
  description: '',
  ruleType: 'challenges_completed',
  domain: '',
  count: 5,
};

/** نموذج شارة (إضافة أو تعديل). حقل المحور يظهر لقاعدة المحور فقط. */
export function BadgeForm({
  action,
  initial,
  seasons = [],
}: {
  action: FormAction;
  initial: BadgeFormInitial;
  /** المواسم المتاحة لقاعدة «إتمام أنشطة خلال موسم» */
  seasons?: ReadonlyArray<{ id: string; name: string }>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [ruleType, setRuleType] = useState(initial.ruleType);
  const err = (f: string) => fieldErrorOf(state, f);
  return (
    <form action={formAction} className="max-w-xl space-y-4">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <Field id="name" label="اسم الشارة" error={err('name')}>
        <input
          {...fieldProps('name', err('name'))}
          defaultValue={initial.name}
          maxLength={80}
          className={inputClass}
        />
      </Field>
      <Field id="description" label="وصف قصير" optional error={err('description')}>
        <input
          {...fieldProps('description', err('description'))}
          defaultValue={initial.description}
          maxLength={300}
          className={inputClass}
        />
      </Field>
      <Field id="ruleType" label="تُمنح عند" error={err('ruleType')}>
        <select
          {...fieldProps('ruleType', err('ruleType'))}
          value={ruleType}
          onChange={(e) => setRuleType(e.target.value)}
          className={inputClass}
        >
          {BADGE_RULE_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      {(DOMAIN_RULE_TYPES as readonly string[]).includes(ruleType) ? (
        <Field id="domain" label="المحور" error={err('domain')}>
          <select
            {...fieldProps('domain', err('domain'))}
            defaultValue={initial.domain}
            className={inputClass}
          >
            <option value="">اختر المحور</option>
            {BADGE_DOMAINS.map((d) => (
              <option key={d} value={d}>
                {DOMAIN_LABELS[d]}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      {ruleType === 'season_activities' ? (
        <Field
          id="season"
          label="الموسم"
          hint="تُحتسب الأنشطة التي أُتمّت بين تاريخي بداية الموسم ونهايته"
          error={err('season')}
        >
          <select
            {...fieldProps('season', err('season'))}
            defaultValue={initial.season ?? ''}
            className={inputClass}
          >
            <option value="">اختر الموسم</option>
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field id="count" label="العدد المطلوب" error={err('count')}>
        <input
          {...fieldProps('count', err('count'))}
          type="number"
          min={1}
          max={9999}
          defaultValue={initial.count}
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : initial.id ? 'حفظ التعديل' : 'إضافة الشارة'}
      </button>
    </form>
  );
}

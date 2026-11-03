import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ok } from '@/lib/result';

import { JoinRequestForm } from './JoinRequestForm';

describe('JoinRequestForm', () => {
  const html = renderToStaticMarkup(<JoinRequestForm action={async () => ok({ message: 'x' })} />);

  it('يتضمن حقول النموذج المعتمد والإقرار ومصيدة الروبوتات', () => {
    for (const name of [
      'fullName',
      'phone',
      'email',
      'birthDate',
      'degree',
      'major',
      'university',
      'graduationYear',
      'hasExperience',
      'domains',
      'preferredAgeBands',
      'signatureName',
      'confirmed',
      'website',
    ]) {
      expect(html, name).toContain(`name="${name}"`);
    }
  });

  it('حقول الخبرة لا تظهر قبل اختيار «نعم»', () => {
    expect(html).not.toContain('name="experienceYears"');
  });

  it('روابط الخصوصية وحماية الطفل موجودة', () => {
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/child-protection"');
  });
});

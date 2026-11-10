import { describe, expect, it } from 'vitest';

import { authErrorMessage } from './errors';

describe('authErrorMessage', () => {
  it('لا يميّز بين بريد غير موجود وكلمة مرور خاطئة (لا تخمين حسابات)', () => {
    expect(authErrorMessage('invalid_credentials')).toBe(
      'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    );
  });

  it('حدّا المعدّل يعطيان الرسالة نفسها', () => {
    expect(authErrorMessage('over_email_send_rate_limit')).toBe(
      authErrorMessage('over_request_rate_limit'),
    );
  });

  it.each(['email_not_confirmed', 'weak_password', 'signup_disabled'])('%s له رسالة خاصة', (c) => {
    expect(authErrorMessage(c)).not.toBe(authErrorMessage(undefined));
  });

  it('الرمز المجهول أو الغائب يعطي رسالة عامة دون كشف تفاصيل داخلية', () => {
    const generic = 'تعذّر إتمام العملية. حاول مرة أخرى.';
    expect(authErrorMessage(undefined)).toBe(generic);
    expect(authErrorMessage('database_exploded: secret detail')).toBe(generic);
  });
});

import { describe, expect, it } from 'vitest';

import { guardianNavItems, isNavActive, studentNavItems } from './dashboard-nav';

describe('isNavActive', () => {
  it('جذر اللوحة ينشط في صفحته فقط', () => {
    expect(isNavActive('/account', '/account', '/account')).toBe(true);
    expect(isNavActive('/account/sessions', '/account', '/account')).toBe(false);
  });
  it('الرابط ينشط في صفحاته الفرعية ولا يختلط باسم يشبهه', () => {
    expect(isNavActive('/account/messages/abc', '/account/messages', '/account')).toBe(true);
    expect(isNavActive('/account/messages-x', '/account/messages', '/account')).toBe(false);
  });
});

describe('guardianNavItems', () => {
  const base = { independent: false, messagesOpen: false, requestsOpen: false, pendingRequests: 0 };
  const hrefs = (o = base) => guardianNavItems(o).map((i) => i.href);

  it('الأساسي دائمًا والمغلق مخفي', () => {
    expect(hrefs()).toEqual([
      '/account',
      '/account/children',
      '/account/sessions',
      '/account/reports',
      '/account/workshops',
      '/account/privacy',
    ]);
  });
  it('الرسائل والطلبات حين تُفتح، والشارة للمعلّق فقط', () => {
    const items = guardianNavItems({
      ...base,
      messagesOpen: true,
      requestsOpen: true,
      pendingRequests: 3,
    });
    expect(items.find((i) => i.href === '/account/messages')).toBeDefined();
    expect(items.find((i) => i.href === '/account/requests')?.badge).toBe(3);
    expect(
      guardianNavItems({ ...base, requestsOpen: true }).find((i) => i.href === '/account/requests')
        ?.badge,
    ).toBeUndefined();
  });
  it('المستخدم المستقل: «ملفي» بلا طلبات أبناء', () => {
    const items = guardianNavItems({ ...base, independent: true, requestsOpen: true });
    expect(items.find((i) => i.href === '/account/children')?.label).toBe('ملفي');
    expect(items.find((i) => i.href === '/account/requests')).toBeUndefined();
  });
});

describe('studentNavItems', () => {
  it('يظهر ما فُتح فقط', () => {
    expect(
      studentNavItems({ coachMessagesOpen: false, canRequest: false }).map((i) => i.href),
    ).toEqual(['/student', '/student/progress', '/student/privacy']);
    expect(
      studentNavItems({ coachMessagesOpen: true, canRequest: true }).map((i) => i.href),
    ).toEqual([
      '/student',
      '/student/progress',
      '/student/message',
      '/student/requests',
      '/student/privacy',
    ]);
  });
});

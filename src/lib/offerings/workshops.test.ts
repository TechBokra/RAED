import { describe, expect, it } from 'vitest';

import {
  addWorkshopSessionSchema,
  cancelWorkshopSessionSchema,
  decideWorkshopBookingSchema,
  pageCatalog,
} from './workshops';

const uuid = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const base = {
  offeringId: uuid,
  startsAt: '2026-12-01T10:00:00.000Z',
  durationMinutes: '90',
  capacity: '12',
  priceEgp: '150',
  hostId: uuid,
};

describe('مخطط موعد الورشة', () => {
  it('يقبل الحقول النصية القادمة من النموذج ويحوّلها لأرقام', () => {
    const r = addWorkshopSessionSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.capacity).toBe(12);
      expect(r.data.priceEgp).toBe(150);
      expect(r.data.guest).toBeUndefined();
    }
  });
  it('القائم على الورشة مطلوب ومعرّف حساب صالح (لا نص حر)', () => {
    expect(addWorkshopSessionSchema.safeParse({ ...base, hostId: '' }).success).toBe(false);
    expect(addWorkshopSessionSchema.safeParse({ ...base, hostId: 'منى' }).success).toBe(false);
  });
  it('السعة والمدة والسعر ضمن حدودها', () => {
    expect(addWorkshopSessionSchema.safeParse({ ...base, capacity: '0' }).success).toBe(false);
    expect(addWorkshopSessionSchema.safeParse({ ...base, durationMinutes: '5' }).success).toBe(
      false,
    );
    expect(addWorkshopSessionSchema.safeParse({ ...base, priceEgp: '-1' }).success).toBe(false);
    expect(addWorkshopSessionSchema.safeParse({ ...base, priceEgp: '0' }).success).toBe(true);
  });
  it('نبذة الضيف بلا اسم مرفوضة، والضيف وحده مقبول', () => {
    expect(addWorkshopSessionSchema.safeParse({ ...base, guestBio: 'خبير' }).success).toBe(false);
    expect(addWorkshopSessionSchema.safeParse({ ...base, guest: 'د. سامي' }).success).toBe(true);
    expect(
      addWorkshopSessionSchema.safeParse({ ...base, guest: 'د. سامي', guestBio: 'خبير' }).success,
    ).toBe(true);
  });
  it('الإلغاء يحتاج سببًا', () => {
    expect(cancelWorkshopSessionSchema.safeParse({ sessionId: uuid, reason: ' ' }).success).toBe(
      false,
    );
    expect(
      cancelWorkshopSessionSchema.safeParse({ sessionId: uuid, reason: 'ظرف طارئ' }).success,
    ).toBe(true);
  });
  it('قرار الحجز: موافقة أو رفض فقط', () => {
    expect(
      decideWorkshopBookingSchema.safeParse({ bookingId: uuid, decision: 'approve' }).success,
    ).toBe(true);
    expect(
      decideWorkshopBookingSchema.safeParse({ bookingId: uuid, decision: 'maybe' }).success,
    ).toBe(false);
  });
});

describe('تصفية الكتالوج وتقسيمه', () => {
  const items = Array.from({ length: 25 }, (_, i) => ({
    kind: i % 5 === 0 ? 'consultation' : 'workshop',
    status: i % 2 === 0 ? 'published' : 'draft',
    title: `عنصر ${i}`,
    category: i === 3 ? 'التفكير' : null,
    goal: null,
  }));
  it('يقسم لصفحات ويثبّت الصفحة ضمن المدى', () => {
    const p = pageCatalog(items, {}, 99, 10);
    expect(p.pages).toBe(3);
    expect(p.page).toBe(3);
    expect(p.items).toHaveLength(5);
  });
  it('يصفّي بالنوع والحالة والبحث', () => {
    expect(pageCatalog(items, { kind: 'consultation' }, 1, 50).total).toBe(5);
    expect(pageCatalog(items, { status: 'published' }, 1, 50).total).toBe(13);
    expect(pageCatalog(items, { q: 'التفكير' }, 1, 50).items[0]?.title).toBe('عنصر 3');
    expect(pageCatalog(items, { q: 'لا يوجد' }, 1, 50).pages).toBe(1);
  });
});

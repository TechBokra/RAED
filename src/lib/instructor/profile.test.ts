import { describe, expect, it } from 'vitest';

import { parseSpecialties, profileDiffers, profileRequestSchema, safeAvatarUrl } from './profile';

const bio = 'ن'.repeat(60);
const img = 'https://res.cloudinary.com/demo/image/upload/v1/raed/trainers/a.jpg';

describe('parseSpecialties', () => {
  it('يفصل بالأسطر والفواصل العربية والإنجليزية ويزيل المكرر والفارغ', () => {
    expect(parseSpecialties('تربية، إرشاد أسري\n تربية ,  \n  تفكير   إبداعي')).toEqual([
      'تربية',
      'إرشاد أسري',
      'تفكير إبداعي',
    ]);
  });
});

describe('profileRequestSchema', () => {
  const base = { bio, specialties: 'تربية\nإرشاد', yearsExperience: '5', avatarUrl: img };

  it('يقبل ملفًا سليمًا ويحوّل الأنواع', () => {
    const r = profileRequestSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.specialties).toEqual(['تربية', 'إرشاد']);
      expect(r.data.yearsExperience).toBe(5);
    }
  });

  it.each([
    ['نبذة قصيرة', { ...base, bio: 'قصيرة' }],
    ['بلا تخصص', { ...base, specialties: ' , \n' }],
    ['سبعة تخصصات', { ...base, specialties: 'أ١,ب٢,ج٣,د٤,هـ٥,و٦,ز٧' }],
    ['تخصص حرف واحد', { ...base, specialties: 'ا' }],
    ['خبرة غير رقمية', { ...base, yearsExperience: 'خمس' }],
    ['خبرة 61', { ...base, yearsExperience: '61' }],
    ['صورة من غير Cloudinary', { ...base, avatarUrl: 'https://evil.example/a.jpg' }],
    ['صورة http', { ...base, avatarUrl: 'http://res.cloudinary.com/demo/image/upload/a.jpg' }],
  ])('يرفض: %s', (_name, input) => {
    expect(profileRequestSchema.safeParse(input).success).toBe(false);
  });

  it('الصورة اختيارية عند التعديل', () => {
    const { avatarUrl: _omit, ...rest } = base;
    expect(profileRequestSchema.safeParse(rest).success).toBe(true);
  });
});

describe('safeAvatarUrl', () => {
  it('يرجع الرابط الصالح فقط', () => {
    expect(safeAvatarUrl(img)).toBe(img);
    expect(safeAvatarUrl('javascript:alert(1)')).toBeNull();
    expect(safeAvatarUrl(null)).toBeNull();
  });
});

describe('profileDiffers', () => {
  const approved = { bio: 'نبذة', specialties: ['أ', 'ب'], yearsExperience: 3 };
  it('لا فرق مع نسخة مطابقة', () => {
    expect(
      profileDiffers(approved, { bio: ' نبذة ', specialties: ['أ', 'ب'], yearsExperience: 3 }),
    ).toBe(false);
  });
  it('فرق في أي حقل', () => {
    expect(
      profileDiffers(approved, { bio: 'نبذة', specialties: ['ب', 'أ'], yearsExperience: 3 }),
    ).toBe(true);
    expect(
      profileDiffers(approved, { bio: 'نبذة', specialties: ['أ', 'ب'], yearsExperience: 4 }),
    ).toBe(true);
  });
  it('أول ملف (لا معتمد) يُعدّ فرقًا', () => {
    expect(
      profileDiffers(
        { bio: null, specialties: [], yearsExperience: null },
        { bio: 'نبذة', specialties: ['أ'], yearsExperience: 1 },
      ),
    ).toBe(true);
  });
});

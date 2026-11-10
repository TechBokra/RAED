import ExcelJS from 'exceljs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { planAuthoring, summarizeAuthoring } from './authoring';
import { type Cells } from './cells';
import { kindById, KINDS } from './registry';
import {
  buildAuthoringWorkbook,
  buildCsv,
  buildWorkbook,
  MAX_FILE_BYTES,
  readUpload,
} from './workbook';
import { checkZip } from './zip-guard';

const faq = kindById('faq');
if (!faq) throw new Error('faq');

const faqRow: Cells = {
  slug: 'how-to-pay',
  category: 'الدفع',
  question: 'كيف أدفع؟',
  answer: 'تحويل يدوي.',
  points: 'خطوة 1\nخطوة 2',
  sortOrder: '3',
  active: 'نعم',
  status: '',
};

describe('ملفات Excel', () => {
  it('القالب الفارغ يحوي ورقة لكل نوع + التعليمات، وقراءته لا تنتج صفوفًا', async () => {
    const buf = await buildWorkbook(KINDS, new Map());
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'تعليمات',
      'قوائم',
      ...KINDS.map((k) => k.sheet),
    ]);
    expect(wb.getWorksheet('قوائم')?.state).toBe('hidden');
    const read = await readUpload(buf, 'قالب.xlsx');
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.sheets.every((s) => s.input.rows.length === 0)).toBe(true);
  });

  it('الذهاب والإياب: ما يُكتب في المصنف يُقرأ كما هو (أسطر، عربية، أعمدة)', async () => {
    const buf = await buildWorkbook([faq], new Map([['faq', [faqRow]]]));
    const read = await readUpload(buf, 'x.xlsx');
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const sheet = read.sheets[0];
    expect(sheet?.kind).toBe('faq');
    expect(sheet?.input.rows[0]?.cells).toMatchObject({
      slug: 'how-to-pay',
      category: 'الدفع',
      points: 'خطوة 1\nخطوة 2',
      active: 'نعم',
    });
    expect(sheet?.input.rows[0]?.n).toBe(2);
    expect(sheet?.input.columns).toContain('active');
  });

  it('خلايا Excel الأصلية: أرقام وتواريخ وقيم منطقية وعناوين بالمفتاح اللاتيني', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('الأسئلة الشائعة');
    ws.addRow(['category', 'السؤال', 'الجواب', 'الترتيب', 'منشور', 'عمود غريب']);
    ws.addRow(['عام', 'سؤال طويل نسبيًا؟', 'جواب طويل نسبيًا.', 7, true, 'x']);
    ws.addRow([]); // صف فارغ يُتجاهل
    ws.addRow(['عام', 'سؤال آخر؟', 'جواب آخر.', 8, false, '']);
    const out = Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    const read = await readUpload(out, 'a.xlsx');
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const s = read.sheets[0];
    expect(s?.input.rows).toHaveLength(2);
    expect(s?.input.rows[0]?.cells).toMatchObject({
      category: 'عام',
      sortOrder: '7',
      active: 'نعم',
    });
    expect(s?.input.rows[1]?.cells.active).toBe('لا');
    expect(s?.notes[0]).toContain('عمود غريب');
  });

  it('أوراق غير معروفة تُتجاهل، وملف بلا أوراق معروفة يُرفض', async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('شيء آخر').addRow(['أ']);
    const out = Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    const read = await readUpload(out, 'a.xlsx');
    expect(read.ok).toBe(false);
  });

  it('CSV: يتعرّف على النوع من العناوين ويقرأ الفاصلة المنقوطة', async () => {
    const csv = buildCsv(faq, [faqRow]);
    const read = await readUpload(Buffer.from(csv), 'faq.csv');
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.sheets[0]?.kind).toBe('faq');
      expect(read.sheets[0]?.input.rows[0]?.cells.question).toBe('كيف أدفع؟');
    }
    const semi = 'التصنيف;السؤال;الجواب\r\nعام;سؤال طويل نسبيًا؟;جواب طويل نسبيًا.\r\n';
    const r2 = await readUpload(Buffer.from(semi), 'x.csv');
    expect(r2.ok && r2.sheets[0]?.kind).toBe('faq');
  });

  it('CSV غير UTF-8 أو بعناوين مجهولة يُرفض برسالة مفهومة', async () => {
    expect((await readUpload(Buffer.from([0xff, 0xfe, 0x41, 0x80, 0x81]), 'a.csv')).ok).toBe(false);
    expect((await readUpload(Buffer.from('س,ص\n1,2\n'), 'a.csv')).ok).toBe(false);
  });

  it('حدود الحجم والصيغة والتلف', async () => {
    expect((await readUpload(Buffer.alloc(0), 'a.xlsx')).ok).toBe(false);
    expect((await readUpload(Buffer.alloc(MAX_FILE_BYTES + 1), 'a.xlsx')).ok).toBe(false);
    expect((await readUpload(Buffer.from('hello'), 'a.pdf')).ok).toBe(false);
    expect((await readUpload(Buffer.from('PK\u0003\u0004 not a zip'), 'a.xlsx')).ok).toBe(false);
  });

  it('حارس ZIP: يرفض ما لا ينتهي بفهرس سليم', () => {
    expect(checkZip(new Uint8Array(100)).ok).toBe(false);
  });
});

describe('قالب التأليف', () => {
  it('يحوي ورقة التحديات الفارغة مع خطة الناقص وملخصه، وتتجاهلهما قراءة الرفع', async () => {
    const challenges = kindById('challenges');
    if (!challenges) throw new Error('challenges');
    const plan = planAuthoring(
      [
        {
          program: 'all-10-12',
          position: 4,
          domain: 'personal',
          title: 'فن التفكير النقدي',
          mainGoal: 'هدف',
          subGoals: [],
          coreActivity: null,
          appliedChallenge: null,
        },
      ],
      [],
    );
    const buf = await buildAuthoringWorkbook(challenges, plan, summarizeAuthoring(plan));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    const names = wb.worksheets.map((w) => w.name);
    expect(names).toEqual(expect.arrayContaining(['التحديات', 'خطة التأليف', 'ملخص الفجوات']));
    const planSheet = wb.getWorksheet('خطة التأليف');
    expect(planSheet?.rowCount).toBe(3); // الرأس + صفان مطلوبان
    expect(String(planSheet?.getRow(2).getCell(6).value)).toBe('ترتيب خطوات');
    const read = await readUpload(buf, 'تأليف.xlsx');
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.sheets.map((s) => s.kind)).toEqual(['challenges']);
      expect(read.ignored).toEqual(expect.arrayContaining(['خطة التأليف', 'ملخص الفجوات']));
    }
  });
});

describe('الرفع من صفحة نوع بعينه', () => {
  it('xlsx متعدد الأوراق: يُقرأ النوع المطلوب فقط وتُتجاهل بقية الأوراق', async () => {
    const buf = await buildWorkbook(KINDS, new Map([['faq', [faqRow]]]));
    const read = await readUpload(buf, 'x.xlsx', 'faq');
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.sheets.map((s) => s.kind)).toEqual(['faq']);
      expect(read.sheets[0]?.input.rows).toHaveLength(1);
      expect(read.ignored).toContain('الجلسات');
    }
  });

  it('يرفض ملفًا لا يحوي ورقة النوع المطلوب', async () => {
    const buf = await buildWorkbook(
      KINDS.filter((k) => k.id === 'faq'),
      new Map(),
    );
    const read = await readUpload(buf, 'x.xlsx', 'badges');
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.message).toContain('الشارات');
  });

  it('CSV لنوع آخر يُرفض برسالة تسمّي النوعين', async () => {
    const faqKind = kindById('faq');
    if (!faqKind) throw new Error('faq');
    const csv = Buffer.from(buildCsv(faqKind, [faqRow]), 'utf8');
    const read = await readUpload(csv, 'faq.csv', 'badges');
    expect(read.ok).toBe(false);
    if (!read.ok) {
      expect(read.message).toContain('الأسئلة الشائعة');
      expect(read.message).toContain('الشارات');
    }
  });

  it('CSV لنفس النوع يُقبل', async () => {
    const faqKind = kindById('faq');
    if (!faqKind) throw new Error('faq');
    const csv = Buffer.from(buildCsv(faqKind, [faqRow]), 'utf8');
    const read = await readUpload(csv, 'faq.csv', 'faq');
    expect(read.ok).toBe(true);
  });
});

#!/usr/bin/env python3
"""يولّد بذور المنهج الكامل (5 مجالات × 4 فئات عمرية) من supabase/seed/content/*.txt.

المصدر: ملفات المشروع «البرنامج التدريبي في المجال … - الفئة العمرية …» منقولة نصًّا إلى
صيغة بسيطة (راجع أي ملف في content/). المحتوى مسودة (draft) حتى تعتمده مديرة المحتوى العلمي.

المخرجات (في supabase/seed/):
  curriculum_6-9_extension.sql   يضيف الشخصي والديني والصحي إلى برنامج psych-social-6-9 (المواضع 37..72)
  curriculum_10-12.sql           برنامج all-10-12 كاملًا (72 جلسة)
  curriculum_13-15.sql           برنامج all-13-15
  curriculum_16-18.sql           برنامج all-16-18
  ../../src/content/curriculum.json  الحزمة نفسها للتطبيق (زر «استيراد المنهج» في لوحة الإدارة)
التشغيل: python3 supabase/seed/build_content.py
إعادة التشغيل على القاعدة آمنة (on conflict do nothing). لا تعتمد أي جلسة ولا تفعّل أي خطة.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUNDLE = HERE.parent.parent / 'src' / 'content' / 'curriculum.json'
CONTENT = HERE / 'content'

DOMAINS = ['psychological', 'social', 'religious', 'personal', 'health']
AR = {'psychological': 'النفسي', 'social': 'الاجتماعي', 'religious': 'الديني', 'personal': 'الشخصي', 'health': 'الصحي'}
BANDS = ['6-9', '10-12', '13-15', '16-18']
# من «ملف تسعير وخطط الاشتراك»: سعر الجلسة يقلّ مع طول الخطة.
PLANS = [('خطة 3 شهور', 12, 3, 600), ('خطة 9 شهور', 36, 9, 500), ('خطة 18 شهرًا', 72, 18, 450)]


def parse(path: Path):
    """يعيد (domain, band, [session])؛ session = dict(title, goal, subs, acts, challenge)."""
    domain = band = None
    sessions, cur = [], None
    for n, raw in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        if line.startswith('domain:'):
            domain = line.split(':', 1)[1].strip()
        elif line.startswith('band:'):
            band = line.split(':', 1)[1].strip()
        elif line.startswith('source:'):
            pass
        elif line.startswith('== '):
            cur = {'title': line[3:].strip(), 'goal': '', 'subs': [], 'acts': [], 'challenge': ''}
            sessions.append(cur)
        elif cur is None:
            raise SystemExit(f'{path.name}:{n}: سطر قبل أول جلسة: {line[:40]}')
        elif line.startswith('goal:'):
            cur['goal'] = line[5:].strip()
        elif line.startswith('sub:'):
            cur['subs'].append(line[4:].strip())
        elif line.startswith('act:'):
            cur['acts'].append(line[4:].strip())
        elif line.startswith('challenge:'):
            cur['challenge'] = line[10:].strip()
        else:
            raise SystemExit(f'{path.name}:{n}: سطر غير مفهوم: {line[:40]}')
    assert domain in DOMAINS, f'{path.name}: مجال غير معروف {domain}'
    assert band in BANDS, f'{path.name}: فئة غير معروفة {band}'
    for s in sessions:
        ok = s['title'] and s['goal'] and s['subs'] and s['acts'] and s['challenge']
        assert ok, f'{path.name}: جلسة ناقصة: {s["title"]}'
    return domain, band, sessions


def load():
    data = {}
    for p in sorted(CONTENT.glob('*.txt')):
        d, b, ss = parse(p)
        assert p.name == f'{d}_{b}.txt', f'اسم الملف لا يطابق رأسه: {p.name}'
        assert (d, b) not in data, f'تكرار {d} {b}'
        data[(d, b)] = ss
    return data


def interleave(per_domain, order):
    """تناوب دوري بين المجالات حسب الترتيب؛ المجال الأطول يكمل في الذيل."""
    queues = {d: list(per_domain[d]) for d in order if d in per_domain}
    out, i = [], 0
    while any(queues.values()):
        for d in order:
            if queues.get(d):
                out.append((d, queues[d].pop(0)))
        i += 1
    return out


def row(position, domain, s):
    return {
        'position': position, 'domain': domain, 'title': s['title'], 'main_goal': s['goal'],
        'sub_goals': s['subs'], 'core_activity': '\n'.join('- ' + a for a in s['acts']),
        'applied_challenge': s['challenge'],
    }


def sql_literal(rows):
    payload = json.dumps(rows, ensure_ascii=False)
    assert "'" not in payload, 'فاصلة عليا في المحتوى ستكسر السلسلة النصية'
    assert '$$' not in payload
    return payload


SESSIONS_INSERT = '''insert into public.program_sessions
  (program_id, position, domain, title, main_goal, sub_goals, core_activity, applied_challenge, status)
select p.id, x.position, x.domain::public.content_domain, x.title, x.main_goal, x.sub_goals,
       x.core_activity, x.applied_challenge, 'draft'
from public.programs p
cross join jsonb_to_recordset('{payload}'::jsonb)
  as x(position int, domain text, title text, main_goal text, sub_goals jsonb, core_activity text, applied_challenge text)
where p.slug = '{slug}'
on conflict (program_id, position) do nothing;'''


def plans_sql(slug, counts):
    vals = ',\n  '.join(f"('{n}', {c}, {m}, {c * per}.00)" for (n, c, m, per) in PLANS if c in counts)
    return f'''insert into public.program_plans (program_id, name, sessions_count, duration_months, price_total, is_active)
select p.id, v.name, v.sessions_count, v.duration_months, v.price_total, false
from public.programs p
cross join (values
  {vals}
) as v(name, sessions_count, duration_months, price_total)
where p.slug = '{slug}'
on conflict (program_id, sessions_count) do nothing;'''


HEADER = '''-- ═══════════════════════════════════════════════════════════════
-- {title}
-- ═══════════════════════════════════════════════════════════════
-- الغرض: {purpose}
-- الحالة: كل الجلسات draft حتى تعتمدها مديرة المحتوى العلمي (من لوحة الإدارة). الخطط غير مفعّلة،
--   والقاعدة نفسها تمنع تفعيلها قبل اعتماد الجلسات المطلوبة (ADR 0006).
-- الأسعار: من «ملف تسعير وخطط الاشتراك» (12×600، 36×500، 72×450).
-- إعادة التشغيل آمنة (on conflict do nothing).
-- يُولَّد بـ: python3 supabase/seed/build_content.py — لا تعدّله يدويًا.
-- ═══════════════════════════════════════════════════════════════
'''


def write(name, text):
    (HERE / name).write_text(text + '\n', encoding='utf-8')
    print('wrote', name, file=sys.stderr)


def base_6_9():
    """جلسات 6–9 نفسي/اجتماعي (1–36) من البذرة الأولى، بمواضعها (فردي نفسي، زوجي اجتماعي)."""
    text = (HERE / 'curriculum_psych_social_6_9.sql').read_text(encoding='utf-8')
    m = re.search(r"jsonb_to_recordset\('(\[.*?\])'::jsonb\)", text, re.S)
    assert m, 'لم أجد حمولة JSON في البذرة الأولى'
    rows = []
    for r in json.loads(m.group(1)):
        pos = 2 * r['k'] - 1 if r['domain'] == 'psychological' else 2 * r['k']
        rows.append({'position': pos, 'domain': r['domain'], 'title': r['title'], 'main_goal': r['main_goal'],
                     'sub_goals': r['sub_goals'], 'core_activity': r['core_activity'],
                     'applied_challenge': r['applied_challenge']})
    rows.sort(key=lambda r: r['position'])
    assert [r['position'] for r in rows] == list(range(1, 37))
    return rows


def bundle_program(slug, band, rows):
    lo, hi = band.split('-')
    named = 'رائد — المسار المتكامل (%s–%s %s)' % (lo, hi, 'سنوات' if band == '6-9' else 'سنة')
    return {
        'slug': slug, 'name': named, 'ageBand': band, 'domains': DOMAINS,
        'description': ('مسار فردي أسبوعي (40 دقيقة) يغطي المجالات الخمسة: النفسي والاجتماعي والديني والشخصي والصحي '
                        'لفئة %s–%s %s. تدريب مهاري وليس علاجًا.') % (lo, hi, 'سنوات' if band == '6-9' else 'سنة'),
        'sessions': [{'position': r['position'], 'domain': r['domain'], 'title': r['title'], 'mainGoal': r['main_goal'],
                      'subGoals': r['sub_goals'], 'coreActivity': r['core_activity'],
                      'appliedChallenge': r['applied_challenge']} for r in rows],
        'plans': [{'name': n, 'sessionsCount': c, 'durationMonths': m, 'pricePerSession': per} for (n, c, m, per) in PLANS],
    }


def main():
    data = load()
    bundle = []
    for b in BANDS:
        for d in DOMAINS:
            if b == '6-9' and d in ('psychological', 'social'):
                continue  # موجودان في curriculum_psych_social_6_9.sql (build_curriculum.py)
            assert (d, b) in data, f'ملف ناقص: {d}_{b}.txt'

    # ── 6–9: تمديد البرنامج القائم بالمجالات الثلاثة الباقية ──
    extra = {d: data[(d, '6-9')] for d in ['religious', 'personal', 'health']}
    seq = interleave(extra, ['personal', 'religious', 'health'])
    assert len(seq) == 36
    rows = [row(37 + i, d, s) for i, (d, s) in enumerate(seq)]
    bundle.append(bundle_program('psych-social-6-9', '6-9', base_6_9() + rows))
    doms = ", ".join(f"'{d}'" for d in DOMAINS)
    write('curriculum_6-9_extension.sql',
          HEADER.format(title='تمديد منهج 6–9 سنوات: الشخصي والديني والصحي (الجلسات 37–72)',
                        purpose='إكمال برنامج psych-social-6-9 إلى المجالات الخمسة (72 جلسة) من ملفات المشروع.')
          + f'''
-- هذا الملف يُشغَّل بعد curriculum_psych_social_6_9.sql (الجلسات 1–36 نفسي/اجتماعي).
update public.programs
   set domains = array[{doms}]::public.content_domain[],
       name = 'رائد — المسار المتكامل (6–9 سنوات)',
       description = 'مسار فردي أسبوعي (40 دقيقة) يغطي المجالات الخمسة: النفسي والاجتماعي والديني والشخصي والصحي لفئة 6–9 سنوات. تدريب مهاري وليس علاجًا.'
 where slug = 'psych-social-6-9';

''' + SESSIONS_INSERT.format(payload=sql_literal(rows), slug='psych-social-6-9') + '\n\n'
          + plans_sql('psych-social-6-9', {72}))

    # ── 10–12 و13–15 و16–18: برنامج كامل لكل فئة ──
    for b in ['10-12', '13-15', '16-18']:
        per = {d: data[(d, b)] for d in DOMAINS}
        seq = interleave(per, DOMAINS)
        assert len(seq) == 72, f'{b}: {len(seq)} جلسة'
        rows = [row(i + 1, d, s) for i, (d, s) in enumerate(seq)]
        slug = f'all-{b}'
        bundle.append(bundle_program(slug, b, rows))
        lo, hi = b.split('-')
        counts = ', '.join(f'{AR[d]} {len(per[d])}' for d in DOMAINS)
        write(f'curriculum_{b}.sql',
              HEADER.format(title=f'بذرة المنهج الكامل — فئة {lo}–{hi} سنة (72 جلسة)',
                            purpose=f'برنامج {slug} من ملفات المشروع ({counts}). ليس بيانات تجريبية.')
              + f'''
insert into public.programs (slug, name, age_band, domains, description, is_active)
values (
  '{slug}',
  'رائد — المسار المتكامل ({lo}–{hi} سنة)',
  '{b}',
  array[{doms}]::public.content_domain[],
  'مسار فردي أسبوعي (40 دقيقة) يغطي المجالات الخمسة: النفسي والاجتماعي والديني والشخصي والصحي لفئة {lo}–{hi} سنة. تدريب مهاري وليس علاجًا.',
  false
)
on conflict (slug) do nothing;

''' + SESSIONS_INSERT.format(payload=sql_literal(rows), slug=slug) + '\n\n' + plans_sql(slug, {12, 36, 72}))

    for prog in bundle:
        assert len(prog['sessions']) == 72, prog['slug']
        assert [x['position'] for x in prog['sessions']] == list(range(1, 73)), prog['slug']
    BUNDLE.parent.mkdir(parents=True, exist_ok=True)
    BUNDLE.write_text(json.dumps(bundle, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('wrote', BUNDLE.relative_to(HERE.parent.parent), file=sys.stderr)
    total = sum(len(v) for v in data.values())
    print(f'OK: {total} جلسة من {len(data)} ملفًا', file=sys.stderr)


if __name__ == '__main__':
    main()

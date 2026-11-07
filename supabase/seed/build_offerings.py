#!/usr/bin/env python3
"""يولّد بذور كتالوج الورش والاستشارات من supabase/seed/offerings/*.txt.

المصدر: وثائق المشروع في «المنهج والاهداف/ورش العمل والدورات القصيرة» (خمس وثائق للمجالات + الدليل)،
منقولة نصًّا إلى صيغة بسيطة. لا أسعار ولا مدد مخترعة: ما غاب عن الوثيقة يبقى فارغًا.
كل عنصر يدخل «مسودة» (draft) ولا يظهر للجمهور حتى يُنشَر من /admin/offerings.

المخرجات:
  supabase/seed/offerings.sql          (للاختبارات وCI والتطبيق اليدوي؛ on conflict do nothing)
  src/content/offerings.json           (الحزمة التي يستوردها زر «استيراد الكتالوج» في لوحة الإدارة)
التشغيل: python3 supabase/seed/build_offerings.py
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / 'offerings'
BUNDLE = HERE.parent.parent / 'src' / 'content' / 'offerings.json'
OUT_SQL = HERE / 'offerings.sql'

DOMAINS = {'psychological', 'social', 'religious', 'personal', 'health'}
# ترتيب الملفات = ترتيب العرض.
# إسناد «الورش العامة» الست إلى محاورها (قرار المالك 7 نوفمبر). الـslug يبقى ws-guide-N.
GUIDE_DOMAIN = {
    'آداب التعامل': 'social',
    'أنا القيم (سلسلة مكارم الأخلاق)': 'religious',
    'كيف أكتشف شغفي؟': 'psychological',
    'إعلانك الأول': 'personal',
    'مشروع صغير من بيتك': 'personal',
    'اكتشف العالم في 5 أيام': 'personal',
}
ORDER = ['psychological', 'social', 'religious', 'personal', 'health', 'guide', 'consultations']


def parse(path: Path):
    kind = 'workshop'
    domain = category = None
    source = ''
    items, cur = [], None
    for n, raw in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        key, _, val = line.partition(':')
        val = val.strip()
        if line.startswith('== '):
            cur = {'kind': kind, 'domain': domain, 'category': category, 'title': line[3:].strip(),
                   'ageMin': None, 'ageMax': None, 'audience': None, 'goal': None, 'description': None,
                   'topics': [], 'activities': [], 'durationNote': None, 'priceNote': None,
                   'notes': None, 'source': source}
            items.append(cur)
        elif cur is None or key in ('kind', 'domain', 'category', 'source') and not line.startswith('=='):
            # رؤوس الملف/القسم (تسبق أول عنصر أو تتخلله في دليل الورش).
            if key == 'kind':
                kind = val
            elif key == 'domain':
                domain = val or None
            elif key == 'category':
                category = val or None
            elif key == 'source':
                source = val
            else:
                raise SystemExit(f'{path.name}:{n}: سطر قبل أول عنصر: {line[:40]}')
        elif key == 'age':
            lo, _, hi = val.partition('-')
            cur['ageMin'], cur['ageMax'] = int(lo), int(hi)
        elif key == 'desc':
            cur['description'] = val
        elif key == 'goal':
            cur['goal'] = val
        elif key == 'topic':
            cur['topics'].append(val)
        elif key == 'act':
            cur['activities'].append(val)
        elif key == 'duration':
            cur['durationNote'] = val
        elif key == 'audience':
            cur['audience'] = val
        elif key == 'note':
            cur['notes'] = val
        elif key == 'price':
            cur['priceNote'] = val
        else:
            raise SystemExit(f'{path.name}:{n}: سطر غير مفهوم: {line[:40]}')
    for it in items:
        assert it['domain'] is None or it['domain'] in DOMAINS, f'{path.name}: مجال غير معروف {it["domain"]}'
        assert it['goal'] or it['description'], f'{path.name}: عنصر بلا هدف ولا وصف: {it["title"]}'
        if it['kind'] == 'workshop':
            assert it['ageMin'] is not None, f'{path.name}: ورشة بلا فئة عمرية: {it["title"]}'
        if it['source'] == '':
            raise SystemExit(f'{path.name}: source مفقود')
    return items


def build():
    out, seen = [], set()
    guide_n = svc_n = 0
    per_group = {}
    for name in ORDER:
        for it in parse(SRC / f'{name}.txt'):
            if name == 'guide':
                guide_n += 1
                it['domain'] = GUIDE_DOMAIN.get(it['title'], it['domain'])
                slug = f'ws-guide-{guide_n}'
            elif name == 'consultations':
                svc_n += 1
                slug = f'svc-{svc_n}'
            else:
                g = (it['domain'], it['ageMin'], it['ageMax'])
                per_group[g] = per_group.get(g, 0) + 1
                slug = f'ws-{it["domain"]}-{it["ageMin"]}-{it["ageMax"]}-{per_group[g]}'
            assert slug not in seen, f'slug مكرر {slug}'
            seen.add(slug)
            titles_key = (it['kind'], it['title'], it['ageMin'], it['ageMax'])
            assert titles_key not in seen, f'عنوان مكرر لنفس الفئة: {it["title"]}'
            seen.add(titles_key)
            out.append({'slug': slug, **it, 'sortOrder': len(out) + 1})
    return out


def lit(v):
    if v is None:
        return 'null'
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def arr(vs):
    return 'array[' + ', '.join(lit(v) for v in vs) + ']::text[]' if vs else "'{}'::text[]"


def sql(items):
    cols = ('slug, kind, title, domain, category, age_min, age_max, audience, goal, description, '
            'topics, activities, duration_note, price_note, notes, source, status, sort_order')
    rows = []
    for i in items:
        dom = f"{lit(i['domain'])}::public.content_domain" if i['domain'] else 'null'
        rows.append('(' + ', '.join([
            lit(i['slug']), lit(i['kind']), lit(i['title']), dom, lit(i['category']),
            lit(i['ageMin']), lit(i['ageMax']), lit(i['audience']), lit(i['goal']), lit(i['description']),
            arr(i['topics']), arr(i['activities']), lit(i['durationNote']), lit(i['priceNote']),
            lit(i['notes']), lit(i['source']), "'draft'", lit(i['sortOrder']),
        ]) + ')')
    head = ('-- مولَّد من supabase/seed/build_offerings.py — لا تعدّل يدويًا.\n'
            '-- كتالوج الورش والاستشارات كمسودات (draft). إعادة التشغيل آمنة.\n')
    return head + f'insert into public.offerings ({cols}) values\n' + ',\n'.join(rows) + '\non conflict (slug) do nothing;\n'


def main():
    items = build()
    OUT_SQL.write_text(sql(items), encoding='utf-8')
    BUNDLE.parent.mkdir(parents=True, exist_ok=True)
    BUNDLE.write_text(json.dumps({'items': items}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    ws = sum(1 for i in items if i['kind'] == 'workshop')
    print(f'{len(items)} عنصرًا ({ws} ورشة، {len(items) - ws} خدمة استشارية) → {OUT_SQL.name} + {BUNDLE.name}')


if __name__ == '__main__':
    sys.exit(main())

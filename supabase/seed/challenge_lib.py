"""أدوات مشتركة لتوليد بنوك التحديات (مسودات). كل دفعة سكربت يعرّف BANK ويستدعي emit().
قواعد المحتوى (تُفرض هنا بالتأكيدات): اختيار واحد فقط، لا علامة اقتباس مفردة، خياران أو ثلاثة،
نصوص فريدة، شرح إيجابي، وصح/خطأ بخيارين ثابتين. الصحيح يُكتب أولًا في المصدر ثم تُخلط الخيارات بتسلسل ثابت."""
import json
import random

TF = ['صح', 'خطأ']
M, T, S, F = 'mcq', 'true_false', 'situation', 'fill_blank'


def build_rows(bank, per_session=4):
    """bank: {pos: [(type, prompt, options, correct, explanation) × per_session]}، الأخير difficulty=2."""
    rows = []
    for pos in sorted(bank):
        items = bank[pos]
        assert len(items) == per_session, (pos, len(items))
        for idx, (typ, prompt, opts, correct, expl) in enumerate(items):
            assert "'" not in prompt + expl + ''.join(opts), (pos, prompt)
            assert len(opts) in (2, 3) and correct in 'abc'[:len(opts)], (pos, prompt)
            if typ == T:
                assert opts == TF, (pos, prompt)
            else:
                right = 'abc'.index(correct)
                order = list(range(len(opts)))
                random.Random(prompt).shuffle(order)
                opts = [opts[i] for i in order]
                correct = 'abc'[order.index(right)]
            rows.append({
                'pos': pos, 'type': typ, 'difficulty': 2 if idx == per_session - 1 else 1,
                'prompt': prompt,
                'options': [{'id': 'abc'[i], 'label': o} for i, o in enumerate(opts)],
                'correct': correct, 'explanation': expl,
            })
    assert len({r['prompt'] for r in rows}) == len(rows), 'prompts must be unique'
    return rows


def emit(title, slug, age_band, rows, depends, script):
    payload = json.dumps(rows, ensure_ascii=False)
    print(f'''-- ═══════════════════════════════════════════════════════════════
-- بنك التحديات اليومية (مسودات) — {title}
-- ═══════════════════════════════════════════════════════════════
-- الغرض: محتوى حقيقي يُراجَع. كلها draft؛ لا تظهر لطفل قبل أن تراجعها مديرة المحتوى العلمي وتنشرها.
-- القواعد: اختيار واحد فقط (الواجهة الحالية)، النقاط على الإتمام لا على صحة الإجابة،
--   لا أسئلة تطلب من الطفل بيانات خاصة، والشرح إيجابي دائمًا.
-- يعتمد على: {depends}. إعادة التشغيل آمنة.
-- يُولَّد بـ: python3 supabase/seed/{script}
-- ═══════════════════════════════════════════════════════════════

with src as (
  select * from jsonb_to_recordset(\'{payload}\'::jsonb)
    as x(pos int, type text, difficulty int, prompt text, options jsonb, correct text, explanation text)
),
new_items as (
  insert into public.challenge_items (domain, age_band, program_session_id, type, difficulty, prompt, options, status)
  select ps.domain, '{age_band}', ps.id, src.type::public.challenge_type, src.difficulty, src.prompt, src.options, 'draft'
  from src
  join public.programs pr on pr.slug = '{slug}'
  join public.program_sessions ps on ps.program_id = pr.id and ps.position = src.pos
  where not exists (
    select 1 from public.challenge_items ci
    where ci.program_session_id = ps.id and ci.prompt = src.prompt
  )
  returning id, prompt, program_session_id
)
insert into public.challenge_answer_keys (item_id, correct, explanation)
select ni.id, jsonb_build_object('choice', src.correct), src.explanation
from new_items ni
join public.program_sessions ps on ps.id = ni.program_session_id
join src on src.prompt = ni.prompt and src.pos = ps.position
on conflict (item_id) do nothing;''')

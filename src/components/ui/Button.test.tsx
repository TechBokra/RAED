import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Button, LinkButton } from './Button';
import { Card } from './Card';

describe('Button', () => {
  it('النوع الافتراضي button كي لا يرسل زر عرضي نموذجًا بالخطأ', () => {
    expect(renderToStaticMarkup(<Button>حفظ</Button>)).toContain('type="button"');
    expect(renderToStaticMarkup(<Button type="submit">إرسال</Button>)).toContain('type="submit"');
  });

  it('الزر الأساسي نصه أخضر داكن لا أبيض (تباين ≥ 4.5 على البرتقالي)', () => {
    const html = renderToStaticMarkup(<Button>حفظ</Button>);
    expect(html).toContain('text-raed-green');
    expect(html).not.toContain('text-white');
  });

  it('هدف اللمس من متغيّر الثيم، والمعطّل يبقى معطّلًا فعلًا', () => {
    const html = renderToStaticMarkup(<Button disabled>غير متاح</Button>);
    expect(html).toContain('min-h-(--tap-min)');
    expect(html).toContain('disabled');
  });

  it('LinkButton رابط حقيقي لا زر يتنكّر', () => {
    const html = renderToStaticMarkup(<LinkButton href="/session/1">ادخل</LinkButton>);
    expect(html).toContain('<a ');
    expect(html).toContain('href="/session/1"');
    expect(html).not.toContain('<button');
  });
});

describe('Card', () => {
  it('نصف القطر من متغيّر الثيم ويسمّي القسم بعنوانه', () => {
    const html = renderToStaticMarkup(<Card labelledBy="h1">محتوى</Card>);
    expect(html).toContain('rounded-(--card-radius)');
    expect(html).toContain('aria-labelledby="h1"');
    expect(html.startsWith('<section')).toBe(true);
  });

  it('النبرات الثلاث تُغيّر الألوان، وclassName يُضاف ولا يستبدل', () => {
    expect(renderToStaticMarkup(<Card tone="warm">x</Card>)).toContain('bg-raed-orange-light');
    expect(renderToStaticMarkup(<Card tone="ink">x</Card>)).toContain('bg-raed-green');
    const html = renderToStaticMarkup(<Card className="py-10">x</Card>);
    expect(html).toContain('py-10');
    expect(html).toContain('rounded-(--card-radius)');
  });
});

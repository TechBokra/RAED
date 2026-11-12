import 'server-only';

import { cache } from 'react';

import { log } from '@/lib/log';
import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { createPublicSupabase } from '@/lib/supabase/public';
import { createServerSupabase } from '@/lib/supabase/server';

export type FaqCategory = 'general' | 'sessions' | 'privacy' | 'payment';

export type FaqEntry = {
  id: string;
  slug: string;
  category: FaqCategory;
  question: string;
  answer: string;
  points: string[];
  sortOrder: number;
  isPublished: boolean;
};

type Client = NonNullable<Awaited<ReturnType<typeof createServerSupabase>>>;

async function readFaq(supabase: Client, publishedOnly: boolean): Promise<FaqEntry[] | null> {
  let query = supabase
    .from('faq_items')
    .select('id, slug, category, question, answer, points, sort_order, is_published')
    .order('sort_order', { ascending: true });
  if (publishedOnly) query = query.eq('is_published', true);
  const { data, error } = await query;
  if (error) {
    log.error('readFaq failed', { code: error.code });
    return null;
  }
  return data.map((r) => ({
    id: r.id,
    slug: r.slug,
    category: r.category as FaqCategory,
    question: r.question,
    answer: r.answer,
    points: r.points,
    sortOrder: r.sort_order,
    isPublished: r.is_published,
  }));
}

const loadPublished = cachedPublic<FaqEntry[] | null>(
  ['faq-published'],
  PUBLIC_TAGS.faq,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const rows = await readFaq(supabase, true);
    if (!rows) throw new Error('faq read failed');
    return rows;
  },
  null,
);

/** المنشور للجمهور (مخزَّن مؤقتًا). null = تعذّرت القراءة (الصفحة تعرض خطأ صادقًا لا قائمة فارغة). */
export const getPublishedFaq = cache(loadPublished);

/** كل الأسئلة للإدارة (المنشور والمخفي). */
export async function getAdminFaq(): Promise<FaqEntry[] | null> {
  const supabase = await createServerSupabase();
  return supabase ? readFaq(supabase, false) : null;
}

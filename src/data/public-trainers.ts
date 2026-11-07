import 'server-only';

import { cache } from 'react';

import { log } from '@/lib/log';
import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { createPublicSupabase } from '@/lib/supabase/public';

export type PublicTrainer = {
  displayName: string;
  bio: string;
  specialties: string[];
  yearsExperience: number | null;
  avatarUrl: string;
  /** مجالات معتمد فيها فعلًا (من اعتمادات approved). */
  domains: string[];
};

/**
 * مدربو رائد المفعّلون ذوو الملف المعتمد. التصفية داخل دالة القاعدة (public_trainers)
 * فلا يصل للزائر مدرب غير معتمد ولا حقل غير آمن مهما تغيّر الكود.
 * null = تعذّرت القراءة (الصفحة تعرض حالة صادقة لا قائمة فارغة موهمة).
 */
const load = cachedPublic<PublicTrainer[] | null>(
  ['public-trainers'],
  PUBLIC_TAGS.trainers,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase.rpc('public_trainers');
    if (error) {
      log.error('public_trainers failed', { code: error.code });
      throw new Error('public_trainers failed');
    }
    const rows: PublicTrainer[] = [];
    for (const r of data) {
      // القاعدة تضمن اكتمال الملف؛ هذا فحص نوع لا تصفية أمان.
      if (r.bio && r.avatar_url) {
        rows.push({
          displayName: r.display_name,
          bio: r.bio,
          specialties: r.specialties,
          yearsExperience: r.years_experience,
          avatarUrl: r.avatar_url,
          domains: r.domains,
        });
      }
    }
    return rows;
  },
  null,
);

export const getPublicTrainers = cache(load);

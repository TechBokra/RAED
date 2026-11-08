import 'server-only';

import { cache } from 'react';

import { type AdStatus, adStatus } from '@/lib/ads/placements';
import { type AdStatRow, type AdTotals, summarizeAdStats } from '@/lib/ads/stats';
import { log } from '@/lib/log';
import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { createPublicSupabase } from '@/lib/supabase/public';
import { createServerSupabase } from '@/lib/supabase/server';

import { isSectionEnabled } from './site-sections';

export type PublicAd = {
  id: string;
  title: string;
  advertiserName: string | null;
  imageUrl: string;
  imageUrlMobile: string | null;
  hasLink: boolean;
  isInternal: boolean;
};

function loadAds(placement: string) {
  return cachedPublic<PublicAd[]>(
    ['ads', placement],
    PUBLIC_TAGS.ads,
    async () => {
      const supabase = createPublicSupabase();
      if (!supabase) throw new Error('supabase env missing');
      const { data, error } = await supabase
        .from('ads')
        .select('id, title, advertiser_name, image_url, image_url_mobile, link_url, sort_order')
        .contains('placements', [placement])
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(5);
      if (error) throw new Error(`ads: ${error.code}`);
      return data.map((a) => ({
        id: a.id,
        title: a.title,
        advertiserName: a.advertiser_name,
        imageUrl: a.image_url,
        imageUrlMobile: a.image_url_mobile,
        hasLink: a.link_url !== null,
        isInternal: a.link_url === null || a.link_url.startsWith('/'),
      }));
    },
    [],
  )();
}

/**
 * إعلانات خانة ما الظاهرة الآن (مخزَّنة مؤقتًا بحد أقصى خمس دقائق، فتحترم النوافذ الزمنية). تُرجع [] (فتُرسَم لا شيء)
 * إن أُغلق مفتاح الإعلانات العام أو تعذّرت القراءة. سياسة القاعدة تُرجع الشغّال وضمن نافذته فقط.
 */
export const getAdsForPlacement = cache(async (placement: string): Promise<PublicAd[]> => {
  if (!(await isSectionEnabled('ads.enabled'))) return [];
  return loadAds(placement);
});

export type AdminAd = {
  id: string;
  title: string;
  advertiserName: string | null;
  imageUrl: string;
  imageUrlMobile: string | null;
  linkUrl: string | null;
  placements: string[];
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  sortOrder: number;
  clickCount: number;
  status: AdStatus;
};

/** كل الإعلانات للإدارة (بكل حالاتها) مع حالة كل منها الآن. */
export async function getAdminAds(now: Date): Promise<AdminAd[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('ads')
    .select(
      'id, title, advertiser_name, image_url, image_url_mobile, link_url, placements, starts_at, ends_at, is_active, sort_order, click_count',
    )
    .order('created_at', { ascending: false });
  if (error) {
    log.error('getAdminAds failed', { code: error.code });
    return null;
  }
  return data.map((a) => ({
    id: a.id,
    title: a.title,
    advertiserName: a.advertiser_name,
    imageUrl: a.image_url,
    imageUrlMobile: a.image_url_mobile,
    linkUrl: a.link_url,
    placements: a.placements,
    startsAt: a.starts_at,
    endsAt: a.ends_at,
    isActive: a.is_active,
    sortOrder: a.sort_order,
    clickCount: a.click_count,
    status: adStatus({ isActive: a.is_active, startsAt: a.starts_at, endsAt: a.ends_at }, now),
  }));
}

/**
 * يعدّ نقرة ويُرجع رابط الهدف من القاعدة. الزائر يرسل المعرّف فقط، وإعلان غير شغّال (أو خارج نافذته) يرجع null.
 * استثناء مقصود من قراءة-فقط: الكتابة الوحيدة هنا عدّاد عبر دالة آمنة، ولا تُكشف كإجراء خادم.
 */
export async function registerAdClick(id: string, placement?: string): Promise<string | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('register_ad_click', {
    p_ad: id,
    ...(placement ? { p_placement: placement } : {}),
  });
  if (error) {
    log.error('register_ad_click failed', { code: error.code });
    return null;
  }
  return typeof data === 'string' && data.trim() !== '' ? data.trim() : null;
}

/**
 * يعدّ ظهورًا واحدًا لإعلان في خانة. الدالة في القاعدة تتجاهل ما ليس شغّالًا أو ليس من خانات الإعلان،
 * فالفشل هنا صامت (لا يستحق إزعاج الزائر): نسجّل الرمز فقط.
 */
export async function registerAdView(id: string, placement: string): Promise<void> {
  const supabase = await createServerSupabase();
  if (!supabase) return;
  const { error } = await supabase.rpc('register_ad_view', { p_ad: id, p_placement: placement });
  if (error) log.error('register_ad_view failed', { code: error.code });
}

const STATS_DAYS = 30;

/** إحصاءات آخر 30 يومًا لكل إعلان (المفتاح '*' = الإجمالي). null عند تعذّر القراءة. الصلاحية من سياسة القاعدة. */
export async function getAdStats(now: Date): Promise<Map<string, AdTotals> | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const since = new Date(now.getTime() - (STATS_DAYS - 1) * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('ad_stats_daily')
    .select('ad_id, day, placement, impressions, clicks')
    .gte('day', since)
    .limit(5000);
  if (error) {
    log.error('getAdStats failed', { code: error.code });
    return null;
  }
  const rows: AdStatRow[] = data.map((r) => ({
    adId: r.ad_id,
    day: r.day,
    placement: r.placement,
    impressions: r.impressions,
    clicks: r.clicks,
  }));
  return summarizeAdStats(rows, now.toISOString().slice(0, 10));
}

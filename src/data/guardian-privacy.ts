import 'server-only';

import { log } from '@/lib/log';
import type { DataRequestKind, DataRequestStatus } from '@/lib/privacy/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

export type ConsentRow = { kind: string; version: string; acceptedAt: string };
export type OwnDataRequest = {
  id: string;
  kind: DataRequestKind;
  status: DataRequestStatus;
  childName: string | null;
  note: string | null;
  reviewNote: string | null;
  createdAt: string;
  handledAt: string | null;
};
export type PrivacyOverview = {
  consents: ConsentRow[];
  requests: OwnDataRequest[];
  children: { id: string; fullName: string }[];
};

/** سجل موافقات الولي وطلبات بياناته وأبناؤه (RLS تقصرها عليه). null = تعذّر التحميل. */
export async function getPrivacyOverview(): Promise<PrivacyOverview | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [consents, requests, kids] = await Promise.all([
    supabase
      .from('guardian_consents')
      .select('kind, version, accepted_at')
      .order('accepted_at', { ascending: false }),
    supabase
      .from('data_requests')
      .select(
        'id, kind, status, note, review_note, created_at, handled_at, child_profiles(full_name)',
      )
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('child_profiles')
      .select('id, full_name')
      .is('archived_at', null)
      .order('full_name'),
  ]);
  if (consents.error || requests.error || kids.error) {
    log.error('getPrivacyOverview failed', {
      code: consents.error?.code ?? requests.error?.code ?? kids.error?.code,
    });
    return null;
  }

  return {
    consents: consents.data.map((c) => ({
      kind: c.kind,
      version: c.version,
      acceptedAt: c.accepted_at,
    })),
    requests: requests.data.map((r) => ({
      id: r.id,
      kind: r.kind as DataRequestKind,
      status: r.status as DataRequestStatus,
      childName: r.child_profiles?.full_name ?? null,
      note: r.note,
      reviewNote: r.review_note,
      createdAt: r.created_at,
      handledAt: r.handled_at,
    })),
    children: kids.data.map((c) => ({ id: c.id, fullName: c.full_name })),
  };
}

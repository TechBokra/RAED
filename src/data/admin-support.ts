import 'server-only';

import { sortIncidents } from '@/lib/session-support/policy';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

type ChangeStatus = Database['public']['Enums']['change_request_status'];
type IncidentCategory = Database['public']['Enums']['incident_category'];
type IncidentSeverity = Database['public']['Enums']['incident_severity'];
type IncidentStatus = Database['public']['Enums']['incident_status'];
type ReferralLevel = Database['public']['Enums']['referral_level'];

export type AdminChangeRequest = {
  id: string;
  status: ChangeStatus;
  requesterRole: string;
  childName: string;
  sessionPosition: number;
  currentAt: string | null;
  proposedAt: string;
  reason: string;
  adminNote: string | null;
  createdAt: string;
};

/** طلبات تغيير المواعيد: المعلّقة أولًا (الأقدم فالأحدث) ثم المقرَّرة حديثًا. */
export async function getAdminChangeRequests(limit = 100): Promise<AdminChangeRequest[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('session_change_requests')
    .select(
      'id, status, requester_role, proposed_at, reason, admin_note, created_at, sessions(position, scheduled_at, enrollments(child_profiles(full_name)))',
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return null;

  const rows = data.map((r) => ({
    id: r.id,
    status: r.status,
    requesterRole: r.requester_role,
    childName: r.sessions?.enrollments?.child_profiles?.full_name ?? '',
    sessionPosition: r.sessions?.position ?? 0,
    currentAt: r.sessions?.scheduled_at ?? null,
    proposedAt: r.proposed_at,
    reason: r.reason,
    adminNote: r.admin_note,
    createdAt: r.created_at,
  }));
  const rank = (s: ChangeStatus) => (s === 'pending' ? 0 : 1);
  return rows.sort((a, b) =>
    rank(a.status) !== rank(b.status)
      ? rank(a.status) - rank(b.status)
      : a.status === 'pending'
        ? a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt),
  );
}

export type AdminIncident = {
  id: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  reporterRole: string;
  childName: string;
  sessionPosition: number;
  sessionAt: string | null;
  description: string;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  referralLevel: ReferralLevel | null;
  referralNote: string | null;
  triagedAt: string | null;
  triagedByName: string | null;
  handlerName: string | null;
  guardianInformedAt: string | null;
};

/** البلاغات: المفتوحة العاجلة أولًا ثم المفتوحة ثم قيد المتابعة ثم المحلولة. */
export async function getAdminIncidents(limit = 200): Promise<AdminIncident[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('session_incidents')
    .select(
      'id, category, severity, status, reporter_role, description, resolution_note, created_at, resolved_at, referral_level, referral_note, triaged_at, guardian_informed_at, triager:user_profiles!session_incidents_triaged_by_fkey(full_name), handler:user_profiles!session_incidents_handler_id_fkey(full_name), sessions(position, scheduled_at), child_profiles(full_name)',
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return null;

  return sortIncidents(
    data.map((r) => ({
      id: r.id,
      category: r.category,
      severity: r.severity,
      status: r.status,
      reporterRole: r.reporter_role,
      childName: r.child_profiles?.full_name ?? '',
      sessionPosition: r.sessions?.position ?? 0,
      sessionAt: r.sessions?.scheduled_at ?? null,
      description: r.description,
      resolutionNote: r.resolution_note,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at,
      referralLevel: r.referral_level,
      referralNote: r.referral_note,
      triagedAt: r.triaged_at,
      triagedByName: r.triager?.full_name ?? null,
      handlerName: r.handler?.full_name ?? null,
      guardianInformedAt: r.guardian_informed_at,
    })),
  );
}

export type SupportCounts = {
  pendingChanges: number;
  openIncidents: number;
  urgentIncidents: number;
};

/** أعداد للوحة النظرة العامة. null عند أي فشل (لا نعرض عدّادًا ناقصًا). */
export async function getSupportCounts(): Promise<SupportCounts | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const head = { count: 'exact', head: true } as const;
  const [changes, open, urgent] = await Promise.all([
    supabase.from('session_change_requests').select('id', head).eq('status', 'pending'),
    supabase.from('session_incidents').select('id', head).neq('status', 'resolved'),
    supabase
      .from('session_incidents')
      .select('id', head)
      .neq('status', 'resolved')
      .eq('severity', 'urgent'),
  ]);
  if (changes.error || open.error || urgent.error) return null;
  return {
    pendingChanges: changes.count ?? 0,
    openIncidents: open.count ?? 0,
    urgentIncidents: urgent.count ?? 0,
  };
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { joinSessionAction } from '@/actions/session-join';
import { getSessionRecordingState } from '@/data/sessions/recording';
import { getSessionJoinView, isDailyConfigured } from '@/data/sessions/session-join';
import { homePathForRole } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { recordingNotice } from '@/lib/recording/policy';

export const metadata: Metadata = { title: 'الجلسة | رائد' };

const ERRORS: Record<string, string> = {
  window: 'الغرفة غير مفتوحة الآن.',
  room: 'تعذّر فتح الغرفة. حاول بعد لحظات، وإن تكرر تواصل مع الدعم.',
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string }> };

const PRESENCE_NOTES = {
  guardian: 'يحق لك الحضور مع طفلك متى شعرت بالحاجة، وعلى المدرب قبول ذلك ومراعاته.',
  student: 'قد ينضم إليك ولي أمرك في أي وقت، وقد يحضر مشرف من رائد لبعض الوقت لأغراض الجودة.',
  instructor:
    'لولي الأمر حق الحضور مع الطفل متى شاء، ولمشرفي الجودة والإدارة حق الحضور ولو لبعض الوقت. رحّب بذلك وراعِه.',
} as const;

function presenceNote(role: keyof typeof PRESENCE_NOTES): string {
  return PRESENCE_NOTES[role];
}

export default async function SessionPage({ params, searchParams }: Props) {
  const profile = await requireUser();
  const [{ id }, { e }] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const view = await getSessionJoinView(id);
  if (!view) notFound();

  const home = homePathForRole(profile.role);
  const { config: recCfg, recorded } = await getSessionRecordingState(view.id);

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <main className="mx-auto max-w-md space-y-6 px-4 py-12">
        <h1 className="text-2xl font-bold">
          الجلسة <span className="tabular-nums">{view.position}</span>
        </h1>
        <p className="text-raed-green/70">
          {formatCairoDateTime(view.scheduledAt)} · بتوقيت القاهرة
        </p>

        {e && ERRORS[e] ? (
          <p role="alert" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
            {ERRORS[e]}
          </p>
        ) : null}

        {view.window.state === 'too_early' ? (
          <p role="status" className="rounded-2xl bg-white px-5 py-4">
            الغرفة تُفتح قبل الموعد بعشر دقائق، أي الساعة{' '}
            {formatCairoDateTime(view.window.opensAt.toISOString())}. حدّث الصفحة حينها.
          </p>
        ) : null}

        {view.window.state === 'closed' ? (
          <p role="status" className="rounded-2xl bg-white px-5 py-4">
            انتهى وقت هذه الجلسة.
          </p>
        ) : null}

        {view.window.state === 'open' ? (
          isDailyConfigured() ? (
            <form action={joinSessionAction}>
              <input type="hidden" name="sessionId" value={view.id} />
              <button
                type="submit"
                className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-raed-green hover:bg-raed-orange/90"
              >
                {view.role === 'instructor' ? 'بدء الجلسة' : 'انضمام للجلسة'}
              </button>
              <p className="mt-3 text-xs text-raed-green/70">
                {recorded
                  ? `الغرفة خاصة. ${recordingNotice(recCfg.retentionDays)}`
                  : 'الغرفة خاصة، والجلسة غير مسجّلة.'}{' '}
                لا تشارك رابط الدخول مع أحد.
              </p>
              <p className="mt-2 text-xs text-raed-green/70">{presenceNote(view.role)}</p>
            </form>
          ) : (
            <p role="status" className="rounded-2xl bg-white px-5 py-4">
              غرف الفيديو غير مفعّلة بعد. سنُعلمك فور جاهزيتها.
            </p>
          )
        ) : null}

        <p className="text-sm">
          <Link href={home} className="font-bold text-raed-orange-deep hover:underline">
            رجوع للوحتي
          </Link>
        </p>
      </main>
    </div>
  );
}

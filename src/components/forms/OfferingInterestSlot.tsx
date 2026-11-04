'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { expressInterestAction } from '@/actions/offerings';
import { OfferingInterestForm } from '@/components/forms/OfferingInterestForm';
import type { OfferingViewer } from '@/data/offerings';

type Viewer = OfferingViewer;

// طلب واحد مشترك بين كل بطاقات الصفحة، لا طلب لكل بطاقة.
let pending: Promise<Viewer> | null = null;

function hasSessionCookie(): boolean {
  return document.cookie.split(';').some((c) => {
    const name = c.trim().split('=')[0] ?? '';
    return name.startsWith('sb-') && name.includes('-auth-token');
  });
}

function loadViewer(): Promise<Viewer> {
  if (!hasSessionCookie()) return Promise.resolve({ kind: 'anonymous' });
  pending ??= fetch('/api/offering-viewer', { credentials: 'same-origin' })
    .then((r) => (r.ok ? (r.json() as Promise<Viewer>) : ({ kind: 'anonymous' } as Viewer)))
    .catch(() => ({ kind: 'anonymous' }) as Viewer);
  return pending;
}

/**
 * ذيل بطاقة الورشة. يُرسَم للزائر المجهول (الغالبية) من الصفحة الساكنة مباشرة،
 * ولا يتغير إلا إن كان للمشاهد جلسة، فتبقى الصفحة نفسها قابلة للتخزين المؤقت.
 */
export function OfferingInterestSlot({ offeringId }: { offeringId: string }) {
  const [viewer, setViewer] = useState<Viewer>({ kind: 'anonymous' });

  useEffect(() => {
    let alive = true;
    void loadViewer().then((v) => {
      if (alive) setViewer(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (viewer.kind === 'guardian') {
    return (
      <OfferingInterestForm
        action={expressInterestAction}
        offeringId={offeringId}
        kids={viewer.children}
      />
    );
  }
  if (viewer.kind === 'other') {
    return <p className="text-sm text-raed-green/70">تسجيل الاهتمام متاح لأولياء الأمور.</p>;
  }
  return (
    <p className="text-sm">
      <Link
        href={`/login?next=${encodeURIComponent('/workshops')}`}
        className="font-bold text-raed-orange hover:underline"
      >
        سجّل الدخول
      </Link>{' '}
      كولي أمر لتسجيل اهتمامك، أو{' '}
      <Link href="/signup" className="font-bold text-raed-orange hover:underline">
        أنشئ حسابًا
      </Link>
      .
    </p>
  );
}

'use client';

import { useEffect, useState } from 'react';

import type { OfferingViewer } from '@/data/commerce/offerings';

// طلب واحد مشترك بين كل بطاقات الصفحة، لا طلب لكل بطاقة.
let pending: Promise<OfferingViewer> | null = null;

function hasSessionCookie(): boolean {
  return document.cookie.split(';').some((c) => {
    const name = c.trim().split('=')[0] ?? '';
    return name.startsWith('sb-') && name.includes('-auth-token');
  });
}

function loadViewer(): Promise<OfferingViewer> {
  if (!hasSessionCookie()) return Promise.resolve({ kind: 'anonymous' });
  pending ??= fetch('/api/offering-viewer', { credentials: 'same-origin' })
    .then((r) =>
      r.ok ? (r.json() as Promise<OfferingViewer>) : ({ kind: 'anonymous' } as OfferingViewer),
    )
    .catch(() => ({ kind: 'anonymous' }) as OfferingViewer);
  return pending;
}

/** من يشاهد الصفحة (زائر افتراضيًا حتى يصل الرد، ولا طلب أصلًا بلا جلسة). */
export function useOfferingViewer(): OfferingViewer {
  const [viewer, setViewer] = useState<OfferingViewer>({ kind: 'anonymous' });
  useEffect(() => {
    let alive = true;
    void loadViewer().then((v) => {
      if (alive) setViewer(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  return viewer;
}

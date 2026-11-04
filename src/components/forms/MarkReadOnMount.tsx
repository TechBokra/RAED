'use client';

import { useEffect } from 'react';

/** يستدعي إجراء «تعليم كمقروء» مرة واحدة عند فتح الصفحة. لا يعرض شيئًا. */
export function MarkReadOnMount({ action }: { action: () => Promise<void> }) {
  useEffect(() => {
    void action();
  }, [action]);
  return null;
}

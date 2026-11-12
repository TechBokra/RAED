import type { Metadata } from 'next';
import Link from 'next/link';

import { cardClass } from '@/components/ui/styles';
import { getTeenPrivacyConfig } from '@/data/student/teen-privacy';
import { teenNoticeForTeen } from '@/lib/privacy/teen-policy';

export const metadata: Metadata = { title: 'ما الذي يراه ولي أمرك | رائد' };

/** شفافية للمراهق: ما يظهر لولي الأمر وما لا يظهر. النص من سياسة واحدة تُضبط من لوحة التحكم. */
export default async function StudentPrivacyPage() {
  const notice = teenNoticeForTeen(await getTeenPrivacyConfig());

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← اليوم
        </Link>
        <h1 className="mt-2 text-2xl font-bold">ما الذي يراه ولي أمرك؟</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          نريدك أن تعرف بوضوح، حتى تكون مرتاحًا وأنت تجيب.
        </p>
      </div>

      <section className={cardClass} aria-label="ما يراه">
        <h2 className="mb-2 font-bold">يراه ولي أمرك</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {notice.sees.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>

      {notice.hidden.length > 0 ? (
        <section className={cardClass} aria-label="ما لا يراه">
          <h2 className="mb-2 font-bold">لا يراه ولي أمرك</h2>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            {notice.hidden.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="rounded-xl bg-white px-4 py-3 text-sm">{notice.safety}</p>
    </div>
  );
}

import { Card } from '@/components/ui/Card';

export interface InviteFriendCardProps {
  code: string;
  /** عدد من سجّلوا بالكود. */
  invited: number;
  /** أصل الموقع (https://النطاق)، أو undefined فيُعرض الكود وحده. */
  origin: string | undefined;
}

/** كود دعوة صديق: يُعرض ويُشارَك (واتساب برابط جاهز) بلا مكافأة موعودة. */
export function InviteFriendCard({ code, invited, origin }: InviteFriendCardProps) {
  const link = origin ? `${origin}/signup?ref=${code}` : null;
  const message = link
    ? `أنصحك برائد: جلسة أسبوعية لطفلك مع مدرب معتمد. سجّل من هنا: ${link}`
    : null;
  return (
    <Card labelledBy="invite-title">
      <h2 id="invite-title" className="text-lg font-bold">
        ادعُ صديقًا
      </h2>
      <p className="mt-1 text-sm leading-7 text-raed-green/80">
        شارك كودك مع أسرة تعرفها. حين تسجّل به نُسجّل أنك من دعاها.
      </p>
      <p className="mt-4 text-sm font-semibold">كودك</p>
      <p
        dir="ltr"
        className="mt-1 inline-block rounded-xl bg-raed-sand/60 px-4 py-2 text-xl font-bold tracking-widest select-all"
      >
        {code}
      </p>
      {link ? (
        <p className="mt-3 text-xs break-all text-raed-green/70" dir="ltr">
          {link}
        </p>
      ) : null}
      {message ? (
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-(--tap-min) items-center rounded-xl border border-raed-green/30 px-4 text-sm font-semibold hover:bg-raed-sand/50"
        >
          شارك عبر واتساب
        </a>
      ) : null}
      <p className="mt-4 text-sm">
        {invited === 0
          ? 'لم يسجّل أحد بكودك بعد.'
          : invited === 1
            ? 'سجّلت أسرة واحدة بكودك.'
            : `سجّلت ${invited.toLocaleString('ar-EG')} أسر بكودك.`}
      </p>
    </Card>
  );
}

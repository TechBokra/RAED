import { getSupportEmail } from '@/lib/support';

export default function HomePage() {
  const supportEmail = getSupportEmail();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-5xl font-bold">رائد</h1>
      <p className="text-xl">منصة عربية للتدريب الشخصي للأطفال والمراهقين.</p>
      <p className="text-base opacity-80">الموقع قيد التجهيز. سيُعلن عن الإطلاق قريبًا.</p>
      {supportEmail ? (
        <p className="text-base">
          للتواصل:{' '}
          <a className="underline" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>
        </p>
      ) : null}
    </main>
  );
}

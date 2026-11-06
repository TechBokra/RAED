/** بطاقة رقم واحد في لوحات الإدارة. */
export function StatCard({
  label,
  value,
  note,
}: {
  label: string;
  value: number | string;
  note?: string;
}) {
  return (
    <div className="rounded-2xl border border-raed-green/10 bg-white p-5">
      <p className="text-sm text-raed-green/70">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {note ? <p className="mt-1 text-xs text-raed-green/70">{note}</p> : null}
    </div>
  );
}

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center py-16"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-raed-orange/20 border-t-raed-orange" />
        <span className="text-sm font-medium text-raed-green/70">جارٍ التحميل...</span>
      </div>
    </div>
  );
}

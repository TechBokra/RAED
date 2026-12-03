import { Video } from 'lucide-react';

export interface JoinSessionButtonProps {
  className?: string;
  size?: 'sm' | 'md';
}

/**
 * زر «بدء الجلسة» للوحة تحكم المدرب.
 * معطّل دائمًا في النسخة الحالية مع نص صريح: «الغرفة تُفتح قبل الموعد».
 */
export function JoinSessionButton({ className = '', size = 'md' }: JoinSessionButtonProps) {
  const sizeClasses = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';

  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      title="الغرفة تُفتح قبل الموعد"
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-raed-green/30 text-white/90 cursor-not-allowed font-medium transition-colors shadow-none select-none ${sizeClasses} ${className}`}
    >
      <Video className="h-4 w-4 shrink-0 text-white/80" aria-hidden="true" />
      <span>الغرفة تُفتح قبل الموعد</span>
    </button>
  );
}

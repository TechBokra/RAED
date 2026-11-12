import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ink';

/**
 * ألوان الأزرار مختارة بتباين ≥ 4.5:1 (WCAG AA): الأخضر الداكن على البرتقالي 4.66:1.
 * الأبيض على البرتقالي 2.61:1 فلا يُستعمل للنص الصغير (انظر ADR 0021).
 */
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-raed-orange text-raed-green hover:bg-raed-orange/90',
  secondary: 'border border-raed-green/30 bg-white text-raed-green hover:bg-raed-sand/50',
  ink: 'bg-raed-green text-white hover:bg-raed-green-light',
};

function classes(variant: ButtonVariant, block: boolean): string {
  return [
    'inline-flex min-h-(--tap-min) items-center justify-center gap-2 rounded-xl px-6',
    'text-(length:--btn-text) font-bold transition',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-raed-green',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant],
    block ? 'w-full' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  variant?: ButtonVariant;
  block?: boolean;
}

/** `type` الافتراضي «button» كي لا يرسل زر عرضي نموذجًا بالخطأ؛ أعطِ `type="submit"` صراحةً. */
export function Button({
  variant = 'primary',
  block = false,
  type = 'button',
  ...rest
}: ButtonProps) {
  return <button type={type} className={classes(variant, block)} {...rest} />;
}

export interface LinkButtonProps {
  href: string;
  variant?: ButtonVariant;
  block?: boolean;
  children: ReactNode;
}

/** رابط بمظهر زر (التنقل ليس إجراءً، فيبقى `<a>` لا `<button>`). */
export function LinkButton({
  href,
  variant = 'primary',
  block = false,
  children,
}: LinkButtonProps) {
  return (
    <Link href={href} className={classes(variant, block)}>
      {children}
    </Link>
  );
}

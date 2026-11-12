import type { ReactNode } from 'react';

export type CardTone = 'plain' | 'warm' | 'ink';

const TONES: Record<CardTone, string> = {
  plain: 'border-raed-green/10 bg-white',
  warm: 'border-raed-orange/30 bg-raed-orange-light',
  ink: 'border-raed-green bg-raed-green text-white',
};

export interface CardProps {
  as?: 'section' | 'div' | 'article';
  tone?: CardTone;
  /** معرّف العنوان الذي يسمّي القسم لقارئ الشاشة. */
  labelledBy?: string;
  className?: string;
  children: ReactNode;
}

/**
 * البطاقة الأساس لكل الأدوار. نصف القطر من `--card-radius` فيتغيّر مع ثيم الصفحة (طفل/مراهق/بالغ)
 * دون أن تعرف البطاقة أي ثيم هي فيه.
 */
export function Card({
  as: Tag = 'section',
  tone = 'plain',
  labelledBy,
  className,
  children,
}: CardProps) {
  return (
    <Tag
      {...(labelledBy ? { 'aria-labelledby': labelledBy } : {})}
      className={`rounded-(--card-radius) border p-6 shadow-xs md:p-8 ${TONES[tone]}${
        className ? ` ${className}` : ''
      }`}
    >
      {children}
    </Tag>
  );
}

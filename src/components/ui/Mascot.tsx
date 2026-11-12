/**
 * «بوصلة»: الشخصية المرافقة للطفل (ADR 0021).
 *
 * رسم SVG أصلي مؤقت (بوصلة بوجه ودودة: محايدة الجنس، لا تحمل ملامح عِرق، وتشير إلى معنى «الرائد» والرحلة).
 * يُستبدل رسمها بتصميم الرسام النهائي دون أن يتغيّر أي مستهلك: الواجهة العامة (`pose`, `size`, `label`)
 * هي العقد الثابت، وداخل هذا الملف وحده تعيش التفاصيل. ممنوع استعمال صور مولَّدة بالذكاء الاصطناعي هنا.
 *
 * الإتاحة: الشخصية زخرفية افتراضيًا (`aria-hidden`)؛ أعطِها `label` فقط إن حملت معنى لا يقوله النص المجاور.
 */

export type MascotPose = 'welcome' | 'point' | 'celebrate' | 'think' | 'rest';
export type MascotSize = 'sm' | 'md' | 'lg';

export interface MascotProps {
  pose?: MascotPose;
  size?: MascotSize;
  /** وصف نصي للقارئ الشاشي. غيابه = زخرفة مخفية عنه. */
  label?: string;
  className?: string;
}

const PX: Record<MascotSize, number> = { sm: 64, md: 112, lg: 168 };

/** ألوان الرسم: من هوية رائد (الشعار). مُجمَّعة هنا لأن الرسم يُعاد تلوينه كاملًا عند استبداله. */
const INK = '#0f3d2e';
const DIAL = '#faf8f5';
const ORANGE = '#e8892b';
const CHEEK = '#f6b985';

type Arm = { path: string; hand: readonly [number, number] };

const ARM_L_DOWN: Arm = { path: 'M31 86 Q20 100 25 114', hand: [25, 115] };
const ARM_R_DOWN: Arm = { path: 'M129 86 Q140 100 135 114', hand: [135, 115] };

const ARMS: Record<MascotPose, { l: Arm; r: Arm }> = {
  welcome: { l: ARM_L_DOWN, r: { path: 'M129 84 Q148 74 146 52', hand: [146, 47] } },
  point: { l: ARM_L_DOWN, r: { path: 'M129 88 Q140 92 146 84', hand: [148, 82] } },
  celebrate: {
    l: { path: 'M31 84 Q12 74 14 52', hand: [14, 47] },
    r: { path: 'M129 84 Q148 74 146 52', hand: [146, 47] },
  },
  think: { l: ARM_L_DOWN, r: { path: 'M129 88 Q152 80 141 60', hand: [139, 56] } },
  rest: { l: ARM_L_DOWN, r: ARM_R_DOWN },
};

function Eyes({ pose }: { pose: MascotPose }) {
  if (pose === 'celebrate') {
    return (
      <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round">
        <path d="M59 80 Q66 68 73 80" />
        <path d="M87 80 Q94 68 101 80" />
      </g>
    );
  }
  if (pose === 'rest') {
    return (
      <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round">
        <path d="M59 76 Q66 84 73 76" />
        <path d="M87 76 Q94 84 101 76" />
      </g>
    );
  }
  if (pose === 'think') {
    return (
      <g>
        <ellipse cx="66" cy="76" rx="8" ry="9" fill="#fff" stroke={INK} strokeWidth="2.5" />
        <ellipse cx="94" cy="76" rx="8" ry="9" fill="#fff" stroke={INK} strokeWidth="2.5" />
        <circle cx="69" cy="72" r="4.5" fill={INK} />
        <circle cx="97" cy="72" r="4.5" fill={INK} />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx="66" cy="76" rx="6" ry="7.5" fill={INK} />
      <ellipse cx="94" cy="76" rx="6" ry="7.5" fill={INK} />
      <circle cx="68" cy="73" r="2.2" fill="#fff" />
      <circle cx="96" cy="73" r="2.2" fill="#fff" />
    </g>
  );
}

function Mouth({ pose }: { pose: MascotPose }) {
  if (pose === 'celebrate') {
    return (
      <g>
        <path d="M67 89 Q80 111 93 89 Z" fill={INK} />
        <ellipse cx="80" cy="97" rx="6" ry="3.5" fill={ORANGE} />
      </g>
    );
  }
  if (pose === 'think') {
    return (
      <path d="M72 95 L88 95" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
    );
  }
  return (
    <path
      d="M70 91 Q80 101 90 91"
      fill="none"
      stroke={INK}
      strokeWidth="3.5"
      strokeLinecap="round"
    />
  );
}

function Extras({ pose }: { pose: MascotPose }) {
  if (pose === 'celebrate') {
    return (
      <g fill={ORANGE}>
        <path d="M34 24 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" />
        <path d="M128 18 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5 -6.5 -6.5 -2.5 6.5 -2.5 z" />
        <path d="M100 6 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" />
      </g>
    );
  }
  if (pose === 'think') {
    return (
      <g fill={INK} opacity="0.35">
        <circle cx="30" cy="40" r="3" />
        <circle cx="21" cy="28" r="4.2" />
        <circle cx="12" cy="13" r="5.4" />
      </g>
    );
  }
  if (pose === 'rest') {
    return (
      <g fill="none" stroke={ORANGE} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M118 36 h14 l-14 16 h14" />
        <path d="M140 14 h9 l-9 10 h9" />
      </g>
    );
  }
  return null;
}

export function Mascot({ pose = 'welcome', size = 'md', label, className }: MascotProps) {
  const px = PX[size];
  const arms = ARMS[pose];
  const a11y = label
    ? ({ role: 'img', 'aria-label': label } as const)
    : ({ 'aria-hidden': true } as const);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 160 160"
      width={px}
      height={px}
      focusable="false"
      data-mascot-pose={pose}
      {...(className ? { className } : {})}
      {...a11y}
    >
      <ellipse cx="80" cy="152" rx="34" ry="5" fill={INK} opacity="0.12" />

      {/* الأذرع خلف الجسم */}
      <g fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round">
        <path d={arms.l.path} />
        <path d={arms.r.path} />
      </g>
      <circle cx={arms.l.hand[0]} cy={arms.l.hand[1]} r="7.5" fill={ORANGE} />
      <circle cx={arms.r.hand[0]} cy={arms.r.hand[1]} r="7.5" fill={ORANGE} />

      {/* الحذاء */}
      <ellipse cx="62" cy="138" rx="14" ry="8" fill={ORANGE} />
      <ellipse cx="98" cy="138" rx="14" ry="8" fill={ORANGE} />
      <path
        d="M50 141 h24 M86 141 h24"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.8"
      />

      {/* مؤشر الشمال: يعمل «خصلة» فوق الرأس */}
      <path d="M80 10 L90 32 L70 32 Z" fill={ORANGE} />

      {/* جسم البوصلة: حلقة ثم قرص */}
      <circle cx="80" cy="82" r="52" fill={INK} />
      <circle cx="80" cy="82" r="44" fill={DIAL} />
      <g stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity="0.22">
        <path d="M80 41 v6" />
        <path d="M80 117 v6" />
        <path d="M39 82 h6" />
        <path d="M115 82 h6" />
      </g>

      {/* إبرة البوصلة: تُعرّف الشخصية ببوصلة لا بساعة */}
      <path d="M80 46 L85.5 56 L74.5 56 Z" fill={ORANGE} />
      <path d="M80 66 L85.5 56 L74.5 56 Z" fill={INK} />

      <ellipse cx="53" cy="92" rx="7.5" ry="4.8" fill={CHEEK} opacity="0.85" />
      <ellipse cx="107" cy="92" rx="7.5" ry="4.8" fill={CHEEK} opacity="0.85" />
      <Eyes pose={pose} />
      <Mouth pose={pose} />
      <Extras pose={pose} />
    </svg>
  );
}

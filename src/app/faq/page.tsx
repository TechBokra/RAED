import type { Metadata } from 'next';

import { FaqClient } from './FaqClient';

export const metadata: Metadata = {
  title: 'الأسئلة الشائعة | رائد',
  description:
    'إجابات عن الفئات العمرية، مدة الجلسة، إعادة الجدولة، خصوصية الطفل، وطرق الاشتراك في رائد.',
};

export default function FaqPage() {
  return <FaqClient />;
}

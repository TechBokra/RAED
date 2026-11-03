import { redirect } from 'next/navigation';

/** إشعارات القاعدة تشير إلى هذا المسار؛ قائمة الجلسات هي لوحة المدرب. */
export default function InstructorSessionsIndex() {
  redirect('/instructor');
}

import type { MetadataRoute } from 'next';

/**
 * بيان تطبيق الويب: يتيح «إضافة إلى الشاشة الرئيسية» بهوية رائد.
 * لا Service Worker عمدًا: لا تخزين دون اتصال لصفحات فيها بيانات أطفال وأولياء أمور.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'رائد — منهجية التدريب والتنمية',
    short_name: 'رائد',
    description: 'تدريب شخصي للأطفال والمراهقين من ٦ إلى ١٨ سنة، بجلسة فردية أسبوعية وتحدٍّ يومي.',
    lang: 'ar',
    dir: 'rtl',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#faf8f5',
    theme_color: '#0f3d2e',
    icons: [
      { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}

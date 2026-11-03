import { Compass, Shield, Mail } from 'lucide-react';

interface FooterProps {
  supportEmail: string | null;
}

export function Footer({ supportEmail }: FooterProps) {
  return (
    <footer id="footer" className="bg-[#0f3d2e] text-white pt-14 pb-12 border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-12 border-b border-white/10">
          {/* Brand Col */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#e8892b]">
                <Compass className="h-5 w-5" />
              </div>
              <span className="text-2xl font-bold tracking-tight">رائد</span>
            </div>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-sm">
              منهجية رائد للتدريب والتنمية — منظومة تربوية متكاملة لبناء شخصية متوازنة وقوية وملهمة
              للأطفال والمراهقين في العالم العربي.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#e8892b] font-medium pt-1">
              <Shield className="h-4 w-4" />
              <span>حماية خصوصية وبيانات الأطفال والمراهقين التزام مطلق</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-sm font-bold text-[#e8892b]">أقسام المنهجية</h4>
            <ul className="space-y-2 text-xs text-white/75">
              <li>
                <a href="#foundations" className="hover:text-white transition-colors">
                  الأسس والرؤية والرسالة
                </a>
              </li>
              <li>
                <a href="#pillars" className="hover:text-white transition-colors">
                  المحاور الأساسية للتنمية (الركائز الخمس)
                </a>
              </li>
              <li>
                <a href="#assessment" className="hover:text-white transition-colors">
                  رحلة التقييم المبدئي
                </a>
              </li>
              <li>
                <a href="#dual-interaction" className="hover:text-white transition-colors">
                  منهجية التفاعل المزدوج (المدرب + البوت)
                </a>
              </li>
              <li>
                <a href="#coaches" className="hover:text-white transition-colors">
                  معايير اختيار وتدريب المدربين
                </a>
              </li>
              <li>
                <a href="#expansion" className="hover:text-white transition-colors">
                  الشراكات والتوسع المؤسسي
                </a>
              </li>
            </ul>
          </div>

          {/* Contact & Support */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-sm font-bold text-[#e8892b]">التواصل والشراكات</h4>
            <p className="text-xs text-white/75 leading-relaxed">
              نرحب بالاستفسارات والشراكات المؤسسية مع المدارس والأندية والمراكز التعليمية.
            </p>

            {supportEmail ? (
              <div className="pt-2">
                <a
                  href={`mailto:${supportEmail}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-all border border-white/15"
                >
                  <Mail className="h-4 w-4 text-[#e8892b]" />
                  <span>تواصل عبر البريد: {supportEmail}</span>
                </a>
              </div>
            ) : (
              <div className="pt-2">
                <span className="inline-block rounded-xl bg-white/10 px-3.5 py-2 text-xs text-white/80 border border-white/10">
                  الموقع قيد التجهيز وسيُعلن عن قنوات التواصل فور الإطلاق الرسمي.
                </span>
              </div>
            )}

            <div className="text-[11px] text-white/60 pt-2">
              توقيت المنصة المعتمد: توقيت القاهرة الرسمي
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/60">
          <div>
            © {new Date().getFullYear()} منصة رائد (تيك بكرة). جميع الحقوق محفوظة وفق منهجية رائد
            للتدريب والتنمية.
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>تدريب مهاري وتربوي متوازن</span>
            <span>•</span>
            <span>لا استبدال للعلاج الطبي</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

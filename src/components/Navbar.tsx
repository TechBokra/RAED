'use client';

import { useState } from 'react';
import { Compass, Menu, X, Sparkles } from 'lucide-react';

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);

  const links = [
    { label: 'الأسس والرؤية', href: '#foundations' },
    { label: 'المحاور الخمسة', href: '#pillars' },
    { label: 'رحلة التقييم', href: '#assessment' },
    { label: 'التفاعل المزدوج', href: '#dual-interaction' },
    { label: 'المدربون والمتابعة', href: '#coaches' },
    { label: 'التوسع والشراكات', href: '#expansion' },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-[#0f3d2e]/10 bg-[#faf8f5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <a href="#" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f3d2e] text-[#e8892b] shadow-sm transition-transform duration-300 group-hover:scale-105">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-[#0f3d2e]">رائد</span>
              <span className="rounded-full bg-[#e8892b]/15 px-2 py-0.5 text-xs font-semibold text-[#e8892b]">
                المنهجية التربوية
              </span>
            </div>
            <p className="text-[11px] text-[#0f3d2e]/70 hidden sm:block">
              منظومة التدريب والتنمية المتكاملة
            </p>
          </div>
        </a>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-7">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#0f3d2e]/80 transition-colors hover:text-[#e8892b]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* CTA Button */}
        <div className="hidden sm:flex items-center gap-3">
          <a
            href="#pillars"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f3d2e] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#195e47]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#e8892b]" />
            <span>استكشف المحاور</span>
          </a>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-[#0f3d2e] hover:bg-[#0f3d2e]/5 focus:outline-none"
          aria-expanded={isOpen}
          aria-label="القائمة الرئيسية"
        >
          {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {isOpen && (
        <div className="lg:hidden border-b border-[#0f3d2e]/10 bg-[#faf8f5] px-4 pt-2 pb-6 space-y-2">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setIsOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-[#0f3d2e] hover:bg-[#0f3d2e]/5 hover:text-[#e8892b]"
            >
              {link.label}
            </a>
          ))}
          <div className="pt-2">
            <a
              href="#pillars"
              onClick={() => setIsOpen(false)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f3d2e] py-2.5 text-xs font-semibold text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#e8892b]" />
              <span>استكشف المحاور الخمسة</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

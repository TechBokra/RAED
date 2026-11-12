'use client';

import { Compass, LayoutDashboard, LogIn, Menu, UserPlus, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import { useOfferingViewer } from '@/lib/offerings/viewer-client';
import { bag, type TextBag } from '@/lib/site-texts/bag';

type NavbarProps = {
  /** شعار مرفوع من لوحة التحكم؛ بدونه تظهر أيقونة البوصلة. */
  logoUrl?: string | undefined;
  /** روابط صفحات أوقفتها الإدارة. */
  hiddenHrefs?: readonly string[];
};

export function Navbar({ texts, logoUrl, hiddenHrefs = [] }: NavbarProps & { texts: TextBag }) {
  const t = bag(texts);
  const [isOpen, setIsOpen] = useState(false);
  // الصفحة عامة وتُخزَّن؛ الزائر يرى الدخول والتسجيل، ومن له جلسة يرى «لوحتي» بعد وصول رد خفيف.
  const viewer = useOfferingViewer();
  const home = viewer.kind === 'anonymous' ? null : viewer.home;

  const allLinks = [
    { label: t('nav.all-links.1.label'), href: '/' },
    { label: t('nav.all-links.2.label'), href: '/about' },
    { label: t('nav.all-links.3.label'), href: '/pillars' },
    { label: t('nav.all-links.4.label'), href: '/how-it-works' },
    { label: t('nav.all-links.5.label'), href: '/pricing' },
    { label: t('nav.all-links.6.label'), href: '/workshops' },
    { label: t('nav.all-links.7.label'), href: '/faq' },
  ];
  const links = allLinks.filter((l) => !hiddenHrefs.includes(l.href));

  return (
    <header className="sticky top-0 z-50 border-b border-raed-green/10 bg-raed-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group">
          {logoUrl ? (
            // الشعار المرفوع بخلفية بيضاء: نضعه في لوحة بيضاء مقصودة بإطار خفيف، فيُقرأ عنصرًا مصمَّمًا لا مربعًا أبيض عشوائيًا.
            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-raed-green/15 bg-white p-1.5 shadow-xs transition-transform duration-300 group-hover:scale-105">
              <Image
                src={logoUrl}
                alt={t('nav.top.a11y1')}
                width={96}
                height={96}
                unoptimized
                priority
                className="h-full w-full object-contain"
              />
            </span>
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-raed-green text-raed-orange shadow-xs transition-transform duration-300 group-hover:scale-105">
              <Compass className="h-5 w-5" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-raed-green">
                {t('nav.top.label1')}
              </span>
              <span className="rounded-full bg-raed-orange/15 px-2 py-0.5 text-xs font-bold text-raed-orange-deep">
                {t('nav.top.label2')}
              </span>
            </div>
            <p className="text-xs text-raed-green/80 hidden sm:block">{t('nav.top.text1')}</p>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-6">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-raed-green/80 transition-colors hover:text-raed-orange"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden sm:flex items-center gap-3">
          {home ? (
            <Link
              href={home}
              className="inline-flex items-center gap-2 rounded-lg bg-raed-green px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-raed-green-light"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>{t('nav.top.label3')}</span>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-semibold text-raed-green/85 px-3 py-2 rounded-lg transition-colors hover:text-raed-orange hover:bg-raed-green/5"
              >
                {t('nav.top.link1')}
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-lg bg-raed-orange px-4 py-2 text-xs font-bold text-raed-green shadow-xs transition-all hover:bg-raed-orange/90"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t('nav.top.label4')}</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-raed-green hover:bg-raed-green/5 focus:outline-hidden"
          aria-expanded={isOpen}
          aria-label={t('nav.top.a11y2')}
        >
          {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {isOpen && (
        <div className="lg:hidden border-b border-raed-green/10 bg-raed-cream px-4 pt-2 pb-6 space-y-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-raed-green hover:bg-raed-green/5 hover:text-raed-orange"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-raed-green/10 space-y-2">
            {home ? (
              <Link
                href={home}
                onClick={() => setIsOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-raed-green py-2.5 text-xs font-bold text-white hover:bg-raed-green-light"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>{t('nav.top.label5')}</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-raed-green/20 bg-white py-2.5 text-xs font-bold text-raed-green hover:bg-raed-green/5"
                >
                  <LogIn className="h-3.5 w-3.5 text-raed-orange" />
                  <span>{t('nav.top.label6')}</span>
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setIsOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-raed-orange py-2.5 text-xs font-bold text-raed-green shadow-xs hover:bg-raed-orange/90"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{t('nav.top.label7')}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

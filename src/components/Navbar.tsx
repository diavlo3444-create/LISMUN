import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Menu, X } from 'lucide-react';
import { navigate } from '../client/router';
import { ATLAS_NAV_ITEMS } from '../data/conferenceData';
import type { AtlasSectionId } from '../types/atlas';

interface NavbarProps {
  activeSection: AtlasSectionId;
  visible?: boolean;
  onNavigate: (sectionId: AtlasSectionId) => void;
  onApply: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  visible = true,
  onNavigate,
  onApply,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressTrackRef = useRef<HTMLDivElement>(null);
  const progressMarkerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const syncBar = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.02, ratio)})`;
      }
      if (progressMarkerRef.current && progressTrackRef.current) {
        const trackWidth = progressTrackRef.current.clientWidth || window.innerWidth;
        const px = Math.min(trackWidth - 8, Math.max(8, ratio * trackWidth));
        progressMarkerRef.current.style.transform = `translate3d(${px}px, -50%, 0) rotate(45deg)`;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(syncBar);
      }
    };

    syncBar();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleLinkClick = (id: AtlasSectionId) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header
      data-testid="atlas-navbar"
      className={`safe-pt fixed inset-x-0 top-0 z-40 border-b border-[#263D59]/55 bg-[#030914]/92 backdrop-blur-md transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        visible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-2 opacity-0 pointer-events-none'
      }`}
    >
      {/* Strict 3-Zone Top Bar Contract: Wordmark — 5 Nav Links — 1 Primary Action */}
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 sm:gap-8 sm:px-6 md:px-10">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('hero');
          }}
          className="font-display text-xl font-semibold tracking-[0.18em] text-[#E8E1D2] whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
        >
          LISMUN
        </a>

        {/* Zone 2: 5 Concise Single-Line Section & Handbook Links */}
        <nav
          aria-label="Primary Atlas Navigation"
          className="hidden items-center gap-4 lg:gap-6 md:flex"
        >
          {ATLAS_NAV_ITEMS.map((item) => {
            const isHandbook = item.id === 'experience';
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={isHandbook ? '/learn' : `#${item.id}`}
                onClick={(e) => {
                  if (
                    isHandbook &&
                    (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
                  ) {
                    return;
                  }
                  e.preventDefault();
                  setMobileOpen(false);
                  if (isHandbook) {
                    navigate('/learn');
                  } else {
                    handleLinkClick(item.id);
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative inline-flex items-center gap-1.5 py-1 font-sans text-xs font-medium tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B] ${
                  isHandbook
                    ? 'text-[#D5BD8B] hover:text-[#F3EDE0]'
                    : isActive
                      ? 'text-[#D5BD8B]'
                      : 'text-[#E8E1D2]/72 hover:text-[#E8E1D2]'
                }`}
              >
                {isHandbook && (
                  <BookOpen className="h-3.5 w-3.5 text-[#D5BD8B]" aria-hidden="true" />
                )}
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-px origin-left bg-[#D5BD8B] transition-transform duration-300 ${
                    isActive
                      ? 'scale-x-100'
                      : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onApply();
            }}
            className="atlas-btn-gold inline-flex min-h-[40px] items-center justify-center bg-[#071426] px-4 py-2 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2] uppercase whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
          >
            Apply
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="atlas-mobile-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="atlas-tactile inline-flex h-11 w-11 items-center justify-center border border-[#263D59] bg-[#071426]/65 text-[#E8E1D2] transition-colors hover:border-[#B89A62]/70 md:hidden"
          >
            {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {/* Traveling Golden & Baby-Blue Cartographic Progress Route */}
      <div
        ref={progressTrackRef}
        aria-hidden="true"
        className="relative h-[2px] w-full bg-[#263D59]/40"
      >
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-gradient-to-r from-[#B89A62] via-[#D5BD8B] to-[#83B5ED]"
          style={{ transform: 'scaleX(0.02)' }}
        />
        <div
          ref={progressMarkerRef}
          className="absolute top-1/2 left-0 h-2.5 w-2.5 -ml-1 border border-[#D5BD8B] bg-[#7F1D26]"
          style={{ transform: 'translate3d(8px, -50%, 0) rotate(45deg)' }}
        />
      </div>

      {/* Minimal Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          id="atlas-mobile-nav"
          aria-label="Mobile Atlas Navigation"
          className="atlas-reveal-in safe-pb border-t border-[#263D59]/60 bg-[#030914]/98 px-6 py-4 backdrop-blur-md md:hidden"
        >
          <ul className="flex flex-col divide-y divide-[#263D59]/40">
            {ATLAS_NAV_ITEMS.map((item) => {
              const isHandbook = item.id === 'experience';
              const isActive = activeSection === item.id;
              return (
                <li key={item.id}>
                  <a
                    href={isHandbook ? '/learn' : `#${item.id}`}
                    onClick={(e) => {
                      if (
                        isHandbook &&
                        (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
                      ) {
                        return;
                      }
                      e.preventDefault();
                      setMobileOpen(false);
                      if (isHandbook) {
                        navigate('/learn');
                      } else {
                        handleLinkClick(item.id);
                      }
                    }}
                    className={`flex min-h-[48px] items-center justify-between py-3 text-sm tracking-[0.12em] uppercase transition-colors ${
                      isHandbook || isActive ? 'text-[#D5BD8B]' : 'text-[#E8E1D2]/82 hover:text-[#F3EDE0]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      {isHandbook && (
                        <BookOpen className="h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
                      )}
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#B89A62]/75">
                      {item.roman}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
};

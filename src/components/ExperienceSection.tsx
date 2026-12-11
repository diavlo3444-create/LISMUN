import React, { useEffect, useRef } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { navigate } from '../client/router';
import {
  createAtlasScrollContext,
  gsap,
  observeAmbientVisibility,
  prefersReducedMotion,
  prepareSvgPathDraw,
} from '../utils/atlasAnimations';
import { DelegateHandbookBook } from './BookSpreadPages';
import { OrnamentalGoldDivider } from './LuxuryOrnaments';

export const ExperienceSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const exitRoutePathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const stopAmbient = observeAmbientVisibility(section);
    const stopCtx = createAtlasScrollContext(section, () => {
      const exitLen = exitRoutePathRef.current
        ? prepareSvgPathDraw(exitRoutePathRef.current)
        : 0;

      if (prefersReducedMotion()) {
        if (exitRoutePathRef.current && exitLen > 0) {
          exitRoutePathRef.current.style.strokeDashoffset = '0';
        }
        return;
      }

      if (exitRoutePathRef.current && exitLen > 0) {
        gsap.to(exitRoutePathRef.current, {
          strokeDashoffset: 0,
          duration: 1.1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: section,
            start: 'center 72%',
            once: true,
          },
        });
      }
    });

    return () => {
      stopAmbient();
      stopCtx();
    };
  }, []);

  const handleOpenGuide = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Allow modified clicks (Cmd/Ctrl/Shift/middle-click) to behave as native browser link
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    navigate('/learn');
  };

  return (
    <section
      id="experience"
      ref={sectionRef}
      className="relative overflow-x-clip border-t border-[#263D59]/50 bg-transparent py-20 lg:py-28"
    >
      {/* Subtle Desk Mood Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(22,42,74,0.22)_0%,rgba(3,9,20,0.4)_74%)]"
      />

      <div className="relative z-20 mx-auto max-w-[1440px] px-6 md:px-10">
        <OrnamentalGoldDivider
          label="02 · Delegate Handbook"
          className="mb-12 lg:mb-14"
        />

        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Editorial Introduction Column */}
          <div data-handbook-reveal className="lg:col-span-5">
            <p className="font-mono text-[11px] tracking-[0.24em] text-[#B89A62] uppercase">
              02 · The Delegate Experience
            </p>
            <h2 className="mt-3 font-display text-4xl leading-[1.06] font-medium text-[#E8E1D2] text-balance md:text-5xl">
              Delegate Handbook
            </h2>
            <p className="atlas-prose mt-5 max-w-lg font-sans text-base leading-relaxed text-[#E8E1D2]/76">
              Whether this is your first committee session or your fifth conference,
              the Delegate Handbook walks through every rule, motion, document, and
              parliamentary phrase in plain language.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-4 border-y border-[#B89A62]/25 py-5">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                  Inside the Volume
                </p>
                <p className="mt-1.5 font-display text-xl text-[#F3EDE0]">
                  7 Core Chapters
                </p>
                <p className="mt-0.5 font-sans text-xs text-[#E8E1D2]/60">
                  Basics, Procedure &amp; Motions
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                  Quick Reference
                </p>
                <p className="mt-1.5 font-display text-xl text-[#F3EDE0]">
                  Cheat Sheets
                </p>
                <p className="mt-0.5 font-sans text-xs text-[#E8E1D2]/60">
                  Votes &amp; Floor Phrases
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="/learn"
                onClick={handleOpenGuide}
                className="atlas-btn-gold inline-flex min-h-[46px] items-center gap-3 bg-[#071426] px-6 py-3 font-sans text-xs font-medium tracking-[0.16em] text-[#E8E1D2] uppercase whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
              >
                <BookOpen className="h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
                <span>Open Beginner’s Guide</span>
                <ArrowRight
                  className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          {/* Centerpiece Interactive Physical 3D Delegate Handbook */}
          <div
            data-handbook-reveal
            className="flex flex-col items-center justify-center lg:col-span-7"
          >
            <a
              href="/learn"
              onClick={handleOpenGuide}
              aria-label="Open Delegate Handbook — Beginner’s Guide"
              data-testid="delegate-handbook-book"
              className="group relative inline-flex cursor-pointer flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#D5BD8B]"
            >
              <DelegateHandbookBook />

              <span className="mt-6 inline-flex items-center gap-2 font-mono text-[10.5px] tracking-[0.2em] text-[#B89A62]/90 uppercase transition-colors group-hover:text-[#D5BD8B]">
                <span>Click the book to read the Beginner’s Guide</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* Exit Transition Golden Route Streaming toward Committees */}
      <svg
        viewBox="0 0 180 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 z-10 h-20 w-24 -translate-x-1/2"
      >
        <path
          ref={exitRoutePathRef}
          d="M 90 0 C 90 36, 56 54, 90 86 C 118 106, 90 112, 90 120"
          fill="none"
          stroke="#D5BD8B"
          strokeWidth="1.5"
          strokeOpacity="0.85"
        />
        <path
          d="M 90 0 C 90 36, 56 54, 90 86 C 118 106, 90 112, 90 120"
          fill="none"
          stroke="#E8E1D2"
          strokeWidth="2"
          strokeDasharray="6 24"
          className="atlas-ambient-route"
        />
      </svg>
    </section>
  );
};

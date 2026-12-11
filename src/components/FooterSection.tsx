import React, { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  ATLAS_FOOTER_ITEMS,
  LISMUN_CONTACT_EMAIL,
  LISMUN_GMAIL_COMPOSE_URL,
} from '../data/conferenceData';
import type { AtlasSectionId } from '../types/atlas';
import {
  createAtlasScrollContext,
  gsap,
  observeAmbientVisibility,
} from '../utils/atlasAnimations';
import { BritusEmblem } from './BritusEmblem';
import { navigate } from '../client/router';
import { OrnamentalGoldDivider } from './LuxuryOrnaments';

interface FooterSectionProps {
  onNavigate: (sectionId: AtlasSectionId) => void;
  onReplayIntro: () => void;
}

export const FooterSection: React.FC<FooterSectionProps> = ({
  onNavigate,
  onReplayIntro,
}) => {
  const footerRef = useRef<HTMLElement>(null);
  const emblemContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;

    const stopAmbient = observeAmbientVisibility(footer);
    const stopCtx = createAtlasScrollContext(footer, () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: footer,
          start: 'top 90%',
          once: true,
        },
      });

      tl.fromTo(
        emblemContainerRef.current,
        { opacity: 0.2, scale: 0.92 },
        { opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out' },
        0
      )
        .fromTo(
          '[data-emblem-part]',
          { opacity: 0, scale: 0.95 },
          { opacity: 1, scale: 1, duration: 0.55, stagger: 0.08, ease: 'power2.out' },
          0.12
        )
        .fromTo(
          '[data-footer-motto]',
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' },
          0.3
        );
    });

    return () => {
      stopAmbient();
      stopCtx();
    };
  }, []);

  return (
    <footer
      ref={footerRef}
      className="relative z-[2] border-t border-[#B89A62]/35 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(131,181,237,0.06),transparent_65%)] bg-[#020710] pt-14 pb-[calc(3rem+env(safe-area-inset-bottom,0px))]"
    >
      <OrnamentalGoldDivider label="Finis · Session I" className="mb-14" />
      <div className="mx-auto max-w-[1440px] px-6 md:px-10">
        {/* Return to Origin Emblem Closure */}
        <div
          ref={emblemContainerRef}
          className="flex flex-col items-center border-b border-[#B89A62]/25 pb-16 text-center"
        >
          <div className="relative flex items-center justify-center">
            <BritusEmblem
              size={210}
              variant="layered"
              sealOpacity={0.94}
              showCaption
              animated
            />
          </div>
          <p
            data-footer-motto
            className="mt-6 max-w-md font-display text-2xl italic text-[#D5BD8B]"
          >
            “Where Diplomacy Meets Legacy.”
          </p>
        </div>

        {/* Structured Institutional Footer Columns */}
        <div className="grid gap-10 py-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-2xl font-semibold tracking-[0.16em] text-[#E8E1D2]">
              LISMUN
            </p>
            <p className="mt-3 max-w-sm font-sans text-sm leading-relaxed text-[#E8E1D2]/68">
              Leadership International School Model United Nations (LISMUN) in
              Riyadh, Saudi Arabia. Dedicated to parliamentary diplomacy,
              research, and open delegate education.
            </p>
            <button
              type="button"
              onClick={onReplayIntro}
              className="atlas-tactile mt-6 inline-flex min-h-[44px] items-center gap-2 border border-[#263D59] px-4 py-2.5 font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase transition-colors hover:border-[#B89A62] hover:text-[#E8E1D2]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay Atlas Intro</span>
            </button>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
              Atlas Folios
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {ATLAS_FOOTER_ITEMS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.id);
                    }}
                    className={`font-sans transition-colors hover:text-[#D5BD8B] ${
                      item.id === 'apply'
                        ? 'text-[#D5BD8B]'
                        : 'text-[#E8E1D2]/75'
                    }`}
                  >
                    {item.roman}. {item.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/learn"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    navigate('/learn');
                  }}
                  className="font-sans text-[#D5BD8B] transition-colors hover:text-[#E8E1D2]"
                >
                  Delegate Handbook &amp; Beginner’s Guide
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
              Secretariat Correspondence
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="font-mono text-[10px] tracking-[0.18em] text-[#E8E1D2]/50 uppercase">
                  Conference Location
                </dt>
                <dd className="mt-0.5 font-sans text-[#E8E1D2]/80">
                  Riyadh, Saudi Arabia · Leadership International School MUN
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-[0.18em] text-[#E8E1D2]/50 uppercase">
                  Diplomatic Inquiries
                </dt>
                <dd className="mt-0.5 font-sans text-[#E8E1D2]/80">
                  <a
                    href={LISMUN_GMAIL_COMPOSE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs tracking-[0.08em] text-[#D5BD8B] underline decoration-[#B89A62]/45 underline-offset-4 transition-colors hover:text-[#F3EDE0] hover:decoration-[#D5BD8B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                  >
                    {LISMUN_CONTACT_EMAIL}
                  </a>{' '}
                  <span className="text-xs text-[#E8E1D2]/55">
                    · Open in Gmail
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-[0.18em] text-[#E8E1D2]/50 uppercase">
                  Conference Session
                </dt>
                <dd className="mt-0.5 font-sans text-[#E8E1D2]/70">
                  Session I · Official Calendar &amp; Venue Forthcoming
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-[#263D59]/45 pt-8 font-mono text-[11px] tracking-[0.14em] text-[#E8E1D2]/50 sm:flex-row">
          <p className="tabular-nums">© {new Date().getFullYear()} Leadership International School MUN · Riyadh, Saudi Arabia.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <a
              href="/apply"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('apply');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#D5BD8B]"
            >
              Team Member Applications
            </a>
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                navigate('/login');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#D5BD8B]"
            >
              Staff &amp; Secretariat Login
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate('/privacy');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#D5BD8B]"
            >
              Privacy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigate('/terms');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#D5BD8B]"
            >
              Terms
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

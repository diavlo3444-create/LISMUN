import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import {
  LISMUN_CONTACT_EMAIL,
  LISMUN_GMAIL_COMPOSE_URL,
} from '../data/conferenceData';
import {
  createAtlasScrollContext,
  gsap,
  prefersReducedMotion,
} from '../utils/atlasAnimations';
import { LaurelWreathAccent, OrnamentalGoldDivider } from './LuxuryOrnaments';

const INQUIRY_TOPICS = [
  {
    index: '01',
    title: 'Delegation & Faculty Coordination',
    detail:
      'School delegation allocations, advisor correspondence, and conference registration questions.',
  },
  {
    index: '02',
    title: 'Organizing Team & Secretariat',
    detail:
      'Follow-ups regarding Media, Press, Volunteers, Security, or Chair applications.',
  },
  {
    index: '03',
    title: 'Partnerships & Institutional Support',
    detail:
      'Sponsorships, academic collaborations, and official invitations for Session I in Riyadh.',
  },
];

export const ContactSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    return createAtlasScrollContext(section, () => {
      gsap.fromTo(
        '[data-contact-reveal]',
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: 0.07,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 90%',
            once: true,
          },
        }
      );
    });
  }, []);

  const handleCopyEmail = async () => {
    let didCopy = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(LISMUN_CONTACT_EMAIL);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy) {
      const textarea = document.createElement('textarea');
      textarea.value = LISMUN_CONTACT_EMAIL;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        didCopy = document.execCommand('copy');
      } catch {
        didCopy = false;
      }
      document.body.removeChild(textarea);
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    }
  };

  return (
    <section
      id="contact"
      ref={sectionRef}
      className="relative z-[2] border-t border-[#B89A62]/30 bg-[radial-gradient(ellipse_70%_45%_at_75%_20%,rgba(131,181,237,0.075),transparent_70%)] bg-[#030914]/88 pt-12 pb-24 md:pt-16 md:pb-32"
    >
      <OrnamentalGoldDivider label="Diplomatic Correspondence" className="mb-14 md:mb-16" />

      <div className="mx-auto max-w-[1440px] px-6 md:px-10">
        <div
          data-contact-reveal
          className="flex flex-col justify-between gap-6 border-b border-[#B89A62]/30 pb-8 lg:flex-row lg:items-end"
        >
          <div className="max-w-3xl">
            <div className="flex items-center gap-3">
              <p className="font-mono text-xs tracking-[0.26em] text-[#83B5ED] uppercase">
                07 · Contact Us
              </p>
              <LaurelWreathAccent size={40} />
            </div>
            <h2
              className="mt-3 font-display text-4xl leading-[1.03] font-medium text-[#E8E1D2] md:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              DIRECT DISPATCH TO
              <span className="mt-1 block text-[#D5BD8B]">THE SECRETARIAT.</span>
            </h2>
          </div>
          <p className="max-w-md font-sans text-sm leading-relaxed text-[#E8E1D2]/75">
            Have a question for Leadership International School MUN in Riyadh? Reach our
            Secretariat directly through Gmail.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-10 lg:grid-cols-12">
          <div data-contact-reveal className="flex flex-col justify-between lg:col-span-6">
            <div className="divide-y divide-[#263D59]/55 border-t border-b border-[#263D59]/55">
              {INQUIRY_TOPICS.map((topic) => (
                <div key={topic.index} className="grid gap-3 py-6 sm:grid-cols-12 sm:items-start">
                  <span className="font-mono text-xs tracking-[0.22em] text-[#B89A62] tabular-nums sm:col-span-2">
                    {topic.index}.
                  </span>
                  <div className="sm:col-span-10">
                    <h3 className="font-display text-2xl font-medium text-[#E8E1D2]">
                      {topic.title}
                    </h3>
                    <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#E8E1D2]/72">
                      {topic.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div data-contact-reveal className="lg:col-span-6">
            <div className="atlas-luxury-card flex h-full flex-col justify-between p-8 md:p-10">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B89A62]/25 pb-4 font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
                  <span>Official Secretariat Desk</span>
                  <span>Riyadh · 24°43′N 46°40′E</span>
                </div>

                <p className="mt-8 font-mono text-xs tracking-[0.18em] text-[#83B5ED] uppercase">
                  Secretariat Gmail Address
                </p>
                <a
                  href={LISMUN_GMAIL_COMPOSE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block break-all font-mono text-2xl font-medium tracking-wide text-[#F3EDE0] transition-colors hover:text-[#D5BD8B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B] sm:text-3xl"
                >
                  {LISMUN_CONTACT_EMAIL}
                </a>

                <p className="mt-4 max-w-lg font-sans text-sm leading-relaxed text-[#E8E1D2]/75">
                  Clicking below opens a new Gmail compose window pre-addressed to{' '}
                  <span className="font-mono text-[#D5BD8B]">{LISMUN_CONTACT_EMAIL}</span> so
                  you can send your inquiry right away.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[#263D59]/60 pt-7">
                <a
                  href={LISMUN_GMAIL_COMPOSE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Compose an email to ${LISMUN_CONTACT_EMAIL} in Gmail (opens in a new tab)`}
                  className="atlas-btn-gold inline-flex min-h-[46px] items-center justify-center gap-2.5 bg-[#071426] px-6 py-3 font-sans text-xs font-medium tracking-[0.16em] text-[#F3EDE0] uppercase whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                >
                  <Mail className="h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
                  <span>Open in Gmail</span>
                  <ArrowUpRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-live="polite"
                  className="atlas-tactile inline-flex min-h-[46px] items-center justify-center gap-2 border border-[#263D59] bg-[#030914]/70 px-5 py-3 font-mono text-xs tracking-[0.14em] text-[#D5BD8B] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 hover:border-[#B89A62] hover:text-[#F3EDE0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#83B5ED]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

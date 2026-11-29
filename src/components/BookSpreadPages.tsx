import React from 'react';
import { ArrowRight } from 'lucide-react';
import { BritusEmblem } from './BritusEmblem';

/**
 * Corner gold filigree ornament for the embossed Morocco leather book cover
 */
const CornerFiligree: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 28 28"
    aria-hidden="true"
    className={`pointer-events-none h-5 w-5 text-[#D5BD8B]/85 transition-colors duration-300 group-hover:text-[#F3EDE0] ${className}`}
  >
    <path
      d="M 2 24 L 2 4 C 2 2.9 2.9 2 4 2 L 24 2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
    />
    <path
      d="M 6 16 L 6 6 L 16 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.85"
      strokeOpacity="0.7"
    />
    <circle cx="6" cy="6" r="1.5" fill="currentColor" />
  </svg>
);

/**
 * Physical 3D Leather-Bound Delegate Handbook Volume
 * Renders sculpted spine with raised hubs, stacked ivory page block,
 * back board depth, silk ribbon marker, and bright gilt cover lettering.
 */
export const DelegateHandbookBook: React.FC = () => {
  return (
    <div
      style={{ perspective: '1800px' }}
      className="relative flex items-center justify-center py-4 sm:py-6"
    >
      {/* Illuminated Desk Halo Behind Book */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle_at_50%_48%,rgba(131,181,237,0.2)_0%,rgba(213,189,139,0.12)_38%,transparent_72%)] opacity-80 transition-opacity duration-300 group-hover:opacity-100"
      />

      {/* Ambient Desk Drop Shadow Beneath Volume */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 left-1/2 h-14 w-[94%] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.88)_0%,rgba(0,0,0,0.45)_50%,transparent_78%)] blur-[2px] transition-transform duration-300 group-hover:scale-x-105"
      />

      {/* 3D Tilted Physical Book Assembly */}
      <div className="book-preserve-3d relative h-[430px] w-[300px] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] [transform:rotateY(-11deg)_rotateX(4deg)] group-hover:-translate-y-2 group-hover:[transform:rotateY(-3deg)_rotateX(1deg)] sm:h-[500px] sm:w-[356px] lg:h-[530px] lg:w-[378px]">
        {/* Back Cover Leather Board */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3 -right-4 -bottom-3 left-3 rounded-r-[8px] rounded-bl-[4px] border border-[#D5BD8B]/45 bg-[#08172E] shadow-[16px_28px_54px_rgba(0,0,0,0.9)]"
        />

        {/* Silk Gold Ribbon Bookmark Peeking Below Page Block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-11 -bottom-7 z-[1] h-11 w-4 transition-transform duration-300 group-hover:translate-y-1"
        >
          <svg
            viewBox="0 0 20 52"
            className="h-full w-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.8)]"
          >
            <path
              d="M 2 0 L 18 0 L 18 48 L 10 39 L 2 48 Z"
              fill="url(#handbookRibbonGrad)"
              stroke="#E6D2A8"
              strokeWidth="0.75"
              strokeOpacity="0.8"
            />
            <defs>
              <linearGradient id="handbookRibbonGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#B89A62" />
                <stop offset="50%" stopColor="#E6D2A8" />
                <stop offset="100%" stopColor="#8C6D37" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Bottom Horizontal Stacked Ivory Page Edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-11px] -bottom-2 left-5 z-[2] h-3 rounded-br-[3px] border-r border-b border-[#B8A98B] shadow-[inset_0_3px_6px_rgba(20,29,43,0.4)]"
          style={{
            background:
              'repeating-linear-gradient(to bottom, #F4ECE0 0px, #F4ECE0 1.5px, #CDBE9F 1.5px, #CDBE9F 3px)',
          }}
        />

        {/* Right Vertical Stacked Ivory Page Edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[6px] right-[-13px] bottom-[-4px] z-[3] w-[15px] rounded-r-[3px] border-y border-r border-[#C2B394] shadow-[inset_4px_0_8px_rgba(20,29,43,0.4),inset_-2px_0_4px_rgba(213,189,139,0.28)]"
          style={{
            background:
              'repeating-linear-gradient(to right, #F6EFE2 0px, #F6EFE2 1.5px, #D1C2A5 1.5px, #D1C2A5 3px)',
          }}
        />

        {/* Ivory Flyleaf Sheet Slightly Fanning Out on Hover */}
        <div
          aria-hidden="true"
          className="book-ivory-paper pointer-events-none absolute top-[4px] right-[-6px] bottom-[2px] left-4 z-[4] rounded-r-[4px] border border-[#DDD1BA] transition-transform duration-300 group-hover:translate-x-1.5"
        />

        {/* Sculpted Left Morocco Leather Spine with 5 Raised Binding Hubs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[2px] bottom-[-2px] -left-3.5 z-[12] flex w-6 flex-col justify-evenly rounded-l-[9px] border-y border-l border-[#D5BD8B]/55 bg-gradient-to-r from-[#040B17] via-[#1B3A66] to-[#08172E] py-8 shadow-[-6px_12px_24px_rgba(0,0,0,0.75),inset_2px_0_4px_rgba(131,181,237,0.24)]"
        >
          {[0, 1, 2, 3, 4].map((hub) => (
            <div
              key={hub}
              className="mx-[1px] h-1.5 rounded-full border-y border-[#D5BD8B]/65 bg-gradient-to-b from-[#2A528A] via-[#102747] to-[#050E1C] shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
            />
          ))}
        </div>

        {/* Front Morocco Navy Leather Hardcover */}
        <div
          className="relative z-[10] flex h-full w-full flex-col justify-between overflow-hidden rounded-r-[7px] rounded-l-[2px] border border-[#D5BD8B]/65 p-6 pl-8 shadow-[inset_14px_0_24px_rgba(0,0,0,0.62),inset_-1px_0_2px_rgba(213,189,139,0.35),0_20px_42px_rgba(0,0,0,0.75)] transition-all duration-300 group-hover:border-[#E6D2A8] group-hover:shadow-[inset_14px_0_24px_rgba(0,0,0,0.56),inset_-1px_0_3px_rgba(230,210,168,0.55),0_26px_54px_rgba(131,181,237,0.22)] sm:p-8 sm:pl-10"
          style={{
            background:
              'radial-gradient(circle at 30% 24%, rgba(131, 181, 237, 0.14), transparent 55%), radial-gradient(circle at 78% 76%, rgba(213, 189, 139, 0.08), transparent 52%), linear-gradient(155deg, #102546 0%, #0A1B36 52%, #061124 100%)',
          }}
        >
          {/* Spine Hinge Vertical Groove Shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-7 border-r border-[#D5BD8B]/28 bg-gradient-to-r from-[#02060D] via-[#0D213D]/85 to-transparent"
          />

          {/* Embossed Double Gold Border Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 bottom-4 left-7 border border-[#D5BD8B]/55 transition-colors duration-300 group-hover:border-[#E6D2A8]/85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-5.5 right-5.5 bottom-5.5 left-8.5 border border-[#D5BD8B]/28"
          />

          {/* Four Gold Corner Filigree Plates */}
          <CornerFiligree className="absolute top-3.5 left-6.5" />
          <CornerFiligree className="absolute top-3.5 right-3.5 rotate-90" />
          <CornerFiligree className="absolute right-3.5 bottom-3.5 rotate-180" />
          <CornerFiligree className="absolute bottom-3.5 left-6.5 -rotate-90" />

          {/* Top Cover Inscription */}
          <div className="relative z-10 pt-2 text-center">
            <p className="font-mono text-[9px] leading-snug tracking-[0.22em] text-[#D5BD8B] uppercase sm:text-[10px]">
              Leadership International School MUN
            </p>
            <div className="mx-auto mt-2.5 h-px w-20 bg-[#D5BD8B]/55" />
          </div>

          {/* Center Medallion & Prominent Cover Title: Delegate Handbook */}
          <div className="relative z-10 my-auto flex flex-col items-center text-center">
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-[#D5BD8B]/65 bg-[#051021] p-1.5 shadow-[0_0_26px_rgba(213,189,139,0.22)] transition-transform duration-300 group-hover:scale-105 group-hover:border-[#E6D2A8] sm:h-24 sm:w-24">
              <BritusEmblem size={72} variant="engraved" />
            </div>

            <p className="mt-5 font-mono text-[9.5px] tracking-[0.26em] text-[#9CC7F7] uppercase">
              Session I · Official Guide
            </p>

            <h3 className="mt-2 font-display text-[2.2rem] leading-[1.03] font-semibold tracking-[0.03em] text-[#E6D2A8] transition-colors duration-300 group-hover:text-[#FFF8EC] sm:text-[2.5rem]">
              Delegate
              <span className="block text-[#F8F3E8] group-hover:text-[#E6D2A8]">
                Handbook
              </span>
            </h3>

            <p className="mt-3 max-w-[235px] font-serif text-sm leading-snug italic text-[#E8E1D2]/88 sm:text-[15.5px]">
              Beginner’s Guide, Rules of Procedure &amp; Diplomatic Glossary
            </p>
          </div>

          {/* Bottom Embossed Action Footer */}
          <div className="relative z-10 pb-1 text-center">
            <div className="mx-auto mb-2.5 h-px w-24 bg-[#D5BD8B]/50" />
            <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-[#E6D2A8] uppercase transition-colors group-hover:text-[#FFF8EC]">
              <span>Open Guide</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

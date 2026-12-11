import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Lightbulb,
  Search,
  X,
} from 'lucide-react';
import { navigate } from '../client/router';
import {
  GUIDE_BEGINNER_PATH,
  GUIDE_CATEGORIES,
  GUIDE_DISCLAIMER,
  GUIDE_ENTRIES,
  GUIDE_MOTIONS,
  GUIDE_PHRASES,
  type GuideEntry,
} from '../data/munGuideData';
import { MUN_GUIDE_FAQS } from '../shared/seo';

function findEntryById(id: string): GuideEntry | undefined {
  return GUIDE_ENTRIES.find((entry) => entry.id === id);
}

function filterEntries(query: string, category: string = 'all'): GuideEntry[] {
  const trimmed = query.trim().toLowerCase();
  return GUIDE_ENTRIES.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!trimmed) return true;
    const haystack = [
      entry.term,
      entry.summary,
      ...(entry.aka ?? []),
      ...entry.details,
      entry.example ?? '',
      entry.tip ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return trimmed.split(/\s+/).every((word) => haystack.includes(word));
  });
}

const COMMITTEE_STAGES = [
  {
    step: '01',
    title: 'Research & Position Paper',
    summary:
      'Study your committee Background Guide, confirm your country’s UN voting record and treaties, and draft a 1–2 page position paper before Session I opens.',
  },
  {
    step: '02',
    title: 'Roll Call & Setting the Agenda',
    summary:
      'Answer “Present” or “Present and Voting” when the Chair calls your country, then vote on a Motion to Set the Agenda to decide which topic is debated first.',
  },
  {
    step: '03',
    title: 'Speakers List & Caucuses',
    summary:
      'Deliver opening remarks on the General Speakers List, propose focused Moderated Caucuses on sub-topics, and negotiate blocs during Unmoderated Caucuses.',
  },
  {
    step: '04',
    title: 'Resolutions & Voting',
    summary:
      'Draft Working Papers with your bloc, submit Chair-approved Draft Resolutions, debate amendments, and vote clause-by-clause or by roll call to ratify solutions.',
  },
];

const CORE_GUIDES = [
  {
    id: 'prepare',
    eyebrow: 'Preparation Checklist',
    title: 'How to Prepare & Research Your Country',
    points: [
      'Read the committee Background Guide from start to finish and list the key questions each country must answer.',
      'Check your assigned country’s foreign ministry statements, UN General Assembly/Security Council voting history, and ratified treaties.',
      'Identify natural regional allies (blocs) and prepare two or three realistic, fundable policy proposals you can advocate.',
    ],
  },
  {
    id: 'position-paper',
    eyebrow: 'Pre-Conference Document',
    title: 'How to Write a MUN Position Paper',
    points: [
      'Paragraph 1 — Topic Background: Define the core international problem and its humanitarian, economic, or security impact.',
      'Paragraph 2 — Country Policy & Past Action: Cite domestic laws, treaties, and prior UN resolutions your country supported or opposed.',
      'Paragraph 3 — Proposed Solutions: Outline concrete committee recommendations that align with your national policy and UN mandate.',
    ],
  },
  {
    id: 'speeches',
    eyebrow: 'Chamber Rhetoric',
    title: 'MUN Speeches & Parliamentary Yields',
    points: [
      'Structure a 60-second opening speech with a crisp hook, a clear statement of national stance, two solution pillars, and a call to collaborate.',
      'Refer to yourself in the third person (“this delegation” or “the delegate of Kenya”) and address peers respectfully through the Chair.',
      'Conclude General Speakers List speeches by yielding remaining time to the Chair, to Points of Information (questions), or to another delegate.',
    ],
  },
  {
    id: 'resolution-writing',
    eyebrow: 'Final Committee Act',
    title: 'MUN Resolution Writing Guide',
    points: [
      'Header: List Committee, Topic, Sponsors (primary authors), and Signatories (delegates supporting floor debate).',
      'Preambulatory Clauses: Italicized participles (e.g., Recalling, Alarmed by, Recognizing) framing the context, each ending with a comma.',
      'Operative Clauses: Numbered action verbs (e.g., Calls upon, Recommends, Establishes) ending with semicolons, with the final clause ending in a period.',
    ],
  },
];

const CategoryFilterButton: React.FC<{
  active: boolean;
  onClick: () => void;
  label: string;
}> = ({ active, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`atlas-tactile min-h-[40px] border px-3.5 py-1.5 font-sans text-xs tracking-[0.06em] whitespace-nowrap shrink-0 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B] ${
      active
        ? 'border-[#D5BD8B] bg-[#D5BD8B]/14 text-[#D5BD8B]'
        : 'border-[#263D59] text-[#E8E1D2]/75 hover:border-[#B89A62]/70 hover:text-[#E8E1D2]'
    }`}
  >
    {label}
  </button>
);

export const MunGuidePage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [copiedPhraseKey, setCopiedPhraseKey] = useState<string | null>(null);
  const pendingScrollIdRef = useRef<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const jumpToEntry = useCallback((id: string) => {
    setQuery('');
    setCategory('all');
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    pendingScrollIdRef.current = id;
    window.history.replaceState({}, '', `/learn#${id}`);
  }, []);

  useEffect(() => {
    const hashId = window.location.hash.replace('#', '');
    if (hashId && findEntryById(hashId)) {
      jumpToEntry(hashId);
    }
  }, [jumpToEntry]);

  useEffect(() => {
    const id = pendingScrollIdRef.current;
    if (!id) return undefined;
    const timer = window.setTimeout(() => {
      document.getElementById(`entry-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      pendingScrollIdRef.current = null;
    }, 60);
    return () => window.clearTimeout(timer);
  });

  const toggleEntry = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const filteredEntries = useMemo(
    () => filterEntries(query, category),
    [query, category]
  );

  const groupedEntries = useMemo(
    () =>
      GUIDE_CATEGORIES.map((cat) => ({
        category: cat,
        entries: filteredEntries.filter((entry) => entry.category === cat.id),
      })).filter((group) => group.entries.length > 0),
    [filteredEntries]
  );

  const isFiltered = query.trim() !== '' || category !== 'all';

  const handleLinkNavigation = (
    e: React.MouseEvent<HTMLAnchorElement>,
    target: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigate(target);
  };

  const handleCopyPhrase = async (situation: string, phrase: string) => {
    const clean = phrase.replace(/^["“]|["”]$/g, '');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(clean);
        setCopiedPhraseKey(situation);
        window.setTimeout(() => setCopiedPhraseKey((cur) => (cur === situation ? null : cur)), 2000);
        return;
      }
    } catch {
      // Fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = clean;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      if (document.execCommand('copy')) {
        setCopiedPhraseKey(situation);
        window.setTimeout(() => setCopiedPhraseKey((cur) => (cur === situation ? null : cur)), 2000);
      }
    } finally {
      document.body.removeChild(ta);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#030914] text-[#E8E1D2]">
      <div
        aria-hidden="true"
        className="atlas-engraving-grid pointer-events-none absolute inset-0 opacity-60"
      />

      <header className="safe-pt sticky top-0 z-40 border-b border-[#263D59]/55 bg-[#030914]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-5 sm:px-6">
          <a
            href="/"
            onClick={(e) => handleLinkNavigation(e, '/')}
            className="inline-flex min-h-[44px] items-center gap-2 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2]/80 uppercase whitespace-nowrap shrink-0 transition-colors hover:text-[#D5BD8B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>LISMUN Riyadh</span>
          </a>
          <p className="truncate font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
            Delegate Handbook · Beginner’s Guide
          </p>
        </div>
      </header>

      <main className="safe-pb relative z-[2] mx-auto max-w-[1100px] px-5 pb-24 sm:px-6">
        <article>
          <section className="pt-12 pb-10 md:pt-18">
            <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#E8E1D2]/60 uppercase">
              <a
                href="/"
                onClick={(e) => handleLinkNavigation(e, '/')}
                className="transition-colors hover:text-[#D5BD8B]"
              >
                Home
              </a>
              <span aria-hidden="true">/</span>
              <span className="text-[#B89A62]">Delegate Handbook</span>
            </nav>

            <p className="font-mono text-[11px] tracking-[0.22em] text-[#B89A62] uppercase">
              LISMUN Riyadh Educational Resource · New to MUN? Start Here
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl leading-[1.08] text-[#F3EDE0] md:text-6xl">
              Model United Nations (MUN) Delegate Handbook &amp; Beginner’s Guide
            </h1>
            <p className="mt-5 max-w-2xl font-sans text-base leading-relaxed text-[#E8E1D2]/75">
              Everything you need to understand how Model United Nations works—from
              country research and writing position papers to rules of procedure,
              motions, speeches, blocs, and drafting UN resolutions. Published by
              Leadership International School MUN (LISMUN) in Riyadh, Saudi Arabia
              for first-time and returning delegates.
            </p>

            <nav
              aria-label="Handbook sections"
              className="mt-6 flex flex-wrap gap-2.5 border-t border-[#263D59]/50 pt-5"
            >
              {[
                ['#how-mun-works', 'How MUN Works'],
                ['#core-guides', 'Position Papers & Speeches'],
                ['#path-heading', 'First 8 Terms'],
                ['#glossary-search', 'Full MUN Glossary'],
                ['#motions-heading', 'Motions Cheat Sheet'],
                ['#faq-heading', 'FAQ'],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  className="atlas-tactile inline-flex min-h-[40px] items-center border border-[#263D59]/80 bg-[#071426]/70 px-3.5 py-1.5 font-mono text-[11px] tracking-[0.12em] text-[#83B5ED] uppercase transition-colors hover:border-[#B89A62] hover:text-[#D5BD8B]"
                >
                  {label}
                </a>
              ))}
            </nav>
          </section>

          <section
            id="how-mun-works"
            aria-labelledby="how-mun-heading"
            className="border-t border-[#263D59]/45 py-12"
          >
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
              Committee Flow
            </p>
            <h2
              id="how-mun-heading"
              className="mt-1.5 font-display text-2xl text-[#F3EDE0] md:text-3xl"
            >
              How Model United Nations Works: Step by Step
            </h2>
            <p className="mt-2 max-w-2xl font-sans text-sm leading-relaxed text-[#E8E1D2]/68">
              Every MUN committee follows the same underlying rhythm—whether you
              are attending LISMUN in Riyadh or any international conference.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {COMMITTEE_STAGES.map((stage) => (
                <div
                  key={stage.step}
                  className="border border-[#263D59]/75 bg-[#071426]/80 p-5"
                >
                  <p className="font-mono text-xs tabular-nums tracking-[0.18em] text-[#B89A62]">
                    STEP {stage.step}
                  </p>
                  <h3 className="mt-2 font-display text-xl text-[#F3EDE0]">
                    {stage.title}
                  </h3>
                  <p className="mt-2 font-sans text-xs leading-relaxed text-[#E8E1D2]/75">
                    {stage.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section
            id="core-guides"
            aria-labelledby="core-guides-heading"
            className="border-t border-[#263D59]/45 py-12"
          >
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
              Practical Playbooks
            </p>
            <h2
              id="core-guides-heading"
              className="mt-1.5 font-display text-2xl text-[#F3EDE0] md:text-3xl"
            >
              Preparation, Position Papers, Speeches &amp; Resolutions
            </h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {CORE_GUIDES.map((guide) => (
                <section
                  key={guide.id}
                  id={guide.id}
                  className="border border-[#B89A62]/30 bg-[#071426]/85 p-6"
                >
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#83B5ED] uppercase">
                    {guide.eyebrow}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl text-[#F3EDE0]">
                    {guide.title}
                  </h3>
                  <ul className="mt-4 space-y-2.5 font-sans text-sm leading-relaxed text-[#E8E1D2]/80">
                    {guide.points.map((point) => (
                      <li key={point} className="flex gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1 w-1 shrink-0 rotate-45 bg-[#D5BD8B]"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>

          <section aria-labelledby="path-heading" className="border-t border-[#263D59]/45 pt-12 pb-12">
            <h2
              id="path-heading"
              className="font-display text-2xl text-[#F3EDE0] md:text-3xl"
            >
              Your first eight terms
            </h2>
            <p className="mt-2 max-w-xl font-sans text-sm text-[#E8E1D2]/62">
              Read these in order and you will understand what happens in a committee
              room.
            </p>
            <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {GUIDE_BEGINNER_PATH.map((id, idx) => {
                const entry = findEntryById(id);
                if (!entry) return null;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => jumpToEntry(id)}
                      className="group flex h-full w-full flex-col items-start gap-2 border border-[#263D59]/70 bg-[#071426]/80 p-4 text-left transition-colors hover:border-[#B89A62]/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                    >
                      <span className="font-mono text-[11px] tabular-nums tracking-[0.18em] text-[#B89A62]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-display text-lg leading-snug text-[#F3EDE0] group-hover:text-[#D5BD8B]">
                        {entry.term}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          <section
            id="glossary-search"
            aria-label="Search the guide"
            className="sticky top-16 z-30 -mx-5 border-y border-[#263D59]/45 bg-[#030914]/95 px-5 py-4 backdrop-blur-md sm:-mx-6 sm:px-6"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#B89A62]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && query) {
                    e.preventDefault();
                    setQuery('');
                  }
                }}
                placeholder="Search any MUN term: position paper, bloc, yield, motion, resolution..."
                aria-label="Search the MUN guide (press Escape to clear)"
                className="min-h-[46px] w-full border border-[#263D59] bg-[#071426] py-3 pr-12 pl-10 font-sans text-sm text-[#E8E1D2] placeholder:text-[#E8E1D2]/40 transition-colors focus:border-[#D5BD8B] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-1 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#E8E1D2]/65 transition-colors hover:text-[#D5BD8B]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              className="mt-3 flex flex-wrap gap-2"
              role="group"
              aria-label="Filter by category"
            >
              <CategoryFilterButton
                active={category === 'all'}
                onClick={() => setCategory('all')}
                label={`All (${GUIDE_ENTRIES.length})`}
              />
              {GUIDE_CATEGORIES.map((cat) => (
                <CategoryFilterButton
                  key={cat.id}
                  active={category === cat.id}
                  onClick={() => setCategory(cat.id)}
                  label={cat.label}
                />
              ))}
            </div>
          </section>

          <section aria-label="Glossary" className="pt-10">
            {isFiltered && (
              <p
                className="mb-6 font-mono text-[11px] tabular-nums tracking-[0.16em] text-[#E8E1D2]/55 uppercase"
                role="status"
              >
                {filteredEntries.length}{' '}
                {filteredEntries.length === 1 ? 'result' : 'results'}
              </p>
            )}

            {groupedEntries.length === 0 && (
              <div className="border border-[#263D59]/70 bg-[#071426]/70 p-8 text-center">
                <p className="font-display text-2xl text-[#F3EDE0]">
                  Nothing matches that search.
                </p>
                <p className="mt-2 font-sans text-sm text-[#E8E1D2]/65">
                  Try a shorter word, like “motion” or “paper”.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('all');
                  }}
                  className="atlas-btn-gold mt-5 bg-[#071426] px-4 py-2 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2] uppercase"
                >
                  Show everything
                </button>
              </div>
            )}

            {groupedEntries.map(({ category: cat, entries }) => (
              <div key={cat.id} className="mb-14">
                <div className="mb-5 border-b border-[#B89A62]/25 pb-3">
                  <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
                    Part {cat.roman}
                  </p>
                  <h2 className="mt-1 font-display text-3xl text-[#F3EDE0]">
                    {cat.label}
                  </h2>
                  <p className="mt-1 font-sans text-sm text-[#E8E1D2]/62">
                    {cat.blurb}
                  </p>
                </div>

                <ul className="space-y-3">
                  {entries.map((entry) => {
                    const isOpen = expandedIds.has(entry.id);
                    const panelId = `panel-${entry.id}`;
                    return (
                      <li
                        key={entry.id}
                        id={`entry-${entry.id}`}
                        className={`scroll-mt-48 border bg-[#071426]/80 transition-colors ${
                          isOpen ? 'border-[#B89A62]/60' : 'border-[#263D59]/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleEntry(entry.id)}
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          className="flex w-full items-start justify-between gap-4 p-5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                        >
                          <span>
                            <span className="block font-display text-xl text-[#F3EDE0]">
                              {entry.term}
                            </span>
                            <span className="mt-1.5 block font-sans text-sm leading-relaxed text-[#E8E1D2]/72">
                              {entry.summary}
                            </span>
                          </span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`mt-1 h-5 w-5 shrink-0 text-[#B89A62] transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div
                            id={panelId}
                            className="atlas-reveal-in border-t border-[#263D59]/55 px-5 pt-4 pb-5"
                          >
                            <div className="space-y-3">
                              {entry.details.map((paragraph) => (
                                <p
                                  key={paragraph}
                                  className="atlas-prose font-sans text-sm leading-relaxed text-[#E8E1D2]/84"
                                >
                                  {paragraph}
                                </p>
                              ))}
                            </div>

                            {entry.example && (
                              <div className="mt-4 border border-[#83B5ED]/35 bg-[#030914]/60 p-3.5">
                                <p className="font-mono text-[10px] tracking-[0.18em] text-[#83B5ED] uppercase">
                                  Example
                                </p>
                                <p className="mt-1 font-sans text-sm leading-relaxed text-[#E8E1D2]/82">
                                  {entry.example}
                                </p>
                              </div>
                            )}

                            {entry.tip && (
                              <div className="mt-3 flex gap-2.5 border border-[#D5BD8B]/40 bg-[#030914]/60 p-3.5">
                                <Lightbulb
                                  aria-hidden="true"
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#D5BD8B]"
                                />
                                <div>
                                  <p className="font-mono text-[10px] tracking-[0.18em] text-[#D5BD8B] uppercase">
                                    Beginner tip
                                  </p>
                                  <p className="mt-1 font-sans text-sm leading-relaxed text-[#E8E1D2]/82">
                                    {entry.tip}
                                  </p>
                                </div>
                              </div>
                            )}

                            {entry.aka && entry.aka.length > 0 && (
                              <p className="mt-4 font-sans text-xs text-[#E8E1D2]/55">
                                Also called: {entry.aka.join(', ')}
                              </p>
                            )}

                            {entry.related && entry.related.length > 0 && (
                              <div className="mt-4 flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                                  Related
                                </span>
                                {entry.related.map((relatedId) => {
                                  const rel = findEntryById(relatedId);
                                  if (!rel) return null;
                                  return (
                                    <button
                                      key={relatedId}
                                      type="button"
                                      onClick={() => jumpToEntry(relatedId)}
                                      className="atlas-tactile min-h-[38px] border border-[#263D59] px-3 py-1 font-sans text-xs text-[#E8E1D2]/82 transition-colors hover:border-[#B89A62] hover:text-[#D5BD8B]"
                                    >
                                      {rel.term}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            {!isFiltered && (
              <>
                <section aria-labelledby="motions-heading" className="pt-4 pb-14">
                  <h2
                    id="motions-heading"
                    className="font-display text-3xl text-[#F3EDE0]"
                  >
                    Motions cheat sheet
                  </h2>
                  <p className="mt-2 max-w-xl font-sans text-sm text-[#E8E1D2]/62">
                    The motions you will use most. Vote requirements vary, so check your
                    conference’s rules.
                  </p>
                  <div className="mt-6 overflow-x-auto border border-[#263D59]/70">
                    <table className="w-full min-w-[620px] border-collapse text-left">
                      <thead>
                        <tr className="bg-[#071426] font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                          <th scope="col" className="p-3.5 font-normal">
                            Motion
                          </th>
                          <th scope="col" className="p-3.5 font-normal">
                            What it does
                          </th>
                          <th scope="col" className="p-3.5 font-normal">
                            Usual vote
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {GUIDE_MOTIONS.map((row) => (
                          <tr
                            key={row.motion}
                            className="border-t border-[#263D59]/50 font-sans text-sm"
                          >
                            <td className="p-3.5">
                              <button
                                type="button"
                                onClick={() => jumpToEntry(row.entryId)}
                                className="text-left font-medium text-[#F3EDE0] underline decoration-[#B89A62]/50 underline-offset-4 hover:text-[#D5BD8B]"
                              >
                                {row.motion}
                              </button>
                            </td>
                            <td className="p-3.5 text-[#E8E1D2]/75">
                              {row.purpose}
                            </td>
                            <td className="p-3.5 text-[#E8E1D2]/75">
                              {row.typicalVote}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section aria-labelledby="phrases-heading" className="pb-14">
                  <h2
                    id="phrases-heading"
                    className="font-display text-3xl text-[#F3EDE0]"
                  >
                    Say it like a delegate
                  </h2>
                  <p className="mt-2 max-w-xl font-sans text-sm text-[#E8E1D2]/62">
                    Phrases you can copy for your first session.
                  </p>
                  <dl className="mt-6 grid gap-3 md:grid-cols-2">
                    {GUIDE_PHRASES.map((item) => {
                      const isCopied = copiedPhraseKey === item.situation;
                      return (
                        <div
                          key={item.situation}
                          className="flex items-start justify-between gap-3 border border-[#263D59]/70 bg-[#071426]/80 p-4 transition-colors hover:border-[#B89A62]/45"
                        >
                          <div className="min-w-0">
                            <dt className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                              {item.situation}
                            </dt>
                            <dd className="mt-1.5 font-sans text-sm leading-relaxed text-[#E8E1D2]/85">
                              {item.phrase}
                            </dd>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyPhrase(item.situation, item.phrase)}
                            aria-label={isCopied ? `Copied ${item.situation} phrase` : `Copy ${item.situation} phrase`}
                            className="atlas-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[#263D59] bg-[#030914] text-[#B89A62] transition-colors hover:border-[#D5BD8B] hover:text-[#F3EDE0]"
                          >
                            {isCopied ? (
                              <Check className="h-4 w-4 text-[#86EFAC]" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              </>
            )}

            <section
              aria-labelledby="faq-heading"
              className="border-t border-[#263D59]/45 py-12"
            >
              <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
                Common Questions
              </p>
              <h2
                id="faq-heading"
                className="mt-1.5 font-display text-3xl text-[#F3EDE0]"
              >
                Model United Nations &amp; LISMUN Riyadh FAQ
              </h2>
              <div className="mt-6 space-y-4">
                {MUN_GUIDE_FAQS.map((faq) => (
                  <div
                    key={faq.question}
                    className="border border-[#263D59]/70 bg-[#071426]/80 p-5"
                  >
                    <h3 className="font-display text-xl text-[#F3EDE0]">
                      {faq.question}
                    </h3>
                    <p className="atlas-prose mt-2 font-sans text-sm leading-relaxed text-[#E8E1D2]/78">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="border-t border-[#B89A62]/25 pt-10">
              <div className="flex gap-3">
                <BookOpen
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#B89A62]"
                />
                <p className="atlas-prose font-sans text-sm leading-relaxed text-[#E8E1D2]/68">
                  {GUIDE_DISCLAIMER}
                </p>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="/"
                  onClick={(e) => handleLinkNavigation(e, '/')}
                  className="atlas-btn-gold inline-flex min-h-[46px] items-center gap-2 bg-[#071426] px-5 py-3 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2] uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                >
                  <span>Back to LISMUN Riyadh</span>
                  <ArrowRight className="atlas-btn-arrow h-3.5 w-3.5 text-[#D5BD8B]" aria-hidden="true" />
                </a>
                <a
                  href="/apply"
                  onClick={(e) => handleLinkNavigation(e, '/apply')}
                  className="atlas-tactile inline-flex min-h-[46px] items-center border border-[#263D59] bg-[#071426]/70 px-5 py-3 font-sans text-xs font-medium tracking-[0.14em] text-[#83B5ED] uppercase transition-colors hover:border-[#B89A62] hover:text-[#D5BD8B]"
                >
                  Organizing Team Applications
                </a>
              </div>
            </section>
          </section>
        </article>
      </main>
    </div>
  );
};
